import { timingSafeEqual, randomBytes } from 'node:crypto';
import { Hono } from 'hono';
import { formatVnd } from '@glowshelf/shared';
import { Product, ProductLink, User } from '../models/index.ts';
import { requireUser } from '../auth/session.ts';
import type { SendTelegram } from '../lib/telegram.ts';

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

type Update = { message?: { chat?: { id?: unknown }; text?: unknown } };

export function telegramRoutes(send: SendTelegram) {
  const r = new Hono<{ Variables: { userId: string } }>();

  r.post('/link-token', requireUser, async (c) => {
    const bot = process.env.TELEGRAM_BOT_USERNAME?.trim();
    if (!bot) return c.json({ error: 'telegram-not-configured' }, 503);
    const token = randomBytes(24).toString('base64url');
    await User.updateOne({ _id: c.var.userId }, { $set: { telegramLinkToken: token } });
    return c.json({ url: `https://t.me/${bot}?start=${token}` });
  });

  r.delete('/link', requireUser, async (c) => {
    await User.updateOne({ _id: c.var.userId }, { $unset: { telegramChatId: 1, telegramLinkToken: 1 } });
    return c.json({ ok: true });
  });

  // Telegram luôn nhận 200 sau khi xác thực secret; lỗi xử lý được nuốt để Telegram không retry vô hạn.
  r.post('/webhook', async (c) => {
    const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
    const got = c.req.header('x-telegram-bot-api-secret-token');
    if (!expected || !got || !safeEqual(got, expected)) return c.json({ error: 'unauthorized' }, 401);

    const update = (await c.req.json().catch(() => null)) as Update | null;
    const rawId = update?.message?.chat?.id;
    const text = update?.message?.text;
    if ((typeof rawId !== 'number' && typeof rawId !== 'string') || typeof text !== 'string') return c.json({ ok: true });
    const chatId = String(rawId);
    const [cmdRaw, arg] = text.trim().split(/\s+/, 2);
    const cmd = (cmdRaw ?? '').split('@')[0]!.toLowerCase();

    try {
      if (cmd === '/start' && arg) {
        const user = await User.findOneAndUpdate(
          { telegramLinkToken: arg },
          { $set: { telegramChatId: chatId }, $unset: { telegramLinkToken: 1 } },
        );
        if (user) await send(chatId, { text: 'Đã kết nối với GlowShelf' });
        else await send(chatId, { text: 'Mã kết nối không hợp lệ hoặc đã dùng. Hãy tạo mã mới trong GlowShelf.' });
      } else if (cmd === '/stop') {
        const res = await User.updateMany({ telegramChatId: chatId }, { $unset: { telegramChatId: 1 } });
        await send(chatId, {
          text: res.modifiedCount ? 'Đã ngắt kết nối khỏi GlowShelf' : 'Chat này chưa kết nối với GlowShelf',
        });
      } else if (cmd === '/list') {
        const user = await User.findOne({ telegramChatId: chatId });
        if (!user) {
          await send(chatId, { text: 'Chat này chưa kết nối với GlowShelf' });
        } else {
          const links = await ProductLink.find({ userId: user._id, tracking: true }).lean();
          const products = await Product.find({ _id: { $in: links.map((l) => l.productId) } }).lean();
          const names = new Map(products.map((p) => [String(p._id), p.name]));
          const lines = links.map(
            (l) => `- ${names.get(String(l.productId)) ?? 'Sản phẩm'}: ${l.lastPrice ? formatVnd(l.lastPrice) : 'chưa có giá'}`,
          );
          await send(chatId, { text: lines.length ? `Đang theo dõi:\n${lines.join('\n')}` : 'Bạn chưa theo dõi sản phẩm nào.' });
        }
      }
    } catch (err) {
      console.error('telegram webhook handler failed', err instanceof Error ? err.message : 'unknown');
    }
    return c.json({ ok: true });
  });

  return r;
}
