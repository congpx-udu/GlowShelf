import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { fetchShopeePrice, signShopeeRequest } from './shopeeAffiliate';

const cfg = { appId: '123', secret: 'secret', now: () => 1700000000 };
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

describe('signShopeeRequest', () => {
  it('ký sha256(appId+timestamp+payload+secret) đúng định dạng header', () => {
    const sig = createHash('sha256').update('1231700000000{"query":"x"}secret').digest('hex');
    expect(signShopeeRequest('123', 'secret', 1700000000, '{"query":"x"}')).toBe(
      `SHA256 Credential=123, Timestamp=1700000000, Signature=${sig}`,
    );
  });
});

describe('fetchShopeePrice', () => {
  it('đọc priceMin, priceDiscountRate, offerLink và ký đúng body gửi đi', async () => {
    const fetchImpl = vi.fn(async (_url: string, _init: RequestInit) =>
      jsonResponse({
        data: {
          productOfferV2: {
            nodes: [
              { priceMin: '99000.00', priceMax: '150000.00', priceDiscountRate: 20, offerLink: 'https://s.shopee.vn/abc' },
            ],
          },
        },
      }),
    );
    const r = await fetchShopeePrice({ shopId: '111', itemId: '222' }, cfg, fetchImpl as unknown as typeof fetch);
    expect(r).toMatchObject({ ok: true, price: 99000, discountPct: 20, affiliateUrl: 'https://s.shopee.vn/abc' });

    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe('https://open-api.affiliate.shopee.vn/graphql');
    expect(init.method).toBe('POST');
    const body = init.body as string;
    expect(body).toContain('productOfferV2(shopId: 111, itemId: 222)');
    const sig = createHash('sha256').update(`1231700000000${body}secret`).digest('hex');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `SHA256 Credential=123, Timestamp=1700000000, Signature=${sig}`,
    );
  });

  it('nodes rỗng -> not-found', async () => {
    const fetchImpl = async () => jsonResponse({ data: { productOfferV2: { nodes: [] } } });
    expect(await fetchShopeePrice({ shopId: '1', itemId: '2' }, cfg, fetchImpl as typeof fetch)).toEqual({
      ok: false,
      reason: 'not-found',
    });
  });

  it('thiếu env -> not-configured, không gọi mạng', async () => {
    const fetchImpl = vi.fn();
    expect(await fetchShopeePrice({ shopId: '1', itemId: '2' }, {}, fetchImpl as unknown as typeof fetch)).toEqual({
      ok: false,
      reason: 'not-configured',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('giá 0 -> không ok', async () => {
    const fetchImpl = async () => jsonResponse({ data: { productOfferV2: { nodes: [{ priceMin: '0.00' }] } } });
    const r = await fetchShopeePrice({ shopId: '1', itemId: '2' }, cfg, fetchImpl as typeof fetch);
    expect(r.ok).toBe(false);
  });

  it('lỗi GraphQL / mạng -> error, 429 -> blocked', async () => {
    const gqlErr = async () => jsonResponse({ errors: [{ message: 'Invalid Signature', extensions: { code: 10020 } }] });
    expect(await fetchShopeePrice({ shopId: '1', itemId: '2' }, cfg, gqlErr as typeof fetch)).toEqual({
      ok: false,
      reason: 'error',
    });
    const http429 = async () => jsonResponse({}, 429);
    expect(await fetchShopeePrice({ shopId: '1', itemId: '2' }, cfg, http429 as typeof fetch)).toEqual({
      ok: false,
      reason: 'blocked',
    });
    const boom = async () => {
      throw new Error('network');
    };
    expect(await fetchShopeePrice({ shopId: '1', itemId: '2' }, cfg, boom as typeof fetch)).toEqual({
      ok: false,
      reason: 'error',
    });
  });

  it('id không phải số -> not-found, không gọi mạng', async () => {
    const fetchImpl = vi.fn();
    expect(
      await fetchShopeePrice({ shopId: '1) {x}', itemId: '2' }, cfg, fetchImpl as unknown as typeof fetch),
    ).toEqual({ ok: false, reason: 'not-found' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
