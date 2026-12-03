import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app';
import { registerAndLogin, startMemoryDb } from '../test/helpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jsonOf = async (r: Response) => (await r.json()) as any;
let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});
afterEach(() => vi.useRealTimers());

const app = createApp();
const call = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

describe('calendar routes', () => {
  it('calendar returns built-in and custom events in date order', async () => {
    const cookie = await registerAndLogin(app);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00+07:00'));
    const created = await call(cookie, 'POST', '/api/calendar', { date: '2026-12-13', name: 'Sinh nhật shop' });
    expect(created.status).toBe(201);
    const res = await jsonOf(await call(cookie, 'GET', '/api/calendar?days=30'));
    const dates = res.events.map((e: { date: string }) => e.date);
    expect(dates[0]).toBe('2026-12-12');
    expect(dates).toEqual([...dates].sort());
    expect(dates).toContain('2026-12-15');
    const custom = res.events.find((e: { custom?: boolean }) => e.custom);
    expect(custom.name).toBe('Sinh nhật shop');
    expect(custom.id).toBeTruthy();
  });

  it('uses Vietnam date for today (UTC evening is next day in VN)', async () => {
    const cookie = await registerAndLogin(app);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-11T20:00:00Z')); // 12-12 03:00 VN
    const res = await jsonOf(await call(cookie, 'GET', '/api/calendar?days=1'));
    expect(res.events.map((e: { date: string }) => e.date)).toEqual(['2026-12-12']);
  });

  it('validates custom event and isolates delete per user', async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    expect((await call(a, 'POST', '/api/calendar', { date: '2026-02-30', name: 'x' })).status).toBe(400);
    expect((await call(a, 'POST', '/api/calendar', { date: '2026-12-13', name: '' })).status).toBe(400);
    const ev = await jsonOf(await call(a, 'POST', '/api/calendar', { date: '2026-12-13', name: 'Mine' }));
    expect((await call(b, 'DELETE', `/api/calendar/${ev.event.id}`)).status).toBe(404);
    expect((await call(a, 'DELETE', `/api/calendar/${ev.event.id}`)).status).toBe(200);
    expect((await call(a, 'DELETE', `/api/calendar/${ev.event.id}`)).status).toBe(404);
  });

  it('requires login', async () => {
    expect((await app.request('/api/calendar')).status).toBe(401);
  });
});
