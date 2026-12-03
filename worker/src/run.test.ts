import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Notification, PriceSnapshot, Product, ProductLink, User } from '@glowshelf/server/models';
import { startMemoryDb } from './test/memoryDb';
import { formatRunOutput, runBot, type BotDeps } from './run';
import type { TelegramMessage } from '@glowshelf/server/telegram';
import type { PriceResult } from './sources/shopeeAffiliate';
import type { PushPayload } from './notify/webpush';

let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});
beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Product.deleteMany({}),
    ProductLink.deleteMany({}),
    PriceSnapshot.deleteMany({}),
    Notification.deleteMany({}),
  ]);
});

// 12:00 giờ VN, ngày mai (04/12) không có sự kiện sale có sẵn.
const NOON_VN = new Date('2026-12-03T05:00:00Z');
// 00:30 giờ VN -> trong giờ im lặng mặc định 23:00–07:00.
const NIGHT_VN = new Date('2026-12-03T17:30:00Z');

async function seed(opts: { status?: 'dang-dung' | 'het' | 'muon-mua'; targetPrice?: number; platform?: 'shopee' | 'tiktok' } = {}) {
  const user = await User.create({ email: `u${Math.random()}@example.com`, passwordHash: 'x', name: 'Test', telegramChatId: '42' });
  const product = await Product.create({
    userId: user._id,
    name: 'Kem chống nắng',
    category: 'skincare',
    status: opts.status ?? 'dang-dung',
    imageUrl: 'https://cdn.example.com/kcn.jpg',
  });
  const platform = opts.platform ?? 'shopee';
  const link = await ProductLink.create({
    productId: product._id,
    userId: user._id,
    platform,
    url: platform === 'shopee' ? 'https://shopee.vn/product/111/222' : 'https://www.tiktok.com/view/product/999',
    ...(platform === 'shopee' ? { shopId: '111', itemId: '222' } : { tiktokProductId: '999' }),
    targetPrice: 'targetPrice' in opts ? opts.targetPrice : 100000,
    lastPrice: 120000,
    lowestPrice: 110000,
    trackStatus: 'pending',
  });
  return { user, product, link };
}

function fakeDeps(result: PriceResult | (() => PriceResult)) {
  const get = typeof result === 'function' ? result : () => result;
  return {
    fetchShopee: vi.fn(async () => get()),
    fetchTiktok: vi.fn(async () => get()),
    sendTelegram: vi.fn(async (_chatId: string, _msg: TelegramMessage) => {}),
    sendPush: vi.fn(async (_userId: string, _payload: PushPayload) => ({ sent: 1, removed: 0 })),
    sleep: vi.fn(async () => {}),
    log: vi.fn(),
  } satisfies Partial<BotDeps>;
}

describe('runBot', () => {
  it('chạm giá mục tiêu: ghi snapshot, gửi Telegram + push 1 lần, chạy lại không gửi thêm', async () => {
    const { link, product } = await seed();
    const deps = fakeDeps({ ok: true, price: 90000, affiliateUrl: 'https://s.shopee.vn/aff' });

    const report = await runBot({ dryRun: false, now: NOON_VN, deps });

    expect(await PriceSnapshot.countDocuments({ linkId: link._id })).toBe(1);
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
    const [chatId, msg] = deps.sendTelegram.mock.calls[0]!;
    expect(chatId).toBe('42');
    expect(msg.text).toContain('Chạm giá mục tiêu');
    expect(msg.text).toContain('Kem chống nắng');
    expect(msg.buttonUrl).toBe('https://s.shopee.vn/aff');
    expect(msg.photoUrl).toBe('https://cdn.example.com/kcn.jpg');
    expect(deps.sendPush).toHaveBeenCalledTimes(1);
    expect(deps.sendPush.mock.calls[0]).toEqual([
      String(link.userId),
      expect.objectContaining({ title: 'GlowShelf', url: `/sp/${product._id}` }),
    ]);

    const updated = await ProductLink.findById(link._id).lean();
    expect(updated).toMatchObject({ lastPrice: 90000, lowestPrice: 90000, trackStatus: 'ok' });
    expect(updated!.lastCheckedAt).toEqual(NOON_VN);
    expect(await Notification.countDocuments({ linkId: link._id, type: 'target-hit' })).toBe(1);
    expect(report.links[0]).toMatchObject({ status: 'ok', price: 90000, alerts: ['target-hit'], notified: true });

    await runBot({ dryRun: false, now: new Date(NOON_VN.getTime() + 60_000), deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
    expect(await PriceSnapshot.countDocuments({ linkId: link._id })).toBe(2);
  });

  it('nguồn trả blocked: không snapshot, trackStatus=blocked, không gửi, giữ giá cũ', async () => {
    const { link } = await seed();
    const deps = fakeDeps({ ok: false, reason: 'blocked' });
    await runBot({ dryRun: false, now: NOON_VN, deps });

    expect(await PriceSnapshot.countDocuments({})).toBe(0);
    const updated = await ProductLink.findById(link._id).lean();
    expect(updated).toMatchObject({ trackStatus: 'blocked', lastPrice: 120000, lowestPrice: 110000 });
    expect(deps.sendTelegram).not.toHaveBeenCalled();
    expect(deps.sendPush).not.toHaveBeenCalled();
    expect(await Notification.countDocuments({})).toBe(0);
  });

  it('TikTok trả blocked (captcha/giá 0) cũng không ghi snapshot', async () => {
    const { link } = await seed({ platform: 'tiktok' });
    const deps = fakeDeps({ ok: false, reason: 'blocked' });
    await runBot({ dryRun: false, now: NOON_VN, deps });
    expect(deps.fetchTiktok).toHaveBeenCalledWith('https://www.tiktok.com/view/product/999', '999');
    expect(await PriceSnapshot.countDocuments({})).toBe(0);
    expect((await ProductLink.findById(link._id).lean())!.trackStatus).toBe('blocked');
  });

  it('Shopee chưa cấu hình: trackStatus=unsupported, chỉ log 1 lần', async () => {
    const a = await seed();
    const b = await seed();
    const deps = fakeDeps({ ok: false, reason: 'not-configured' });
    await runBot({ dryRun: false, now: NOON_VN, deps });
    expect((await ProductLink.findById(a.link._id).lean())!.trackStatus).toBe('unsupported');
    expect((await ProductLink.findById(b.link._id).lean())!.trackStatus).toBe('unsupported');
    expect(deps.fetchShopee).toHaveBeenCalledTimes(1);
    const notConfiguredLogs = deps.log.mock.calls.filter((c) => String(c[0]).includes('SHOPEE_AFFILIATE'));
    expect(notConfiguredLogs).toHaveLength(1);
  });

  it('price-drop so với min 30 ngày (trước khi ghi snapshot mới)', async () => {
    const { link } = await seed({ targetPrice: undefined });
    await PriceSnapshot.create([
      { linkId: link._id, price: 100000, checkedAt: new Date(NOON_VN.getTime() - 5 * 86400_000) },
      { linkId: link._id, price: 50000, checkedAt: new Date(NOON_VN.getTime() - 40 * 86400_000) }, // ngoài 30 ngày
    ]);
    const deps = fakeDeps({ ok: true, price: 85000 });
    await runBot({ dryRun: false, now: NOON_VN, deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
    const msg = deps.sendTelegram.mock.calls[0]![1];
    expect(msg.text).toMatch(/^Giảm giá: Kem chống nắng còn .*85\.000.*, thấp hơn 15% so với 30 ngày qua$/);
    expect(msg.text).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it('price-drop phát hiện trong giờ im lặng vẫn được gửi ở lượt sau, rồi không gửi lại', async () => {
    const { link } = await seed({ targetPrice: undefined });
    await PriceSnapshot.create({ linkId: link._id, price: 100000, checkedAt: new Date(NIGHT_VN.getTime() - 5 * 86400_000) });
    const deps = fakeDeps({ ok: true, price: 85000 });

    await runBot({ dryRun: false, now: NIGHT_VN, deps }); // 00:30 VN, đợt sale bắt đầu
    expect(deps.sendTelegram).not.toHaveBeenCalled();
    expect(await PriceSnapshot.countDocuments({ linkId: link._id })).toBe(2);

    const morning = new Date('2026-12-04T02:00:00Z'); // 09:00 VN
    const report = await runBot({ dryRun: false, now: morning, deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
    expect(deps.sendTelegram.mock.calls[0]![1].text).toMatch(/^Giảm giá: .*thấp hơn 15% so với 30 ngày qua$/);
    expect(report.links[0]).toMatchObject({ alerts: ['price-drop'], notified: true, min30d: 100000 });

    // Đã báo: chạy lại ngay và sau 25h cùng giá không báo lại.
    await runBot({ dryRun: false, now: new Date(morning.getTime() + 60_000), deps });
    await runBot({ dryRun: false, now: new Date(morning.getTime() + 25 * 3600_000), deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
  });

  it('price-drop khi mọi kênh gửi lỗi: không ghi Notification, lượt sau vẫn gửi', async () => {
    const { link } = await seed({ targetPrice: undefined });
    await PriceSnapshot.create({ linkId: link._id, price: 100000, checkedAt: new Date(NOON_VN.getTime() - 5 * 86400_000) });
    const failing = fakeDeps({ ok: true, price: 85000 });
    failing.sendTelegram.mockRejectedValue(new Error('telegram down'));
    failing.sendPush.mockResolvedValue({ sent: 0, removed: 0 });

    const r1 = await runBot({ dryRun: false, now: NOON_VN, deps: failing });
    expect(r1.links[0]).toMatchObject({ alerts: ['price-drop'], notified: false });
    expect(await Notification.countDocuments({})).toBe(0);

    const deps = fakeDeps({ ok: true, price: 85000 });
    await runBot({ dryRun: false, now: new Date(NOON_VN.getTime() + 3 * 3600_000), deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
    expect(deps.sendTelegram.mock.calls[0]![1].text).toContain('Giảm giá');
    expect(await Notification.countDocuments({ type: 'price-drop' })).toBe(1);
  });

  it('dryRun: không ghi DB, không gửi', async () => {
    const { link } = await seed();
    const before = await ProductLink.findById(link._id).lean();
    const deps = fakeDeps({ ok: true, price: 90000 });
    const report = await runBot({ dryRun: true, now: NOON_VN, deps });

    expect(await PriceSnapshot.countDocuments({})).toBe(0);
    expect(await Notification.countDocuments({})).toBe(0);
    expect(await ProductLink.findById(link._id).lean()).toEqual(before);
    expect(deps.sendTelegram).not.toHaveBeenCalled();
    expect(deps.sendPush).not.toHaveBeenCalled();
    expect(report.dryRun).toBe(true);
    expect(report.links[0]).toMatchObject({ status: 'ok', price: 90000, alerts: ['target-hit'], notified: false });
  });

  it('giờ im lặng: không gửi, không ghi Notification; lượt sau ngoài giờ im lặng thì gửi', async () => {
    await seed();
    const deps = fakeDeps({ ok: true, price: 90000 });
    const report = await runBot({ dryRun: false, now: NIGHT_VN, deps });
    expect(deps.sendTelegram).not.toHaveBeenCalled();
    expect(deps.sendPush).not.toHaveBeenCalled();
    expect(await Notification.countDocuments({})).toBe(0);
    expect(report.links[0]).toMatchObject({ alerts: ['target-hit'], notified: false, quiet: true });

    await runBot({ dryRun: false, now: new Date('2026-12-04T02:00:00Z'), deps }); // 09:00 VN
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
  });

  it('tôn trọng cài đặt kênh: tắt Telegram thì chỉ gửi push', async () => {
    const { user } = await seed();
    await User.updateOne({ _id: user._id }, { $set: { 'settings.notifyTelegram': false } });
    const deps = fakeDeps({ ok: true, price: 90000 });
    await runBot({ dryRun: false, now: NOON_VN, deps });
    expect(deps.sendTelegram).not.toHaveBeenCalled();
    expect(deps.sendPush).toHaveBeenCalledTimes(1);
  });

  it('sự kiện sale ngày mai: 1 tin mỗi user có món muốn mua, dedupe theo eventDate', async () => {
    const { user } = await seed({ status: 'muon-mua', targetPrice: undefined });
    await Product.create({ userId: user._id, name: 'Son', category: 'makeup', status: 'muon-mua' });
    // user khác không có món muốn mua / targetPrice -> không nhận
    const other = await User.create({ email: 'other@example.com', passwordHash: 'x', name: 'O', telegramChatId: '7' });
    await Product.create({ userId: other._id, name: 'Dầu gội', category: 'hair', status: 'dang-dung' });

    const deps = fakeDeps({ ok: true, price: 120000 });
    const eve = new Date('2026-12-11T05:00:00Z'); // 11/12 VN -> ngày mai 12/12
    const report = await runBot({ dryRun: false, now: eve, deps });

    const texts = deps.sendTelegram.mock.calls.map((c) => c[1].text);
    expect(texts).toEqual(['Ngày mai là Sale 12.12 — 2 món trong danh sách muốn mua của bạn']);
    expect(deps.sendTelegram.mock.calls[0]![0]).toBe('42');
    expect(await Notification.countDocuments({ userId: user._id, type: 'sale-event', eventDate: '2026-12-12' })).toBe(1);
    expect(report.saleEvents).toHaveLength(1);

    await runBot({ dryRun: false, now: new Date(eve.getTime() + 3 * 3600_000), deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
  });

  it('B1: giá giảm dần trong giờ im lặng vẫn báo "Giảm giá" ở lượt đầu ngoài giờ im lặng, rồi không gửi lại', async () => {
    const { link } = await seed({ targetPrice: undefined });
    const t0 = new Date('2026-12-03T18:00:00Z'); // 01:00 VN 04/12
    await PriceSnapshot.create({ linkId: link._id, price: 100000, checkedAt: new Date(t0.getTime() - 5 * 86400_000) });
    let price = 90000;
    const deps = fakeDeps(() => ({ ok: true, price }));

    await runBot({ dryRun: false, now: t0, deps }); // 01:00 VN: 90k, im lặng -> giữ
    price = 85000;
    await runBot({ dryRun: false, now: new Date('2026-12-03T21:00:00Z'), deps }); // 04:00 VN: 85k, im lặng
    expect(deps.sendTelegram).not.toHaveBeenCalled();

    const morning = new Date('2026-12-04T03:00:00Z'); // 10:00 VN
    const report = await runBot({ dryRun: false, now: morning, deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
    expect(deps.sendTelegram.mock.calls[0]![1].text).toMatch(/^Giảm giá: .*85\.000.*thấp hơn 15% so với 30 ngày qua$/);
    expect(report.links[0]).toMatchObject({ alerts: ['price-drop'], notified: true, min30d: 100000 });
    expect((await ProductLink.findById(link._id).lean())!.pendingDropBaseline ?? undefined).toBeUndefined();

    await runBot({ dryRun: false, now: new Date(morning.getTime() + 60_000), deps });
    await runBot({ dryRun: false, now: new Date(morning.getTime() + 25 * 3600_000), deps });
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
  });

  it('B1: giá quay lại >= mốc đang giữ thì bỏ mốc', async () => {
    const { link } = await seed({ targetPrice: undefined });
    await PriceSnapshot.create({ linkId: link._id, price: 100000, checkedAt: new Date(NIGHT_VN.getTime() - 5 * 86400_000) });
    let price = 85000;
    const deps = fakeDeps(() => ({ ok: true, price }));
    await runBot({ dryRun: false, now: NIGHT_VN, deps });
    expect((await ProductLink.findById(link._id).lean())!.pendingDropBaseline).toBe(100000);
    price = 100000;
    await runBot({ dryRun: false, now: new Date('2026-12-04T02:00:00Z'), deps });
    expect((await ProductLink.findById(link._id).lean())!.pendingDropBaseline ?? undefined).toBeUndefined();
    expect(deps.sendTelegram).not.toHaveBeenCalled();
  });

  it('B2: giá mới < 40% giá cũ bị nghi ngờ: lượt đầu bỏ qua, lượt sau cùng giá (±2%) thì nhận', async () => {
    const { link } = await seed(); // lastPrice 120000, mục tiêu 100000
    let price = 40000;
    const deps = fakeDeps(() => ({ ok: true, price }));

    const r1 = await runBot({ dryRun: false, now: NOON_VN, deps });
    expect(await PriceSnapshot.countDocuments({ linkId: link._id })).toBe(0);
    expect(deps.sendTelegram).not.toHaveBeenCalled();
    let doc = (await ProductLink.findById(link._id).lean())!;
    expect(doc).toMatchObject({ lastPrice: 120000, trackStatus: 'pending', suspectPrice: 40000 });
    expect(doc.suspectAt).toEqual(NOON_VN);
    expect(r1.links[0]).toMatchObject({ suspect: true, alerts: [], notified: false });
    expect(r1.summary.suspect).toBe(1);

    price = 40500;
    await runBot({ dryRun: false, now: new Date(NOON_VN.getTime() + 3 * 3600_000), deps });
    expect(await PriceSnapshot.countDocuments({ linkId: link._id })).toBe(1);
    doc = (await ProductLink.findById(link._id).lean())!;
    expect(doc).toMatchObject({ lastPrice: 40500, trackStatus: 'ok' });
    expect(doc.suspectPrice ?? undefined).toBeUndefined();
    expect(deps.sendTelegram).toHaveBeenCalledTimes(1);
  });

  it('B2: giá nghi ngờ rồi lượt sau giá khác hẳn -> vẫn nghi ngờ, ghi giá nghi ngờ mới', async () => {
    const { link } = await seed();
    let price = 30000;
    const deps = fakeDeps(() => ({ ok: true, price }));
    await runBot({ dryRun: false, now: NOON_VN, deps });
    price = 45000;
    await runBot({ dryRun: false, now: new Date(NOON_VN.getTime() + 3 * 3600_000), deps });
    expect(await PriceSnapshot.countDocuments({ linkId: link._id })).toBe(0);
    expect((await ProductLink.findById(link._id).lean())!.suspectPrice).toBe(45000);
    expect(deps.sendTelegram).not.toHaveBeenCalled();
  });

  it('B7: lỗi khi xử lý sự kiện sale của 1 user không chặn user khác', async () => {
    const a = await seed({ status: 'muon-mua', targetPrice: undefined });
    const b = await seed({ status: 'muon-mua', targetPrice: undefined });
    const spy = vi.spyOn(Notification, 'exists').mockRejectedValueOnce(new Error('db down'));
    try {
      const deps = fakeDeps({ ok: true, price: 120000 });
      const eve = new Date('2026-12-11T05:00:00Z');
      await runBot({ dryRun: false, now: eve, deps });
      const notified = await Notification.find({ type: 'sale-event' }).lean();
      expect(notified).toHaveLength(1);
      expect([String(a.user._id), String(b.user._id)]).toContain(String(notified[0]!.userId));
      expect(deps.log.mock.calls.some((c) => String(c[0]).includes('db down'))).toBe(true);
    } finally {
      spy.mockRestore();
    }
  });
});

describe('formatRunOutput (B3)', () => {
  it('lượt thường chỉ in 1 dòng tóm tắt, không có tên sản phẩm hay userId', async () => {
    const { user } = await seed();
    const deps = fakeDeps({ ok: true, price: 90000 });
    const report = await runBot({ dryRun: false, now: NOON_VN, deps });
    const out = formatRunOutput(report, { verbose: false });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatch(/^\[bot\] links=1 ok=1 blocked=0 unsupported=0 suspect=0 notified=1 quietSkipped=0 alerts=target-hit:1 saleEvents=0$/);
    const all = out.join('\n');
    expect(all).not.toContain('Kem chống nắng');
    expect(all).not.toContain(String(user._id));
  });

  it('--verbose / --dry-run in thêm chi tiết từng link', async () => {
    await seed();
    const deps = fakeDeps({ ok: true, price: 90000 });
    const report = await runBot({ dryRun: true, now: NOON_VN, deps });
    const out = formatRunOutput(report, { verbose: true });
    expect(out.length).toBeGreaterThan(1);
    expect(out.join('\n')).toContain('Kem chống nắng');
    expect(out[out.length - 1]).toMatch(/^\[bot\] \(dry-run\) links=1/);
  });
});
