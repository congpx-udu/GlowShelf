import { Hono } from 'hono';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { PriceSnapshot, ProductLink } from '../models/index.ts';
import { requireUser } from '../auth/session.ts';

const notFound = { error: 'not-found' } as const;

const linkPatchSchema = z.object({
  targetPrice: z.number().int().positive().nullable().optional(),
  alertOnAnyDrop: z.boolean().optional(),
  manualPrice: z.number().int().positive().optional(),
  tracking: z.boolean().optional(),
});

export function linkRoutes() {
  const r = new Hono<{ Variables: { userId: string } }>();
  r.use('*', requireUser);

  r.patch('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const input = linkPatchSchema.parse(await c.req.json().catch(() => ({})));
    const link = await ProductLink.findOne({ _id: id, userId: c.var.userId });
    if (!link) return c.json(notFound, 404);

    if (input.targetPrice !== undefined) link.targetPrice = input.targetPrice ?? undefined;
    if (input.alertOnAnyDrop !== undefined) link.alertOnAnyDrop = input.alertOnAnyDrop;
    if (input.tracking !== undefined) link.tracking = input.tracking;
    if (input.manualPrice !== undefined) {
      link.manualPrice = input.manualPrice;
      link.lastPrice = input.manualPrice;
      link.lowestPrice = Math.min(link.lowestPrice ?? input.manualPrice, input.manualPrice);
      await PriceSnapshot.create({ linkId: link._id, price: input.manualPrice });
    }
    await link.save();
    return c.json({ link });
  });

  r.delete('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const link = await ProductLink.findOneAndDelete({ _id: id, userId: c.var.userId });
    if (!link) return c.json(notFound, 404);
    await PriceSnapshot.deleteMany({ linkId: link._id });
    return c.json({ ok: true });
  });

  r.get('/:id/history', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    if (!(await ProductLink.exists({ _id: id, userId: c.var.userId }))) return c.json(notFound, 404);
    const days = Math.min(Math.max(Math.floor(Number(c.req.query('days')) || 90), 1), 180);
    const since = new Date(Date.now() - days * 86_400_000);
    const snaps = await PriceSnapshot.find({ linkId: id, checkedAt: { $gte: since } })
      .sort({ checkedAt: 1 })
      .lean();
    return c.json({ points: snaps.map((s) => ({ t: s.checkedAt.toISOString(), price: s.price })) });
  });

  return r;
}
