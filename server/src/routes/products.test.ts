import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { PriceSnapshot, ProductLink } from '../models/index.ts';
import { registerAndLogin, startMemoryDb } from '../test/helpers.ts';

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

const call = (cookie: string, method: string, path: string, body?: unknown) =>
  app.request(path, {
    method,
    headers: { cookie, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const base = { name: 'Serum Vitamin C', brand: 'Klairs', category: 'skincare', status: 'dang-dung' };

describe('products routes', () => {
  it('requires login', async () => {
    expect((await app.request('/api/products')).status).toBe(401);
  });

  it('create, list, get, patch, delete product', async () => {
    const cookie = await registerAndLogin(app);
    const created = await call(cookie, 'POST', '/api/products', base);
    expect(created.status).toBe(201);
    const { product } = await jsonOf(created);
    expect(product.name).toBe('Serum Vitamin C');
    const id = product._id;

    await call(cookie, 'POST', '/api/products', {
      ...base,
      name: 'Son Romand',
      brand: 'Romand',
      category: 'makeup',
      status: 'muon-mua',
    });

    const all = await jsonOf(await call(cookie, 'GET', '/api/products'));
    expect(all.products).toHaveLength(2);
    expect(all.products[0].links).toEqual([]);
    expect(all.products[0].onSale).toBe(false);

    const wish = await jsonOf(await call(cookie, 'GET', '/api/products?status=muon-mua'));
    expect(wish.products.map((p: { name: string }) => p.name)).toEqual(['Son Romand']);
    expect((await jsonOf(await call(cookie, 'GET', '/api/products?q=klAIRS'))).products).toHaveLength(1);
    expect((await jsonOf(await call(cookie, 'GET', '/api/products?q=serum'))).products).toHaveLength(1);
    expect((await jsonOf(await call(cookie, 'GET', '/api/products?category=makeup'))).products).toHaveLength(1);

    const got = await jsonOf(await call(cookie, 'GET', `/api/products/${id}`));
    expect(got.product.name).toBe('Serum Vitamin C');

    const patched = await call(cookie, 'PATCH', `/api/products/${id}`, { status: 'het' });
    expect(patched.status).toBe(200);
    expect((await jsonOf(patched)).product.status).toBe('het');
    expect((await call(cookie, 'PATCH', `/api/products/${id}`, { status: 'bad' })).status).toBe(400);

    // link + snapshot bị xoá theo
    const lk = await jsonOf(
      await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'https://shopee.vn/x-i.1.2', manualPrice: 100000 }),
    );
    const linkId = lk.link._id;
    expect((await call(cookie, 'DELETE', `/api/products/${id}`)).status).toBe(200);
    expect((await call(cookie, 'GET', `/api/products/${id}`)).status).toBe(404);
    expect(await ProductLink.countDocuments({ _id: linkId })).toBe(0);
    expect(await PriceSnapshot.countDocuments({ linkId })).toBe(0);
  });

  it('invalid ObjectId returns 404', async () => {
    const cookie = await registerAndLogin(app);
    expect((await call(cookie, 'GET', '/api/products/not-an-id')).status).toBe(404);
  });

  it('computes onSale and bestPrice', async () => {
    const cookie = await registerAndLogin(app);
    const { product } = await jsonOf(await call(cookie, 'POST', '/api/products', base));
    const id = product._id;
    await call(cookie, 'POST', `/api/products/${id}/links`, {
      url: 'https://shopee.vn/x-i.1.2',
      manualPrice: 200000,
      targetPrice: 250000,
    });
    await call(cookie, 'POST', `/api/products/${id}/links`, { url: 'https://shopee.vn/y-i.1.3', manualPrice: 150000 });
    const list = await jsonOf(await call(cookie, 'GET', '/api/products'));
    expect(list.products[0].bestPrice).toBe(150000);
    expect(list.products[0].onSale).toBe(true);
  });

  it('exposes originalPrice and discountPct from the latest snapshot (list and detail)', async () => {
    const cookie = await registerAndLogin(app);
    const { product } = await jsonOf(await call(cookie, 'POST', '/api/products', base));
    const { link } = await jsonOf(
      await call(cookie, 'POST', `/api/products/${product._id}/links`, { url: 'https://shopee.vn/x-i.1.2', manualPrice: 70000 }),
    );
    await PriceSnapshot.create({ linkId: link._id, price: 70000, originalPrice: 100000, checkedAt: new Date(Date.now() + 1000) });
    const list = await jsonOf(await call(cookie, 'GET', '/api/products'));
    expect(list.products[0].links[0]).toMatchObject({ originalPrice: 100000, discountPct: 30 });
    expect(list.products[0].onSale).toBe(true);
    const detail = await jsonOf(await call(cookie, 'GET', `/api/products/${product._id}`));
    expect(detail.product.links[0]).toMatchObject({ originalPrice: 100000, discountPct: 30 });
    expect(detail.product.onSale).toBe(true);
  });

  it('PATCH with null clears optional fields', async () => {
    const cookie = await registerAndLogin(app);
    const { product } = await jsonOf(await call(cookie, 'POST', '/api/products', { ...base, notes: 'hello' }));
    const res = await call(cookie, 'PATCH', `/api/products/${product._id}`, { notes: null, brand: null, name: 'Mới' });
    expect(res.status).toBe(200);
    const got = (await jsonOf(await call(cookie, 'GET', `/api/products/${product._id}`))).product;
    expect(got.notes).toBeUndefined();
    expect(got.brand).toBeUndefined();
    expect(got.name).toBe('Mới');
  });

  it('cross-user access returns 404', async () => {
    const a = await registerAndLogin(app);
    const b = await registerAndLogin(app);
    const { product } = await jsonOf(await call(a, 'POST', '/api/products', base));
    const id = product._id;
    const lk = await jsonOf(
      await call(a, 'POST', `/api/products/${id}/links`, { url: 'https://shopee.vn/x-i.1.2', manualPrice: 5000 }),
    );
    const linkId = lk.link._id;

    const cases: [string, string, unknown?][] = [
      ['GET', `/api/products/${id}`],
      ['PATCH', `/api/products/${id}`, { name: 'hack' }],
      ['DELETE', `/api/products/${id}`],
      ['POST', `/api/products/${id}/links`, { url: 'https://shopee.vn/x-i.1.9' }],
      ['PATCH', `/api/links/${linkId}`, { targetPrice: 1 }],
      ['DELETE', `/api/links/${linkId}`],
      ['GET', `/api/links/${linkId}/history`],
    ];
    for (const [m, p, body] of cases) {
      const res = await call(b, m, p, body);
      expect(res.status, `${m} ${p}`).toBe(404);
      expect((await jsonOf(res)).error).toBe('not-found');
    }
    expect((await call(a, 'GET', `/api/products/${id}`)).status).toBe(200);
    expect((await jsonOf(await call(b, 'GET', '/api/products'))).products).toHaveLength(0);
  });
});
