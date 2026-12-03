import { parseVndPrice } from '@glowshelf/shared';
import type { PriceResult } from './shopeeAffiliate';

// Dấu hiệu chỉ xuất hiện trên trang captcha/xác minh (trang sản phẩm thường cũng nạp secsdk nên không dùng chữ "captcha" chung chung).
const STRONG_CAPTCHA = [
  /id=["']captcha[_-]container["']/i,
  /captcha[_-]verify/i,
  /<title>\s*Security Check\s*<\/title>/i,
  /Verify to continue/i,
  /Drag the slider/i,
  /Kéo thanh trượt/i,
];
const WEAK_CAPTCHA = /captcha|verify|xác minh/i;

function collectLdPrices(node: unknown, out: number[]): void {
  if (Array.isArray(node)) {
    for (const n of node) collectLdPrices(n, out);
    return;
  }
  if (!node || typeof node !== 'object') return;
  const o = node as Record<string, unknown>;
  if ('offers' in o) {
    const offers = Array.isArray(o.offers) ? o.offers : [o.offers];
    for (const offer of offers) {
      if (!offer || typeof offer !== 'object') continue;
      const of = offer as Record<string, unknown>;
      const p = parseVndPrice((of.lowPrice ?? of.price) as string | number | undefined);
      if (p != null) out.push(p);
    }
  }
  if ('@graph' in o) collectLdPrices(o['@graph'], out);
}

function fromJsonLd(html: string): number | null {
  const prices: number[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    try {
      collectLdPrices(JSON.parse(m[1]!), prices);
    } catch {
      // JSON-LD hỏng -> bỏ qua
    }
  }
  return prices.length ? Math.min(...prices) : null;
}

function embeddedValues(html: string, key: string): number[] {
  const re = new RegExp(`"${key}"\\s*:\\s*(?:"([^"]*)"|(\\d+(?:\\.\\d+)?))`, 'g');
  const out: number[] = [];
  for (const m of html.matchAll(re)) {
    const p = parseVndPrice(m[1] ?? (m[2] != null ? Number(m[2]) : null));
    if (p != null) out.push(p);
  }
  return out;
}

/**
 * Đọc giá từ HTML trang sản phẩm TikTok Shop: JSON-LD `offers.price`/`lowPrice`, rồi JSON nhúng `sale_price`/`real_price`.
 * Giá rỗng/0 không bao giờ thành `ok` (Review Focus 2). Trang captcha → `blocked`.
 */
export function extractTiktokPrice(html: string): PriceResult {
  if (STRONG_CAPTCHA.some((re) => re.test(html))) return { ok: false, reason: 'blocked' };

  const ld = fromJsonLd(html);
  if (ld != null) return { ok: true, price: ld };

  const sale = [...embeddedValues(html, 'sale_price'), ...embeddedValues(html, 'real_price')];
  if (sale.length) {
    const price = Math.min(...sale);
    const original = embeddedValues(html, 'original_price').filter((p) => p > price);
    if (original.length) {
      const originalPrice = Math.max(...original);
      return { ok: true, price, originalPrice, discountPct: Math.round((1 - price / originalPrice) * 100) };
    }
    return { ok: true, price };
  }

  // Không có giá: nếu trang có dấu hiệu xác minh thì coi là bị chặn, ngược lại không tìm thấy.
  return { ok: false, reason: WEAK_CAPTCHA.test(html) ? 'blocked' : 'not-found' };
}

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

type Browser = import('playwright').Browser;
let browserPromise: Promise<Browser> | undefined;

async function getBrowser(): Promise<Browser> {
  // Import lười: test và lượt chạy chỉ có Shopee không cần cài trình duyệt.
  browserPromise ??= import('playwright').then(({ chromium }) => chromium.launch({ headless: true }));
  try {
    return await browserPromise;
  } catch (err) {
    browserPromise = undefined;
    throw err;
  }
}

/** Mở trang bằng Chromium headless (UA mobile, timeout 25s) rồi trích giá. Best-effort: lỗi → `error`/`blocked`. */
export async function fetchTiktokPrice(url: string): Promise<PriceResult> {
  let context: import('playwright').BrowserContext | undefined;
  try {
    const browser = await getBrowser();
    context = await browser.newContext({
      userAgent: MOBILE_UA,
      locale: 'vi-VN',
      viewport: { width: 390, height: 844 },
      isMobile: true,
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25_000);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25_000 });
    // Chờ thêm để script nhúng dữ liệu; không bắt buộc.
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {});
    return extractTiktokPrice(await page.content());
  } catch (err) {
    console.warn(`[tiktok] fetch failed: ${(err as Error).message.split('\n')[0]}`);
    return { ok: false, reason: 'error' };
  } finally {
    await context?.close().catch(() => {});
  }
}

/** Đóng trình duyệt dùng chung (gọi cuối lượt chạy). */
export async function closeTiktokBrowser(): Promise<void> {
  const p = browserPromise;
  browserPromise = undefined;
  if (p) await (await p.catch(() => undefined))?.close().catch(() => {});
}
