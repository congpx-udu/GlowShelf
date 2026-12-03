import { pathToFileURL } from 'node:url';
import type { Types } from 'mongoose';
import {
  Notification,
  PriceSnapshot,
  Product,
  ProductLink,
  SaleEvent,
  User,
  connectDb,
  disconnectDb,
  type ProductLinkDoc,
  type UserDoc,
} from '@glowshelf/server/models';
import { sendTelegram as realSendTelegram, type TelegramMessage } from '@glowshelf/server/telegram';
import { formatVnd, upcomingSaleEvents, type AlertType } from '@glowshelf/shared';
import { addDays, dateInZone, evaluatePrice, inQuietHours, shouldNotify } from './rules';
import { fetchShopeePrice, shopeeConfigFromEnv, type PriceResult } from './sources/shopeeAffiliate';
import { closeTiktokBrowser, fetchTiktokPrice } from './sources/tiktok';
import { isWebPushConfigured, sendPushToUser, type PushPayload } from './notify/webpush';

export type BotDeps = {
  fetchShopee: (ref: { shopId: string; itemId: string }) => Promise<PriceResult>;
  fetchTiktok: (url: string) => Promise<PriceResult>;
  sendTelegram: (chatId: string, msg: TelegramMessage) => Promise<void>;
  sendPush: (userId: string, payload: PushPayload) => Promise<{ sent: number; removed: number }>;
  sleep: (ms: number) => Promise<void>;
  log: (...args: unknown[]) => void;
  /** Gốc web app (APP_URL) để dựng nút Telegram cho tin sale-event. */
  appUrl?: string;
};

export type LinkReport = {
  linkId: string;
  userId: string;
  product: string;
  platform: string;
  status: 'ok' | Extract<PriceResult, { ok: false }>['reason'];
  trackStatus: 'ok' | 'blocked' | 'unsupported';
  price?: number;
  min30d?: number;
  alerts: AlertType[];
  notified: boolean;
  quiet?: boolean;
  deduped?: boolean;
};

export type SaleEventReport = {
  userId: string;
  eventDate: string;
  events: string[];
  count: number;
  notified: boolean;
  quiet?: boolean;
  deduped?: boolean;
};

export type BotReport = {
  dryRun: boolean;
  startedAt: string;
  finishedAt: string;
  summary: { links: number; ok: number; blocked: number; unsupported: number; notified: number; quietSkipped: number };
  links: LinkReport[];
  saleEvents: SaleEventReport[];
};

const TZ = 'Asia/Ho_Chi_Minh';
const SHOPEE_DELAY_MS = 1000;
const TIKTOK_CONCURRENCY = 2;
const DAY_MS = 86400_000;

type LinkLean = ProductLinkDoc & { _id: Types.ObjectId };
type UserLean = UserDoc & { _id: Types.ObjectId };

function defaultDeps(): BotDeps {
  const log = (...args: unknown[]) => console.log(...args);
  const pushConfigured = isWebPushConfigured();
  if (!pushConfigured) log('[bot] VAPID_* chưa cấu hình: bỏ qua Web Push.');
  return {
    fetchShopee: (ref) => fetchShopeePrice(ref, shopeeConfigFromEnv()),
    fetchTiktok: fetchTiktokPrice,
    sendTelegram: (chatId, msg) => realSendTelegram(chatId, msg),
    sendPush: pushConfigured ? (userId, payload) => sendPushToUser(userId, payload) : async () => ({ sent: 0, removed: 0 }),
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
    log,
    appUrl: process.env.APP_URL,
  };
}

async function mapPool<T>(items: T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]!);
  });
  await Promise.all(workers);
}

const errMsg = (err: unknown) => (err instanceof Error ? err.message : String(err));

export async function runBot(opts: { dryRun: boolean; now?: Date; deps?: Partial<BotDeps> }): Promise<BotReport> {
  const deps: BotDeps = { ...(opts.deps && isComplete(opts.deps) ? ({} as BotDeps) : defaultDeps()), ...opts.deps };
  const { dryRun } = opts;
  const now = opts.now ?? new Date();
  const startedAt = new Date().toISOString();
  const report: BotReport = {
    dryRun,
    startedAt,
    finishedAt: startedAt,
    summary: { links: 0, ok: 0, blocked: 0, unsupported: 0, notified: 0, quietSkipped: 0 },
    links: [],
    saleEvents: [],
  };

  // ---------- Dữ liệu ----------
  const links = (await ProductLink.find({
    tracking: true,
    $or: [
      { platform: 'shopee', shopId: { $nin: [null, ''] }, itemId: { $nin: [null, ''] } },
      { platform: 'tiktok', tiktokProductId: { $nin: [null, ''] } },
    ],
  }).lean()) as LinkLean[];
  const products = new Map(
    (await Product.find({ _id: { $in: links.map((l) => l.productId) } }).lean()).map((p) => [String(p._id), p]),
  );
  const userCache = new Map<string, UserLean | null>();
  const getUser = async (id: Types.ObjectId | string): Promise<UserLean | null> => {
    const key = String(id);
    if (!userCache.has(key)) userCache.set(key, ((await User.findById(key).lean()) as UserLean | null) ?? null);
    return userCache.get(key)!;
  };

  // ---------- Gửi ----------
  async function deliver(
    user: UserLean,
    text: string,
    extra: { photoUrl?: string; buttonUrl?: string; pushUrl: string; image?: string },
  ): Promise<boolean> {
    let delivered = false;
    const s = user.settings ?? {};
    if (s.notifyTelegram !== false && user.telegramChatId) {
      const msg: TelegramMessage = { text };
      if (extra.photoUrl) msg.photoUrl = extra.photoUrl;
      if (extra.buttonUrl) msg.buttonUrl = extra.buttonUrl;
      try {
        await deps.sendTelegram(user.telegramChatId, msg);
        delivered = true;
      } catch (err) {
        deps.log(`[telegram] gửi lỗi cho user ${user._id}: ${errMsg(err)}`);
        if (msg.photoUrl || msg.buttonUrl) {
          // Ảnh/URL nút không hợp lệ làm Telegram từ chối cả tin -> thử lại chỉ với chữ.
          try {
            await deps.sendTelegram(user.telegramChatId, { text });
            delivered = true;
          } catch (err2) {
            deps.log(`[telegram] gửi lại (chỉ chữ) lỗi cho user ${user._id}: ${errMsg(err2)}`);
          }
        }
      }
    }
    if (s.notifyPush !== false) {
      try {
        const payload: PushPayload = { title: 'GlowShelf', body: text, url: extra.pushUrl };
        if (extra.image) payload.image = extra.image;
        const r = await deps.sendPush(String(user._id), payload);
        if (r.sent > 0) delivered = true;
      } catch (err) {
        deps.log(`[push] gửi lỗi cho user ${user._id}: ${errMsg(err)}`);
      }
    }
    return delivered;
  }

  const isQuiet = (user: UserLean) =>
    inQuietHours(now, user.settings?.quietStart ?? '23:00', user.settings?.quietEnd ?? '07:00', TZ);

  /**
   * Giá thấp nhất 30 ngày qua làm mốc cho price-drop, tính TRƯỚC khi ghi snapshot mới.
   * Bỏ qua chuỗi snapshot mới nhất có giá <= giá hiện tại mà chưa được báo (ghi sau lần báo gần nhất),
   * ví dụ snapshot ghi trong giờ im lặng hoặc khi mọi kênh gửi lỗi; nếu không, mức giảm đó
   * tự thành mốc và cảnh báo bị mất vĩnh viễn.
   */
  async function baselineMin30d(linkId: Types.ObjectId, price: number, lastAlertAt?: Date): Promise<number | undefined> {
    const snaps = await PriceSnapshot.find(
      { linkId, checkedAt: { $gte: new Date(now.getTime() - 30 * DAY_MS), $lte: now }, price: { $gt: 0 } },
      { price: 1, checkedAt: 1 },
    )
      .sort({ checkedAt: -1 })
      .lean();
    let i = 0;
    while (
      i < snaps.length &&
      snaps[i]!.price <= price &&
      (!lastAlertAt || (snaps[i]!.checkedAt ?? now).getTime() > lastAlertAt.getTime())
    ) {
      i++;
    }
    const rest = snaps.slice(i);
    return rest.length ? Math.min(...rest.map((s) => s.price)) : undefined;
  }

  // ---------- Xử lý 1 link ----------
  async function handleLink(link: LinkLean, result: PriceResult): Promise<void> {
    const product = products.get(String(link.productId));
    const name = product?.name ?? 'Sản phẩm';
    const entry: LinkReport = {
      linkId: String(link._id),
      userId: String(link.userId),
      product: name,
      platform: link.platform,
      status: result.ok ? 'ok' : result.reason,
      trackStatus: 'ok',
      alerts: [],
      notified: false,
    };
    report.links.push(entry);
    report.summary.links++;

    if (!result.ok) {
      // Không ghi snapshot, không đổi giá, không báo (Review Focus 2).
      entry.trackStatus = result.reason === 'not-configured' ? 'unsupported' : 'blocked';
      report.summary[entry.trackStatus]++;
      if (!dryRun) await ProductLink.updateOne({ _id: link._id }, { $set: { trackStatus: entry.trackStatus } });
      return;
    }

    const price = result.price;
    entry.price = price;
    report.summary.ok++;
    // Lần báo giá (target-hit/price-drop) gần nhất đã gửi được: dùng cho dedupe và mốc baseline.
    const prev = await Notification.findOne({
      userId: link.userId,
      linkId: link._id,
      type: { $in: ['target-hit', 'price-drop'] },
    })
      .sort({ sentAt: -1 })
      .lean();
    const min30d = await baselineMin30d(link._id, price, prev?.sentAt ?? undefined);
    if (min30d != null) entry.min30d = min30d;

    if (!dryRun) {
      await PriceSnapshot.create({
        linkId: link._id,
        price,
        originalPrice: result.originalPrice,
        discountPct: result.discountPct,
        checkedAt: now,
      });
      await ProductLink.updateOne(
        { _id: link._id },
        {
          $set: {
            lastPrice: price,
            lowestPrice: Math.min(link.lowestPrice ?? price, price),
            lastCheckedAt: now,
            trackStatus: 'ok',
          },
        },
      );
    }

    const user = await getUser(link.userId);
    if (!user) return;
    entry.alerts = evaluatePrice({
      newPrice: price,
      targetPrice: link.targetPrice ?? undefined,
      alertOnAnyDrop: link.alertOnAnyDrop ?? true,
      min30d,
      dropThresholdPct: user.settings?.dropThresholdPct ?? 10,
    });
    const type = entry.alerts[0];
    if (!type) return;

    if (isQuiet(user)) {
      // Không ghi Notification để lượt sau (ngoài giờ im lặng) vẫn gửi.
      entry.quiet = true;
      report.summary.quietSkipped++;
      return;
    }
    if (!shouldNotify(prev ? { sentAt: prev.sentAt, price: prev.price } : undefined, price, now)) {
      entry.deduped = true;
      return;
    }
    if (dryRun) return;

    const text =
      type === 'target-hit'
        ? `Chạm giá mục tiêu: ${name} còn ${formatVnd(price)} (mục tiêu ${formatVnd(link.targetPrice!)})`
        : `Giảm giá: ${name} còn ${formatVnd(price)}, thấp hơn ${Math.round((1 - price / min30d!) * 100)}% so với 30 ngày qua`;
    const image = product?.imageUrl && /^https?:\/\//.test(product.imageUrl) ? product.imageUrl : undefined;
    const delivered = await deliver(user, text, {
      photoUrl: image,
      buttonUrl: result.affiliateUrl ?? link.url,
      pushUrl: `/sp/${link.productId}`,
      image,
    });
    if (delivered) {
      await Notification.create({ userId: user._id, linkId: link._id, type, price, sentAt: now });
      entry.notified = true;
      report.summary.notified++;
    }
  }

  async function handleLinkSafe(link: LinkLean, result: PriceResult): Promise<void> {
    try {
      await handleLink(link, result);
    } catch (err) {
      // Lỗi 1 link (DB/gửi) không làm hỏng cả lượt chạy.
      deps.log(`[bot] xử lý link ${link._id} lỗi: ${errMsg(err)}`);
    }
  }

  // ---------- Lấy giá ----------
  const shopeeLinks = links.filter((l) => l.platform === 'shopee');
  const tiktokLinks = links.filter((l) => l.platform === 'tiktok');

  const runShopee = async () => {
    let notConfigured = false;
    for (const [i, link] of shopeeLinks.entries()) {
      if (notConfigured) {
        await handleLinkSafe(link, { ok: false, reason: 'not-configured' });
        continue;
      }
      if (i > 0) await deps.sleep(SHOPEE_DELAY_MS);
      const result = await safeFetch(() => deps.fetchShopee({ shopId: link.shopId!, itemId: link.itemId! }));
      if (!result.ok && result.reason === 'not-configured') {
        notConfigured = true;
        deps.log('[bot] SHOPEE_AFFILIATE_APP_ID / SHOPEE_AFFILIATE_SECRET chưa cấu hình: link Shopee được đánh dấu unsupported.');
      }
      await handleLinkSafe(link, result);
    }
  };
  const runTiktok = () =>
    mapPool(tiktokLinks, TIKTOK_CONCURRENCY, async (link) => {
      const result = await safeFetch(() => deps.fetchTiktok(link.resolvedUrl ?? link.url));
      await handleLinkSafe(link, result);
    });

  async function safeFetch(fn: () => Promise<PriceResult>): Promise<PriceResult> {
    try {
      return await fn();
    } catch (err) {
      deps.log(`[bot] lấy giá lỗi: ${errMsg(err)}`);
      return { ok: false, reason: 'error' };
    }
  }

  await Promise.all([runShopee(), runTiktok()]);

  // ---------- Sự kiện sale ngày mai ----------
  const tomorrow = addDays(dateInZone(now, TZ), 1);
  const builtIn = upcomingSaleEvents(tomorrow, 1).map((e) => e.name);
  const custom = await SaleEvent.find({ date: tomorrow }).lean();
  const customByUser = new Map<string, string[]>();
  for (const e of custom) customByUser.set(String(e.userId), [...(customByUser.get(String(e.userId)) ?? []), e.name]);

  if (builtIn.length || customByUser.size) {
    // Món quan tâm = sản phẩm "muốn mua" hoặc có link đặt giá mục tiêu (đếm theo sản phẩm, không trùng).
    const wishlist = await Product.find({ status: 'muon-mua' }, { _id: 1, userId: 1 }).lean();
    const targeted = await ProductLink.find({ targetPrice: { $gt: 0 } }, { productId: 1, userId: 1 }).lean();
    const perUser = new Map<string, Set<string>>();
    const add = (u: unknown, p: unknown) => {
      const k = String(u);
      if (!perUser.has(k)) perUser.set(k, new Set());
      perUser.get(k)!.add(String(p));
    };
    for (const p of wishlist) add(p.userId, p._id);
    for (const l of targeted) add(l.userId, l.productId);

    for (const [userId, items] of perUser) {
      const events = [...builtIn, ...(customByUser.get(userId) ?? [])];
      if (!events.length || !items.size) continue;
      const user = await getUser(userId);
      if (!user) continue;
      const entry: SaleEventReport = { userId, eventDate: tomorrow, events, count: items.size, notified: false };
      report.saleEvents.push(entry);
      if (isQuiet(user)) {
        entry.quiet = true;
        report.summary.quietSkipped++;
        continue;
      }
      const sent = await Notification.exists({ userId: user._id, type: 'sale-event', eventDate: tomorrow });
      if (sent) {
        entry.deduped = true;
        continue;
      }
      if (dryRun) continue;
      const text = `Ngày mai là ${events.join(', ')} — ${items.size} món trong danh sách muốn mua của bạn`;
      const appUrl = deps.appUrl?.replace(/\/+$/, '');
      const delivered = await deliver(user, text, {
        buttonUrl: appUrl && /^https?:\/\//.test(appUrl) ? `${appUrl}/lich-sale` : undefined,
        pushUrl: '/lich-sale',
      });
      if (delivered) {
        await Notification.create({ userId: user._id, type: 'sale-event', eventDate: tomorrow, sentAt: now });
        entry.notified = true;
        report.summary.notified++;
      }
    }
  }

  report.finishedAt = new Date().toISOString();
  return report;
}

function isComplete(d: Partial<BotDeps>): d is BotDeps {
  return Boolean(d.fetchShopee && d.fetchTiktok && d.sendTelegram && d.sendPush && d.sleep && d.log);
}

function loadDotEnv(): void {
  try {
    process.loadEnvFile('.env');
  } catch {
    // Không có .env (CI dùng secrets) -> bỏ qua.
  }
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  loadDotEnv();
  try {
    await connectDb(process.env.MONGODB_URI);
    const report = await runBot({ dryRun });
    console.log(JSON.stringify(report, null, 2));
    const s = report.summary;
    console.log(
      `[bot] ${dryRun ? '(dry-run) ' : ''}links=${s.links} ok=${s.ok} blocked=${s.blocked} unsupported=${s.unsupported} notified=${s.notified} quietSkipped=${s.quietSkipped}`,
    );
  } catch (err) {
    console.error(`[bot] lượt chạy thất bại: ${errMsg(err)}`);
    process.exitCode = 1;
  } finally {
    await closeTiktokBrowser();
    await disconnectDb().catch(() => {});
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  void main();
}
