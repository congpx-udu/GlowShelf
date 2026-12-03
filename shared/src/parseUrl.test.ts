import { describe, expect, it } from 'vitest';
import { InvalidUrlError, parseProductUrl } from './parseUrl.ts';

describe('parseProductUrl', () => {
  it('parses shopee slug url', () => {
    expect(parseProductUrl('https://shopee.vn/Kem-Chong-Nang-i.123456.7890123?sp_atk=x')).toEqual({
      platform: 'shopee', shopId: '123456', itemId: '7890123',
      canonicalUrl: 'https://shopee.vn/product/123456/7890123', needsResolve: false,
    });
  });
  it('parses shopee /product/ url', () => {
    expect(parseProductUrl('https://shopee.vn/product/123456/7890123').itemId).toBe('7890123');
  });
  it('flags short links', () => {
    expect(parseProductUrl('https://s.shopee.vn/AbCd12').needsResolve).toBe(true);
    expect(parseProductUrl('https://shp.ee/abc')).toMatchObject({ platform: 'shopee', needsResolve: true });
    expect(parseProductUrl('https://vt.tiktok.com/ZSabc123/')).toMatchObject({ platform: 'tiktok', needsResolve: true });
    expect(parseProductUrl('https://vm.tiktok.com/ZSabc123/')).toMatchObject({ platform: 'tiktok', needsResolve: true });
  });
  it('parses tiktok product', () => {
    expect(parseProductUrl('https://shop.tiktok.com/view/product/1729384756123456789?region=VN'))
      .toMatchObject({ platform: 'tiktok', productId: '1729384756123456789', needsResolve: false });
    expect(parseProductUrl('https://www.tiktok.com/x?product_id=555')).toMatchObject({ productId: '555' });
  });
  it('other hosts strip tracking params', () => {
    const r = parseProductUrl('https://hasaki.vn/san-pham/abc.html?utm_source=a&xptdk=1&id=2');
    expect(r.platform).toBe('other');
    expect(r.needsResolve).toBe(false);
    expect(r.canonicalUrl).toBe('https://hasaki.vn/san-pham/abc.html?id=2');
  });
  it('throws on invalid', () => {
    expect(() => parseProductUrl('not a url')).toThrow(InvalidUrlError);
    expect(() => parseProductUrl('ftp://shopee.vn/a')).toThrow(InvalidUrlError);
  });
});
