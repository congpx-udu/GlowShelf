import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.ts';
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

  it('range query returns past built-in events, custom events and product expiry dates (inclusive)', async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00+07:00'));
    await call(a, 'POST', '/api/calendar', { date: '2026-11-30', name: 'Cuối tháng' });
    await call(b, 'POST', '/api/calendar', { date: '2026-11-20', name: 'Của người khác' });
    const made = await jsonOf(await call(a, 'POST', '/api/products', { name: 'Kem chống nắng', category: 'skincare', status: 'dang-dung', expiryAt: '2026-11-11' }));
    await call(a, 'POST', '/api/products', { name: 'Ngoài khoảng', category: 'skincare', status: 'dang-dung', expiryAt: '2027-01-05' });
    await call(b, 'POST', '/api/products', { name: 'Của B', category: 'skincare', status: 'dang-dung', expiryAt: '2026-11-12' });

    const res = await jsonOf(await call(a, 'GET', '/api/calendar?from=2026-11-01&to=2026-11-30'));
    const dates = res.events.map((e: { date: string }) => e.date);
    expect(dates).toEqual([...dates].sort());
    expect(dates[0]).toBe('2026-11-11');
    expect(dates.at(-1)).toBe('2026-11-30');
    expect(res.events.find((e: { kind: string }) => e.kind === 'black-friday').date).toBe('2026-11-27');
    const expiry = res.events.filter((e: { kind: string }) => e.kind === 'expiry');
    expect(expiry).toEqual([{ date: '2026-11-11', name: 'Kem chống nắng', kind: 'expiry', productId: made.product._id }]);
    const custom = res.events.filter((e: { custom?: boolean }) => e.custom);
    expect(custom.map((e: { name: string }) => e.name)).toEqual(['Cuối tháng']);
  });

  it('range query spans years and accepts ISO datetime expiry strings', async () => {
    const a = await registerAndLogin(app);
    await call(a, 'POST', '/api/products', { name: 'Serum', category: 'skincare', status: 'dang-dung', expiryAt: '2027-01-02T00:00:00.000Z' });
    const res = await jsonOf(await call(a, 'GET', '/api/calendar?from=2026-12-28&to=2027-01-03'));
    expect(res.events.map((e: { date: string; kind: string }) => `${e.date}:${e.kind}`)).toEqual(['2027-01-01:double-day', '2027-01-02:expiry']);
  });

  it('range query skips expiry dates of finished products (status het)', async () => {
    const a = await registerAndLogin(app);
    await call(a, 'POST', '/api/products', { name: 'Đã hết', category: 'skincare', status: 'het', expiryAt: '2026-10-10' });
    const using = await jsonOf(await call(a, 'POST', '/api/products', { name: 'Đang dùng', category: 'skincare', status: 'dang-dung', expiryAt: '2026-10-11' }));
    const wish = await jsonOf(await call(a, 'POST', '/api/products', { name: 'Muốn mua', category: 'skincare', status: 'muon-mua', expiryAt: '2026-10-12' }));
    const res = await jsonOf(await call(a, 'GET', '/api/calendar?from=2026-10-01&to=2026-10-31'));
    const expiry = res.events.filter((e: { kind: string }) => e.kind === 'expiry');
    expect(expiry.map((e: { productId: string }) => e.productId)).toEqual([using.product._id, wish.product._id]);
    // Chuyển sang "het" -> biến mất khỏi lịch.
    await call(a, 'PATCH', `/api/products/${using.product._id}`, { status: 'het' });
    const after = await jsonOf(await call(a, 'GET', '/api/calendar?from=2026-10-01&to=2026-10-31'));
    expect(after.events.filter((e: { kind: string }) => e.kind === 'expiry').map((e: { name: string }) => e.name)).toEqual(['Muốn mua']);
  });

  it('validates the range: both bounds, real dates, order, max 62 days', async () => {
    const a = await registerAndLogin(app);
    const get = async (qs: string) => (await call(a, 'GET', `/api/calendar?${qs}`)).status;
    expect(await get('from=2026-12-01')).toBe(400);
    expect(await get('to=2026-12-01')).toBe(400);
    expect(await get('from=2026-02-30&to=2026-03-02')).toBe(400);
    expect(await get('from=2026-12-10&to=2026-12-01')).toBe(400);
    expect(await get('from=2026-01-01&to=2026-03-04')).toBe(400); // 63 ngày
    expect(await get('from=2026-01-01&to=2026-03-03')).toBe(200); // 62 ngày
    expect(await get('from=2026-12-01&to=2026-12-01')).toBe(200);
  });

  it('requires login', async () => {
    expect((await app.request('/api/calendar')).status).toBe(401);
  });
});
