import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { registerAndLogin, startMemoryDb } from '../test/helpers.ts';
import { resolveShortUrl } from '../lib/resolveUrl.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const jsonOf = async (r: Response) => (await r.json()) as any;
let stop: () => Promise<void>;
beforeAll(async () => {
  stop = await startMemoryDb();
});
afterAll(async () => {
  await stop();
});

const fakeFetch = (async (url: string | URL | Request) => {
  if (String(url).startsWith('https://s.shopee.vn/AbCd12')) {
    return new Response(null, { status: 302, headers: { location: 'https://shopee.vn/x-i.111.222' } });
  }
  return new Response(null, { status: 200 });
}) as typeof fetch;
const app = createApp({ fetchImpl: fakeFetch });

const call = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

async function newProduct(cookie: string): Promise<string> {
  const r = await jsonOf(
    await call(cookie, 'POST', '/api/products', { name: 'P', category: 'skincare', status: 'dang-dung' }),
  );
  return r.product._id;
}

describe('links routes', () => {
  it('adding shopee link parses ids', async () => {
    const cookie = await registerAndLogin(app);
    const id = await newProduct(cookie);
    const res = await call(cookie, 'POST', `/api/products/${id}/links`, {
      url: 'https://shopee.vn/Serum-i.456.7890123',
    });
    expect(res.status).toBe(201);
    const { link } = await jsonOf(res);
    expect(link.platform).toBe('shopee');
    expect(link.shopId).toBe('456');
    expect(link.itemId).toBe('7890123');
    expect(link.trackStatus).toBe('pending');
  });

  it('adding short link resolves redirect', async () => {
    const cookie = await registerAndLogin(app);
    const id = await newProduct(cookie);
    const res = await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'https://s.shopee.vn/AbCd12' });
    expect(res.status).toBe(201);
    const { link } = await jsonOf(res);
    expect(link.platform).toBe('shopee');
    expect(link.shopId).toBe('111');
    expect(link.itemId).toBe('222');
    expect(link.trackStatus).toBe('pending');
  });

  it('other platform link is unsupported', async () => {
    const cookie = await registerAndLogin(app);
    const id = await newProduct(cookie);
    const res = await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'https://hasaki.vn/san-pham/abc.html' });
    expect(res.status).toBe(201);
    const { link } = await jsonOf(res);
    expect(link.platform).toBe('other');
    expect(link.trackStatus).toBe('unsupported');
  });

  it('manual price seeds history', async () => {
    const cookie = await registerAndLogin(app);
    const id = await newProduct(cookie);
    const { link } = await jsonOf(
      await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'https://hasaki.vn/a.html', manualPrice: 120000 }),
    );
    expect(link.lastPrice).toBe(120000);
    expect(link.lowestPrice).toBe(120000);
    const h = await jsonOf(await call(cookie, 'GET', `/api/links/${link._id}/history?days=90`));
    expect(h.points).toHaveLength(1);
    expect(h.points[0].price).toBe(120000);
    expect(typeof h.points[0].t).toBe('string');
  });

  it('invalid url returns 400', async () => {
    const cookie = await registerAndLogin(app);
    const id = await newProduct(cookie);
    const res = await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'not a url' });
    expect(res.status).toBe(400);
  });

  it('patch link updates fields and manualPrice adds snapshot; delete removes', async () => {
    const cookie = await registerAndLogin(app);
    const id = await newProduct(cookie);
    const { link } = await jsonOf(
      await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'https://shopee.vn/x-i.1.2' }),
    );
    const lid = link._id;
    const p = await call(cookie, 'PATCH', `/api/links/${lid}`, { targetPrice: 90000, tracking: false, manualPrice: 95000 });
    expect(p.status).toBe(200);
    const body = (await jsonOf(p)).link;
    expect(body.targetPrice).toBe(90000);
    expect(body.tracking).toBe(false);
    expect(body.lastPrice).toBe(95000);
    expect(body.lowestPrice).toBe(95000);
    expect((await jsonOf(await call(cookie, 'GET', `/api/links/${lid}/history`))).points).toHaveLength(1);
    expect((await call(cookie, 'PATCH', `/api/links/${lid}`, { targetPrice: -5 })).status).toBe(400);
    expect((await call(cookie, 'DELETE', `/api/links/${lid}`)).status).toBe(200);
    expect((await call(cookie, 'DELETE', `/api/links/${lid}`)).status).toBe(404);
  });
});

describe('resolveShortUrl', () => {
  it('follows up to 5 hops and returns original url on error', async () => {
    let n = 0;
    const loop = (async () => {
      n++;
      return new Response(null, { status: 302, headers: { location: `https://a.test/${n}` } });
    }) as typeof fetch;
    expect(await resolveShortUrl('https://a.test/0', loop)).toBe('https://a.test/5');
    const boom = (async () => {
      throw new Error('net');
    }) as typeof fetch;
    expect(await resolveShortUrl('https://a.test/x', boom)).toBe('https://a.test/x');
  });
});
