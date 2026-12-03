import bcrypt from 'bcryptjs';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.ts';
import { startMemoryDb } from '../test/helpers.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jsonOf = async (r: Response) => (await r.json()) as any;
const app = createApp();
let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});

const json = (body: unknown) => ({
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
});
const reg = { email: 'Lan@Example.com', password: 'password123', name: 'Lan' };

describe('auth routes', () => {
  it('register then me returns the user', async () => {
    const res = await app.request('/api/auth/register', json(reg));
    expect(res.status).toBe(201);
    const setCookie = res.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('gs_session=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    const cookie = setCookie.split(';')[0]!;
    const me = await app.request('/api/auth/me', { headers: { cookie } });
    expect(me.status).toBe(200);
    const body = await jsonOf(me);
    expect(body.user.email).toBe('lan@example.com');
    expect(JSON.stringify(body)).not.toContain('passwordHash');
  });

  it('register rejects short password', async () => {
    const res = await app.request('/api/auth/register', json({ ...reg, email: 'x@y.com', password: 'short' }));
    expect(res.status).toBe(400);
    expect((await jsonOf(res)).error).toBe('validation');
  });

  it('register duplicate email (case-insensitive)', async () => {
    const res = await app.request('/api/auth/register', json({ ...reg, email: 'LAN@example.COM' }));
    expect(res.status).toBe(409);
    const body = await jsonOf(res);
    expect(body.error).toBe('email-taken');
    expect(JSON.stringify(body)).not.toContain('passwordHash');
  });

  it('login ok and wrong password', async () => {
    const ok = await app.request('/api/auth/login', json({ email: 'lan@example.com', password: 'password123' }));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('set-cookie')).toContain('gs_session=');
    expect(JSON.stringify(await jsonOf(ok))).not.toContain('passwordHash');
    const bad = await app.request('/api/auth/login', json({ email: 'lan@example.com', password: 'wrongpass1' }));
    expect(bad.status).toBe(401);
    expect((await jsonOf(bad)).error).toBe('invalid-credentials');
    const unknown = await app.request('/api/auth/login', json({ email: 'nobody@example.com', password: 'wrongpass1' }));
    expect(unknown.status).toBe(401);
    expect(await jsonOf(unknown)).toEqual({ error: "invalid-credentials" });
  });

  it("unknown-email login still runs bcrypt.compare", async () => {
    const spy = vi.spyOn(bcrypt, "compare");
    try {
      const res = await app.request("/api/auth/login", json({ email: "ghost@example.com", password: "wrongpass1" }));
      expect(res.status).toBe(401);
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      spy.mockRestore();
    }
  });

  it('me without cookie', async () => {
    const res = await app.request('/api/auth/me');
    expect(res.status).toBe(401);
    expect((await jsonOf(res)).error).toBe('unauthorized');
    const bad = await app.request('/api/auth/me', { headers: { cookie: 'gs_session=garbage' } });
    expect(bad.status).toBe(401);
  });

  it('logout clears cookie', async () => {
    const res = await app.request('/api/auth/logout', { method: 'POST' });
    expect(res.status).toBe(204);
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});
