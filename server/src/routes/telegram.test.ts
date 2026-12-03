import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.ts';
import { ProductLink, User } from '../models/index.ts';
import { registerAndLogin, startMemoryDb } from '../test/helpers.ts';
import { sendTelegram } from '../lib/telegram.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jsonOf = async (r: Response) => (await r.json()) as any;
let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});
beforeEach(() => {
  process.env.TELEGRAM_WEBHOOK_SECRET = 'sekret';
  process.env.TELEGRAM_BOT_USERNAME = 'glowshelf_bot';
});

const sent: { chatId: string | number; text: string }[] = [];
const app = createApp({
  sendTelegram: async (chatId, msg) => {
    sent.push({ chatId, text: msg.text });
  },
});
const call = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const hook = (body: unknown, secret: string | null = 'sekret') =>
  app.request('/api/telegram/webhook', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(secret ? { 'x-telegram-bot-api-secret-token': secret } : {}) },
    body: JSON.stringify(body),
  });
const say = (chatId: number, text: string) => hook({ message: { chat: { id: chatId }, text } });
const tokenOf = async (cookie: string) => {
  const r = await jsonOf(await call(cookie, 'POST', '/api/telegram/link-token'));
  expect(r.url).toMatch(/^https:\/\/t\.me\/glowshelf_bot\?start=[\w-]{32}$/);
  return r.url.split('start=')[1] as string;
};
const connected = async (cookie: string) => (await jsonOf(await call(cookie, 'GET', '/api/settings'))).telegramConnected;

describe('telegram webhook', () => {
  it('telegram webhook rejects bad secret', async () => {
    expect((await hook({}, 'wrong')).status).toBe(401);
    expect((await hook({}, null)).status).toBe(401);
    delete process.env.TELEGRAM_WEBHOOK_SECRET;
    expect((await hook({}, 'anything')).status).toBe(401);
  });

  it('ignores non-message updates', async () => {
    expect((await hook({ edited_message: {} })).status).toBe(200);
    expect((await hook({ message: { text: 5 } })).status).toBe(200);
  });

  it('telegram /start links chat and token is single-use', async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    const token = await tokenOf(a);
    expect((await say(42, `/start ${token}`)).status).toBe(200);
    expect(await connected(a)).toBe(true);
    expect(sent.at(-1)).toEqual({ chatId: '42', text: 'Đã kết nối với GlowShelf' });
    await say(43, `/start ${token}`);
    expect(await connected(b)).toBe(false);
    expect(await User.findOne({ telegramChatId: '43' })).toBeNull();
  });

  it('telegram /stop unlinks', async () => {
    const a = await registerAndLogin(app);
    await say(77, `/start ${await tokenOf(a)}`);
    expect(await connected(a)).toBe(true);
    expect((await say(77, '/stop')).status).toBe(200);
    expect(await connected(a)).toBe(false);
  });

  it('link-token khi chưa đặt TELEGRAM_BOT_USERNAME -> 503 telegram-not-configured', async () => {
    const cookie = await registerAndLogin(app);
    delete process.env.TELEGRAM_BOT_USERNAME;
    const r = await call(cookie, 'POST', '/api/telegram/link-token');
    expect(r.status).toBe(503);
    expect(await r.json()).toEqual({ error: 'telegram-not-configured' });
    process.env.TELEGRAM_BOT_USERNAME = '  ';
    expect((await call(cookie, 'POST', '/api/telegram/link-token')).status).toBe(503);
  });

  it('DELETE /telegram/link disconnects', async () => {
    const a = await registerAndLogin(app);
    await say(78, `/start ${await tokenOf(a)}`);
    expect((await call(a, 'DELETE', '/api/telegram/link')).status).toBe(200);
    expect(await connected(a)).toBe(false);
  });

  it('/list replies with tracked links', async () => {
    const a = await registerAndLogin(app);
    await say(80, `/start ${await tokenOf(a)}`);
    const p = await jsonOf(
      await call(a, 'POST', '/api/products', { name: 'Kem chống nắng', category: 'skincare', status: 'dang-dung' }),
    );
    const user = await User.findOne({ telegramChatId: '80' });
    await ProductLink.create({
      userId: user!._id,
      productId: p.product._id,
      platform: 'other',
      url: 'https://example.com/x',
      tracking: true,
      lastPrice: 199000,
    });
    await say(80, '/list');
    const text = sent.at(-1)!.text;
    expect(text).toContain('Kem chống nắng');
    expect(text).toMatch(/199\.000/);
  });
});

describe('sendTelegram', () => {
  it('posts sendMessage with token in path and no photo', async () => {
    const f = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    await sendTelegram(5, { text: 'hi' }, 'TKN');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.telegram.org/botTKN/sendMessage');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toEqual({ chat_id: 5, text: 'hi' });
    vi.unstubAllGlobals();
  });

  it('posts sendPhoto with caption and Mua ngay button', async () => {
    const f = vi.fn(async () => new Response('{"ok":true}', { status: 200 }));
    vi.stubGlobal('fetch', f);
    await sendTelegram('9', { text: 'cap', photoUrl: 'https://i/x.jpg', buttonUrl: 'https://b/y' }, 'TKN');
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.telegram.org/botTKN/sendPhoto');
    expect(JSON.parse(init.body as string)).toEqual({
      chat_id: '9',
      photo: 'https://i/x.jpg',
      caption: 'cap',
      reply_markup: { inline_keyboard: [[{ text: 'Mua ngay', url: 'https://b/y' }]] },
    });
    vi.unstubAllGlobals();
  });

  it('throws on non-ok without leaking token', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('bad', { status: 403 })));
    const err = await sendTelegram(1, { text: 'x' }, 'SECRETTOKEN').then(() => new Error('did not throw'), (e: Error) => e);
    expect(err.message).toContain('403');
    expect(err.message).not.toContain('SECRETTOKEN');
    vi.unstubAllGlobals();
  });

  it('throws when token missing', async () => {
    delete process.env.TELEGRAM_BOT_TOKEN;
    await expect(sendTelegram(1, { text: 'x' })).rejects.toThrow(/TELEGRAM_BOT_TOKEN/);
  });
});
