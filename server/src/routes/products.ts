import { Hono } from 'hono';
import { isValidObjectId, type Types } from 'mongoose';
import {
  InvalidUrlError,
  linkInputSchema,
  parseProductUrl,
  productInputSchema,
  productPatchSchema,
  type ParsedLink,
} from '@glowshelf/shared';
import { PriceSnapshot, Product, ProductLink } from '../models/index.ts';
import { requireUser } from '../auth/session.ts';
import { resolveShortUrl } from '../lib/resolveUrl.ts';

export type RouteDeps = { fetchImpl?: typeof fetch };

const notFound = { error: 'not-found' } as const;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type LinkLean = {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  lastPrice?: number | null;
  targetPrice?: number | null;
};

type LatestSnap = { originalPrice?: number; discountPct?: number };

/** Gắn links (kèm originalPrice/discountPct từ snapshot mới nhất, 1 aggregate), bestPrice, onSale cho danh sách sản phẩm. */
async function withLinks<P extends { _id: Types.ObjectId }>(userId: string, products: P[]) {
  const ids = products.map((p) => p._id);
  const links = (await ProductLink.find({ userId, productId: { $in: ids } }).lean()) as unknown as LinkLean[];

  const latest = await PriceSnapshot.aggregate([
    { $match: { linkId: { $in: links.map((l) => l._id) } } },
    { $sort: { checkedAt: -1 } },
    { $group: { _id: '$linkId', originalPrice: { $first: '$originalPrice' }, discountPct: { $first: '$discountPct' } } },
  ]);
  const snapOf = new Map<string, LatestSnap>(latest.map((s) => [String(s._id), s]));

  const decorate = (l: LinkLean) => {
    const snap = snapOf.get(String(l._id));
    const orig = snap?.originalPrice;
    const discountPct =
      snap?.discountPct ??
      (orig != null && l.lastPrice != null && orig > l.lastPrice ? Math.round(((orig - l.lastPrice) / orig) * 100) : undefined);
    return {
      ...l,
      ...(orig != null ? { originalPrice: orig } : {}),
      ...(discountPct != null ? { discountPct } : {}),
    };
  };
  const onSaleLink = (l: LinkLean) => {
    if (l.lastPrice == null) return false;
    const orig = snapOf.get(String(l._id))?.originalPrice;
    return (orig != null && orig > l.lastPrice) || (l.targetPrice != null && l.lastPrice <= l.targetPrice);
  };

  const byProduct = new Map<string, LinkLean[]>();
  for (const l of links) {
    const k = String(l.productId);
    byProduct.set(k, [...(byProduct.get(k) ?? []), l]);
  }
  return products.map((p) => {
    const ls = byProduct.get(String(p._id)) ?? [];
    const prices = ls.map((l) => l.lastPrice).filter((x): x is number => typeof x === 'number');
    return {
      ...p,
      links: ls.map(decorate),
      bestPrice: prices.length ? Math.min(...prices) : undefined,
      onSale: ls.some(onSaleLink),
    };
  });
}

export function productRoutes(deps: RouteDeps = {}) {
  const r = new Hono<{ Variables: { userId: string } }>();
  r.use('*', requireUser);

  r.get('/', async (c) => {
    const userId = c.var.userId;
    const { status, category, q } = c.req.query();
    const filter: Record<string, unknown> = { userId };
    if (status) filter.status = status;
    if (category) filter.category = category;
    if (q?.trim()) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: rx }, { brand: rx }];
    }
    const products = await Product.find(filter).sort({ updatedAt: -1 }).lean();
    return c.json({ products: await withLinks(userId, products) });
  });

  r.post('/', async (c) => {
    const input = productInputSchema.parse(await c.req.json().catch(() => ({})));
    const product = await Product.create({ ...input, userId: c.var.userId });
    return c.json({ product }, 201);
  });

  r.get('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const product = await Product.findOne({ _id: id, userId: c.var.userId }).lean();
    if (!product) return c.json(notFound, 404);
    const [dto] = await withLinks(c.var.userId, [product]);
    return c.json({ product: dto });
  });

  r.patch('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const input = productPatchSchema.parse(await c.req.json().catch(() => ({})));
    // null = xoá trường tuỳ chọn ($unset).
    const $set: Record<string, unknown> = {};
    const $unset: Record<string, 1> = {};
    for (const [k, v] of Object.entries(input)) {
      if (v === null) $unset[k] = 1;
      else if (v !== undefined) $set[k] = v;
    }
    const update = { ...(Object.keys($set).length ? { $set } : {}), ...(Object.keys($unset).length ? { $unset } : {}) };
    const product = await Product.findOneAndUpdate({ _id: id, userId: c.var.userId }, update, { returnDocument: 'after' });
    if (!product) return c.json(notFound, 404);
    return c.json({ product });
  });

  r.delete('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const userId = c.var.userId;
    const product = await Product.findOneAndDelete({ _id: id, userId });
    if (!product) return c.json(notFound, 404);
    const linkIds = (await ProductLink.find({ productId: id, userId }, { _id: 1 }).lean()).map((l) => l._id);
    await PriceSnapshot.deleteMany({ linkId: { $in: linkIds } });
    await ProductLink.deleteMany({ productId: id, userId });
    return c.json({ ok: true });
  });

  r.post('/:id/links', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const userId = c.var.userId;
    if (!(await Product.exists({ _id: id, userId }))) return c.json(notFound, 404);
    const input = linkInputSchema.parse(await c.req.json().catch(() => ({})));

    let parsed: ParsedLink;
    let resolvedUrl: string | undefined;
    try {
      parsed = parseProductUrl(input.url);
      if (parsed.needsResolve) {
        resolvedUrl = await resolveShortUrl(input.url, deps.fetchImpl ?? fetch);
        parsed = parseProductUrl(resolvedUrl);
      }
    } catch (err) {
      if (err instanceof InvalidUrlError) return c.json({ error: 'invalid-url', message: err.message }, 400);
      throw err;
    }

    const supported =
      (parsed.platform === 'shopee' && !!parsed.shopId && !!parsed.itemId) ||
      (parsed.platform === 'tiktok' && !!parsed.productId);
    const link = await ProductLink.create({
      productId: id,
      userId,
      platform: parsed.platform,
      url: input.url,
      resolvedUrl: resolvedUrl && resolvedUrl !== input.url ? resolvedUrl : undefined,
      shopId: parsed.shopId,
      itemId: parsed.itemId,
      tiktokProductId: parsed.productId,
      targetPrice: input.targetPrice,
      alertOnAnyDrop: input.alertOnAnyDrop,
      manualPrice: input.manualPrice,
      trackStatus: supported ? 'pending' : 'unsupported',
      ...(input.manualPrice ? { lastPrice: input.manualPrice, lowestPrice: input.manualPrice } : {}),
    });
    if (input.manualPrice) await PriceSnapshot.create({ linkId: link._id, price: input.manualPrice });
    return c.json({ link }, 201);
  });

  return r;
}
