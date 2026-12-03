import { Hono } from 'hono';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { upcomingSaleEvents, type SaleEvent as BuiltInEvent } from '@glowshelf/shared';
import { SaleEvent } from '../models';
import { requireUser } from '../auth/session';

const notFound = { error: 'not-found' } as const;

const eventSchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((s) => new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s, 'invalid date'),
  name: z.string().trim().min(1).max(60),
});

/** Ngày hiện tại theo giờ VN dạng YYYY-MM-DD. */
export function todayVn(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

type Item = BuiltInEvent | { date: string; name: string; kind: 'custom'; custom: true; id: string };

export function calendarRoutes() {
  const r = new Hono<{ Variables: { userId: string } }>();
  r.use('*', requireUser);

  r.get('/', async (c) => {
    const days = Math.min(Math.max(Math.floor(Number(c.req.query('days')) || 60), 1), 366);
    const from = todayVn();
    const end = new Date(Date.parse(`${from}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
    const custom = await SaleEvent.find({ userId: c.var.userId, date: { $gte: from, $lt: end } }).lean();
    const events: Item[] = [
      ...upcomingSaleEvents(from, days),
      ...custom.map((e) => ({ date: e.date, name: e.name, kind: 'custom' as const, custom: true as const, id: String(e._id) })),
    ].sort((a, b) => a.date.localeCompare(b.date));
    return c.json({ events });
  });

  r.post('/', async (c) => {
    const input = eventSchema.parse(await c.req.json().catch(() => ({})));
    const e = await SaleEvent.create({ userId: c.var.userId, ...input });
    return c.json({ event: { id: String(e._id), date: e.date, name: e.name, custom: true } }, 201);
  });

  r.delete('/:id', async (c) => {
    const id = c.req.param('id');
    if (!isValidObjectId(id)) return c.json(notFound, 404);
    const e = await SaleEvent.findOneAndDelete({ _id: id, userId: c.var.userId });
    if (!e) return c.json(notFound, 404);
    return c.json({ ok: true });
  });

  return r;
}
