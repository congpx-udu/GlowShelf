import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { PushSubscription } from '../models/index.ts';
import { registerAndLogin, startMemoryDb } from '../test/helpers.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jsonOf = async (r: Response) => (await r.json()) as any;
let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});

const app = createApp();
const call = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('settings routes', () => {
  it('returns defaults', async () => {
    process.env.TELEGRAM_BOT_USERNAME = 'glowshelf_bot';
    const cookie = await registerAndLogin(app);
    const r = await jsonOf(await call(cookie, 'GET', '/api/settings'));
    expect(r.settings.dropThresholdPct).toBe(10);
    expect(r.settings.quietStart).toBe('23:00');
    expect(r.telegramConnected).toBe(false);
    expect(r.telegramBotUsername).toBe('glowshelf_bot');
  });

  it('settings patch validates', async () => {
    const cookie = await registerAndLogin(app);
    expect((await call(cookie, 'PATCH', '/api/settings', { dropThresholdPct: 0 })).status).toBe(400);
    expect((await call(cookie, 'PATCH', '/api/settings', { quietStart: '25:00' })).status).toBe(400);
    const ok = await call(cookie, 'PATCH', '/api/settings', { quietStart: '22:30' });
    expect(ok.status).toBe(200);
    const r = await jsonOf(await call(cookie, 'GET', '/api/settings'));
    expect(r.settings.quietStart).toBe('22:30');
    expect(r.settings.quietEnd).toBe('07:00');
  });

  it('push subscribe upserts by endpoint and unsubscribe removes', async () => {
    const cookie = await registerAndLogin(app);
    const body = { endpoint: 'https://push.example.com/abc', keys: { p256dh: 'k', auth: 'a' } };
    expect((await call(cookie, 'POST', '/api/push/subscribe', body)).status).toBe(201);
    expect((await call(cookie, 'POST', '/api/push/subscribe', body)).status).toBe(201);
    expect((await call(cookie, 'POST', '/api/push/subscribe', { endpoint: 'nope' })).status).toBe(400);
    expect(await PushSubscription.countDocuments({ endpoint: body.endpoint })).toBe(1);
    expect((await call(cookie, 'POST', '/api/push/unsubscribe', { endpoint: body.endpoint })).status).toBe(204);
    expect(await PushSubscription.countDocuments({ endpoint: body.endpoint })).toBe(0);
  });

  it('push subscribe chỉ nhận endpoint https:', async () => {
    const cookie = await registerAndLogin(app);
    const keys = { p256dh: 'k', auth: 'a' };
    for (const endpoint of ['http://push.example.com/abc', 'ftp://push.example.com/abc', 'javascript:alert(1)', 'file:///etc/passwd']) {
      expect((await call(cookie, 'POST', '/api/push/subscribe', { endpoint, keys })).status).toBe(400);
    }
    expect(await PushSubscription.countDocuments({})).toBe(0);
    expect((await call(cookie, 'POST', '/api/push/subscribe', { endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys })).status).toBe(201);
  });
});
