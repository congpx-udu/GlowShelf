import type { Platform } from './enums.ts';

export type ParsedLink = {
  platform: Platform;
  canonicalUrl: string;
  shopId?: string;
  itemId?: string;
  productId?: string;
  needsResolve: boolean;
};

export class InvalidUrlError extends Error {
  constructor(raw: string) {
    super(`Không phải URL http(s) hợp lệ: ${raw}`);
    this.name = 'InvalidUrlError';
  }
}

const TRACKING = (k: string) => k.startsWith('utm_') || k === 'sp_atk' || k === 'xptdk';
const TIKTOK_HOSTS = ['shop.tiktok.com', 'www.tiktok.com', 'vt.tiktok.com', 'vm.tiktok.com', 'shop-vn.tiktok.com'];

function stripTracking(u: URL): string {
  const c = new URL(u.toString());
  c.hash = '';
  for (const k of [...c.searchParams.keys()]) if (TRACKING(k)) c.searchParams.delete(k);
  return c.toString();
}

export function parseProductUrl(raw: string): ParsedLink {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    throw new InvalidUrlError(raw);
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new InvalidUrlError(raw);
  const host = u.hostname.toLowerCase();

  if (host === 'shp.ee' || host === 's.shopee.vn') {
    return { platform: 'shopee', canonicalUrl: stripTracking(u), needsResolve: true };
  }
  if (host === 'shopee.vn' || host.endsWith('.shopee.vn')) {
    const m = u.pathname.match(/-i\.(\d+)\.(\d+)/) ?? u.pathname.match(/\/product\/(\d+)\/(\d+)/);
    if (m) {
      return {
        platform: 'shopee', shopId: m[1], itemId: m[2],
        canonicalUrl: `https://shopee.vn/product/${m[1]}/${m[2]}`, needsResolve: false,
      };
    }
    return { platform: 'shopee', canonicalUrl: stripTracking(u), needsResolve: false };
  }
  if (TIKTOK_HOSTS.includes(host)) {
    const m = u.pathname.match(/\/product\/(\d+)/);
    const q = u.searchParams.get('product_id');
    const productId = m?.[1] ?? (q && /^\d+$/.test(q) ? q : undefined);
    const needsResolve = host === 'vt.tiktok.com' || host === 'vm.tiktok.com';
    return {
      platform: 'tiktok',
      ...(productId ? { productId } : {}),
      canonicalUrl: stripTracking(u),
      needsResolve,
    };
  }
  return { platform: 'other', canonicalUrl: stripTracking(u), needsResolve: false };
}
