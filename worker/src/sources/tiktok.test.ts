import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { extractTiktokPrice } from './tiktok';

const fixture = (name: string) =>
  readFileSync(fileURLToPath(new URL(`./__fixtures__/${name}`, import.meta.url)), 'utf8');

describe('extractTiktokPrice', () => {
  it('fixture ok -> giá từ JSON-LD', () => {
    expect(extractTiktokPrice(fixture('tiktok-ok.html'))).toEqual({ ok: true, price: 189000 });
  });

  it('fixture captcha -> blocked', () => {
    expect(extractTiktokPrice(fixture('tiktok-captcha.html'))).toEqual({ ok: false, reason: 'blocked' });
  });

  it('JSON-LD giá "0" -> không ok', () => {
    const html = `<script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"0","priceCurrency":"VND"}}</script>`;
    expect(extractTiktokPrice(html).ok).toBe(false);
  });

  it('JSON nhúng sale_price "0" -> không ok', () => {
    expect(extractTiktokPrice('<script>{"sale_price":"0","real_price":"0"}</script>').ok).toBe(false);
  });

  it('fallback JSON nhúng sale_price / real_price', () => {
    expect(extractTiktokPrice('<script>{"sale_price":"₫125.000","original_price":"₫250.000"}</script>')).toEqual({
      ok: true,
      price: 125000,
      originalPrice: 250000,
      discountPct: 50,
    });
    expect(extractTiktokPrice('<script>{"real_price":99000}</script>')).toEqual({ ok: true, price: 99000 });
  });

  it('JSON-LD lowPrice (AggregateOffer, dạng mảng)', () => {
    const html = `<script type="application/ld+json">[{"@type":"Product","offers":{"@type":"AggregateOffer","lowPrice":"79000","highPrice":"120000"}}]</script>`;
    expect(extractTiktokPrice(html)).toEqual({ ok: true, price: 79000 });
  });

  it('trang không có giá -> không ok', () => {
    expect(extractTiktokPrice('<html><body></body></html>').ok).toBe(false);
  });

  it('B2: bỏ qua giá của sản phẩm gợi ý rẻ hơn, chỉ lấy giá của đúng tiktokProductId', () => {
    expect(extractTiktokPrice(fixture('tiktok-recommended.html'), '1729500000000000001')).toEqual({
      ok: true,
      price: 289000,
      originalPrice: 350000,
      discountPct: 17,
    });
  });

  it('B2: JSON nhúng không có object nào mang đúng product id -> not-found', () => {
    expect(extractTiktokPrice(fixture('tiktok-recommended.html'), '123')).toEqual({ ok: false, reason: 'not-found' });
  });

  it('B2: nhiều Product trong JSON-LD -> chỉ lấy offers của sản phẩm khớp id', () => {
    const html = `<script type="application/ld+json">[
      {"@type":"Product","sku":"555","offers":{"@type":"Offer","price":"15000"}},
      {"@type":"Product","productID":"999","url":"https://www.tiktok.com/view/product/999","offers":{"@type":"Offer","price":"189000"}}
    ]</script>`;
    expect(extractTiktokPrice(html, '999')).toEqual({ ok: true, price: 189000 });
    // Nhiều Product mà không cái nào khớp id -> không dùng JSON-LD.
    expect(extractTiktokPrice(html, '42')).toEqual({ ok: false, reason: 'not-found' });
  });
});
