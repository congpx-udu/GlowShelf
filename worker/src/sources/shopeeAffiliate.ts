import { createHash } from 'node:crypto';
import { parseVndPrice } from '@glowshelf/shared';

export type PriceResult =
  | { ok: true; price: number; originalPrice?: number; discountPct?: number; affiliateUrl?: string }
  | { ok: false; reason: 'blocked' | 'not-found' | 'error' | 'not-configured' };

export type ShopeeConfig = {
  appId?: string;
  secret?: string;
  endpoint?: string;
  /** Unix giây; tiêm vào để test. */
  now?: () => number;
  timeoutMs?: number;
};

export const SHOPEE_AFFILIATE_ENDPOINT = 'https://open-api.affiliate.shopee.vn/graphql';

export function shopeeConfigFromEnv(env: NodeJS.ProcessEnv = process.env): ShopeeConfig {
  return { appId: env.SHOPEE_AFFILIATE_APP_ID || undefined, secret: env.SHOPEE_AFFILIATE_SECRET || undefined };
}

/**
 * Header Authorization của Shopee Affiliate Open API:
 * `SHA256 Credential={appId}, Timestamp={ts}, Signature={sha256hex(appId + ts + payload + secret)}`.
 * `payload` phải đúng chuỗi body gửi đi.
 */
export function signShopeeRequest(appId: string, secret: string, timestamp: number, payload: string): string {
  const signature = createHash('sha256').update(`${appId}${timestamp}${payload}${secret}`).digest('hex');
  return `SHA256 Credential=${appId}, Timestamp=${timestamp}, Signature=${signature}`;
}

type OfferNode = {
  priceMin?: string | number | null;
  priceMax?: string | number | null;
  priceDiscountRate?: number | string | null;
  productName?: string | null;
  imageUrl?: string | null;
  offerLink?: string | null;
};

/** Lấy giá thấp nhất của 1 sản phẩm qua `productOfferV2(shopId, itemId)`. Không bao giờ ném lỗi, không log secret. */
export async function fetchShopeePrice(
  ref: { shopId: string; itemId: string },
  cfg: ShopeeConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<PriceResult> {
  if (!cfg.appId || !cfg.secret) return { ok: false, reason: 'not-configured' };
  // id được chèn trực tiếp vào query GraphQL -> chỉ chấp nhận số.
  if (!/^\d+$/.test(ref.shopId) || !/^\d+$/.test(ref.itemId)) return { ok: false, reason: 'not-found' };

  const query = `{ productOfferV2(shopId: ${ref.shopId}, itemId: ${ref.itemId}) { nodes { itemId productName priceMin priceMax priceDiscountRate imageUrl offerLink } } }`;
  const payload = JSON.stringify({ query });
  const timestamp = cfg.now ? cfg.now() : Math.floor(Date.now() / 1000);

  try {
    const res = await fetchImpl(cfg.endpoint ?? SHOPEE_AFFILIATE_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: signShopeeRequest(cfg.appId, cfg.secret, timestamp, payload),
      },
      body: payload,
      signal: AbortSignal.timeout(cfg.timeoutMs ?? 20_000),
    });
    if (res.status === 429 || res.status === 403) return { ok: false, reason: 'blocked' };
    if (!res.ok) return { ok: false, reason: 'error' };
    const json = (await res.json()) as {
      data?: { productOfferV2?: { nodes?: OfferNode[] | null } | null } | null;
      errors?: Array<{ message?: string; extensions?: { code?: number; message?: string } }>;
    };
    if (json.errors?.length) {
      const e = json.errors[0]!;
      console.warn(`[shopee] API error code=${e.extensions?.code ?? '?'} message=${e.extensions?.message ?? e.message ?? '?'}`);
      return { ok: false, reason: 'error' };
    }
    const node = json.data?.productOfferV2?.nodes?.[0];
    if (!node) return { ok: false, reason: 'not-found' };

    const price = parseVndPrice(node.priceMin ?? null) ?? parseVndPrice(node.priceMax ?? null);
    if (price == null) return { ok: false, reason: 'not-found' };
    const rate = Number(node.priceDiscountRate);
    const result: PriceResult = { ok: true, price };
    if (Number.isFinite(rate) && rate > 0 && rate < 100) result.discountPct = Math.round(rate);
    if (node.offerLink) result.affiliateUrl = node.offerLink;
    return result;
  } catch (err) {
    console.warn(`[shopee] request failed: ${(err as Error).name}`);
    return { ok: false, reason: 'error' };
  }
}
