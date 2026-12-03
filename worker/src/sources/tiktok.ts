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

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/** Các node JSON-LD có `offers` (Product), kể cả trong mảng, `@graph` và ItemList. */
function collectLdProducts(node: unknown, out: Obj[]): void {
  if (Array.isArray(node)) {
    for (const n of node) collectLdProducts(n, out);
    return;
  }
  if (!isObj(node)) return;
  if ('offers' in node) out.push(node);
  if ('@graph' in node) collectLdProducts(node['@graph'], out);
  if ('itemListElement' in node) collectLdProducts(node.itemListElement, out);
  if ('item' in node) collectLdProducts(node.item, out);
}

function ldOfferPrices(product: Obj): number[] {
  const out: number[] = [];
  const offers = Array.isArray(product.offers) ? product.offers : [product.offers];
  for (const offer of offers) {
    if (!isObj(offer)) continue;
    const p = parseVndPrice((offer.lowPrice ?? offer.price) as string | number | undefined);
    if (p != null) out.push(p);
  }
  return out;
}

function ldMatchesId(product: Obj, id: string): boolean {
  for (const key of ['sku', 'productID', 'productId', 'mpn']) {
    if (product[key] != null && String(product[key]) === id) return true;
  }
  for (const key of ['url', '@id']) {
    const v = product[key];
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (typeof v === 'string' && new RegExp(`(^|\\D)${escaped}(\\D|$)`).test(v)) return true;
  }
  return false;
}

/**
 * Giá từ JSON-LD. Có `productId` mà trang chứa nhiều Product (vd. sản phẩm gợi ý) thì chỉ lấy Product khớp id;
 * không cái nào khớp -> bỏ qua JSON-LD.
 */
function fromJsonLd(html: string, productId?: string): number | null {
  const products: Obj[] = [];
  const re = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    try {
      collectLdProducts(JSON.parse(m[1]!), products);
    } catch {
      // JSON-LD hỏng -> bỏ qua
    }
  }
  const scoped = productId && products.length > 1 ? products.filter((p) => ldMatchesId(p, productId)) : products;
  const prices = scoped.flatMap(ldOfferPrices);
  return prices.length ? Math.min(...prices) : null;
}

/** Cách cũ, chỉ khi không biết id sản phẩm: quét mọi giá trị `key` trong HTML. */
function embeddedValues(html: string, key: string): number[] {
  const re = new RegExp(`"${key}"\\s*:\\s*(?:"([^"]*)"|(\\d+(?:\\.\\d+)?))`, 'g');
  const out: number[] = [];
  for (const m of html.matchAll(re)) {
    const p = parseVndPrice(m[1] ?? (m[2] != null ? Number(m[2]) : null));
    if (p != null) out.push(p);
  }
  return out;
}

/** Khoá mang id sản phẩm trong JSON nhúng của TikTok. */
const PRODUCT_ID_KEYS = ['product_id', 'productId', 'item_id', 'itemId'];
const SALE_KEYS = ['sale_price', 'real_price'];

function productIdOf(o: Obj): string | undefined {
  for (const k of PRODUCT_ID_KEYS) if (o[k] != null && typeof o[k] !== 'object') return String(o[k]);
  return undefined;
}

/** Parse mọi `<script>` (trừ JSON-LD) là JSON, hoặc đoạn `{...}` ngoài cùng bên trong (`window.X = {...}`). */
function scriptJsonBlobs(html: string): unknown[] {
  const out: unknown[] = [];
  const re = /<script(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi;
  for (const m of html.matchAll(re)) {
    const body = m[1]!.trim();
    if (!body) continue;
    const first = body.indexOf('{');
    const last = body.lastIndexOf('}');
    const candidates = [body, first >= 0 && last > first ? body.slice(first, last + 1) : ''];
    for (const candidate of candidates) {
      if (!candidate) continue;
      try {
        out.push(JSON.parse(candidate));
        break;
      } catch {
        // không phải JSON -> thử cách khác / bỏ qua
      }
    }
  }
  return out;
}

type Collected = { sale: number[]; original: number[] };

/** Gom giá trong cây con, KHÔNG đi vào object mang id của sản phẩm khác (gợi ý, "cùng shop"...). */
function collectScoped(node: unknown, productId: string, acc: Collected): void {
  if (Array.isArray(node)) {
    for (const n of node) collectScoped(n, productId, acc);
    return;
  }
  if (!isObj(node)) return;
  const pid = productIdOf(node);
  if (pid != null && pid !== productId) return;
  for (const [k, v] of Object.entries(node)) {
    if (v && typeof v === 'object') {
      collectScoped(v, productId, acc);
      continue;
    }
    const target = SALE_KEYS.includes(k) ? acc.sale : k === 'original_price' ? acc.original : undefined;
    if (!target) continue;
    const p = parseVndPrice(v as string | number);
    if (p != null) target.push(p);
  }
}

/** Tìm object có id sản phẩm = `productId` rồi gom giá trong nó (nó không có giá thì xét object cha). */
function findScoped(node: unknown, productId: string, parent: Obj | undefined, acc: Collected): void {
  if (Array.isArray(node)) {
    for (const n of node) findScoped(n, productId, parent, acc);
    return;
  }
  if (!isObj(node)) return;
  const ownId = node.id != null && typeof node.id !== 'object' ? String(node.id) : undefined;
  if (productIdOf(node) === productId || ownId === productId) {
    const own: Collected = { sale: [], original: [] };
    collectScoped(node, productId, own);
    if (!own.sale.length && parent) collectScoped(parent, productId, own);
    acc.sale.push(...own.sale);
    acc.original.push(...own.original);
    return;
  }
  for (const v of Object.values(node)) if (v && typeof v === 'object') findScoped(v, productId, node, acc);
}

function withOriginal(price: number, originals: number[]): PriceResult {
  const original = originals.filter((p) => p > price);
  if (original.length) {
    const originalPrice = Math.max(...original);
    return { ok: true, price, originalPrice, discountPct: Math.round((1 - price / originalPrice) * 100) };
  }
  return { ok: true, price };
}

/**
 * Đọc giá từ HTML trang sản phẩm TikTok Shop: JSON-LD `offers.price`/`lowPrice`, rồi JSON nhúng `sale_price`/`real_price`.
 * Có `productId` (tiktokProductId của link) thì chỉ nhận giá trong object JSON mang đúng id đó (trang còn có sản phẩm
 * gợi ý rẻ hơn); không có -> `not-found`. Giá rỗng/0 không bao giờ thành `ok` (Review Focus 2). Trang captcha → `blocked`.
 */
export function extractTiktokPrice(html: string, productId?: string): PriceResult {
  if (STRONG_CAPTCHA.some((re) => re.test(html))) return { ok: false, reason: 'blocked' };

  const ld = fromJsonLd(html, productId);
  if (ld != null) return { ok: true, price: ld };

  if (productId) {
    const acc: Collected = { sale: [], original: [] };
    for (const blob of scriptJsonBlobs(html)) findScoped(blob, productId, undefined, acc);
    if (acc.sale.length) return withOriginal(Math.min(...acc.sale), acc.original);
  } else {
    const sale = [...embeddedValues(html, 'sale_price'), ...embeddedValues(html, 'real_price')];
    if (sale.length) return withOriginal(Math.min(...sale), embeddedValues(html, 'original_price'));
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
  if (!browserPromise) {
    const launching: Promise<Browser> = import('playwright').then(async ({ chromium }) => {
      const browser = await chromium.launch({ headless: true });
      // Chromium crash/bị kill giữa lượt -> bỏ cache để lần sau mở lại.
      browser.on('disconnected', () => {
        if (browserPromise === launching) browserPromise = undefined;
      });
      return browser;
    });
    browserPromise = launching;
  }
  const current = browserPromise;
  try {
    const browser = await current;
    if (browser.isConnected()) return browser;
    // Mất kết nối mà sự kiện chưa kịp xoá cache: mở trình duyệt mới.
    if (browserPromise === current) browserPromise = undefined;
    return await getBrowser();
  } catch (err) {
    if (browserPromise === current) browserPromise = undefined;
    throw err;
  }
}

/** Mở trang bằng Chromium headless (UA mobile, timeout 25s) rồi trích giá. Best-effort: lỗi → `error`/`blocked`. */
export async function fetchTiktokPrice(url: string, productId?: string): Promise<PriceResult> {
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
    return extractTiktokPrice(await page.content(), productId);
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
