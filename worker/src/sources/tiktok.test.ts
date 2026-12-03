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
});
