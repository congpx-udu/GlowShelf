import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../app.ts';
import { PriceSnapshot, Product, ProductLink, SaleEvent, User } from '../models/index.ts';
import { startMemoryDb } from '../test/helpers.ts';
import { DEV_JWT_SECRET, applyDevDefaults } from './devEnv.ts';
import { DEMO_EMAIL, DEMO_PASSWORD, seedDemo } from './seedDemo.ts';

describe('seedDemo', () => {
  let stop: () => Promise<void>;
  beforeAll(async () => {
    stop = await startMemoryDb();
  });
  afterAll(async () => stop());

  it('tạo tài khoản demo đăng nhập được, sản phẩm có lịch sử giá và sale', async () => {
    const r = await seedDemo();
    expect(r).toEqual({ userCreated: true, productsCreated: 8, eventsCreated: 2 });

    const app = createApp();
    const login = await app.request('/api/auth/login', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: DEMO_EMAIL, password: DEMO_PASSWORD }),
    });
    expect(login.status).toBe(200);
    const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]!;

    const { products: items } = (await (await app.request('/api/products', { headers: { cookie } })).json()) as {
      products: { links: { discountPct?: number }[] }[];
    };
    expect(items).toHaveLength(8);
    expect(items.some((p) => p.links.some((l) => (l.discountPct ?? 0) > 0))).toBe(true);
    expect(await PriceSnapshot.countDocuments()).toBeGreaterThanOrEqual(6 * 30);
  });

  it('chạy lại không nhân đôi dữ liệu', async () => {
    const r = await seedDemo();
    expect(r).toEqual({ userCreated: false, productsCreated: 0, eventsCreated: 0 });
    expect(await User.countDocuments({ email: DEMO_EMAIL })).toBe(1);
    expect(await Product.countDocuments()).toBe(8);
    expect(await ProductLink.countDocuments()).toBe(7);
    expect(await SaleEvent.countDocuments()).toBe(2);
  });
});

describe('applyDevDefaults', () => {
  it('điền JWT_SECRET/APP_URL khi thiếu, giữ giá trị đã đặt', () => {
    const env: NodeJS.ProcessEnv = { APP_URL: 'http://x' };
    expect(applyDevDefaults(env)).toEqual(['JWT_SECRET']);
    expect(env.JWT_SECRET).toBe(DEV_JWT_SECRET);
    expect(env.APP_URL).toBe('http://x');
  });

  it('không bao giờ áp dụng khi NODE_ENV=production', () => {
    const env: NodeJS.ProcessEnv = { NODE_ENV: 'production' };
    expect(applyDevDefaults(env)).toEqual([]);
    expect(env.JWT_SECRET).toBeUndefined();
    expect(env.APP_URL).toBeUndefined();
  });
});
