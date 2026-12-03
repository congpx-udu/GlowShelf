import { Hono } from 'hono';
import { isValidObjectId, type Types } from 'mongoose';
import {
  InvalidUrlError,
  linkInputSchema,
  parseProductUrl,
  productInputSchema,
  type ParsedLink,
} from '@glowshelf/shared';
import { PriceSnapshot, Product, ProductLink } from '../models';
import { requireUser } from '../auth/session';
import { resolveShortUrl } from '../lib/resolveUrl';

export type RouteDeps = { fetchImpl?: typeof fetch };

const notFound = { error: 'not-found' } as const;
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

type LinkLean = {
  _id: Types.ObjectId;
  productId: Types.ObjectId;
  lastPrice?: number | null;
  targetPrice?: number | null;
};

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
    const ids = products.map((p) => p._id);
    const links = (await ProductLink.find({ userId, productId: { $in: ids } }).lean()) as unknown as LinkLean[];

    // Snapshot mới nhất của mỗi link (để biết giá gốc).
    const latest = await PriceSnapshot.aggregate([
      { $match: { linkId: { $in: links.map((l) => l._id) } } },
      { $sort: { checkedAt: -1 } },
      { $group: { _id: '$linkId', originalPrice: { $first: '$originalPrice' } } },
    ]);
    const originalOf = new Map<string, number | undefined>(latest.map((s) => [String(s._id), s.originalPrice]));

    const onSaleLink = (l: LinkLean) => {
      if (l.lastPrice == null) return false;
      const orig = originalOf.get(String(l._id));
      return (orig != null && orig > l.lastPrice) || (l.targetPrice != null && l.lastPrice <= l.targetPrice);
    };

    const byProduct = new Map<string, LinkLean[]>();
    for (const l of links) {
      const k = String(l.productId);
      byProduct.set(k, [...(byProduct.get(k) ?? []), l]);
    }
    return c.json({
      products: products.map((p) => {
        const ls = byProduct.get(String(p._id)) ?? [];
        const prices = ls.map((l) => l.lastPrice).filter((x): x is number => typeof x === 'number');
        return {
          ...p,
          links: ls,
          bestPrice: prices.length ? Math.min(...prices) : undefined,
          onSale: ls.some(onSaleLink),
        };
      }),
    });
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
    const links = await ProductLink.find({ productId: id, userId: c.var.userId }).lean();
    return c.json({ product: { ...product, links } });
  });

  r.patch('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const input = productInputSchema.partial().parse(await c.req.json().catch(() => ({})));
    const product = await Product.findOneAndUpdate({ _id: id, userId: c.var.userId }, { $set: input }, { returnDocument: 'after' });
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
