import { Hono } from 'hono';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { getSaleEvents, upcomingSaleEvents, type SaleEvent as BuiltInEvent } from '@glowshelf/shared';
import { Product, SaleEvent } from '../models/index.ts';
import { requireUser } from '../auth/session.ts';

const notFound = { error: 'not-found' } as const;

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().slice(0, 10) === s, 'invalid date');

const eventSchema = z.object({
  date: isoDate,
  name: z.string().trim().min(1).max(60),
});

/** Số ngày tối đa của một khoảng `from..to` (tính cả hai đầu): đủ cho lưới tháng 6 tuần (42 ngày) + dư. */
export const MAX_RANGE_DAYS = 62;
const DAY_MS = 86_400_000;
const dayIndex = (s: string) => Date.parse(`${s}T00:00:00Z`) / DAY_MS;

const rangeSchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((r) => r.from <= r.to, { message: 'from must be <= to', path: ['to'] })
  .refine((r) => dayIndex(r.to) - dayIndex(r.from) + 1 <= MAX_RANGE_DAYS, { message: `range > ${MAX_RANGE_DAYS} days`, path: ['to'] });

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

type CustomItem = { date: string; name: string; kind: 'custom'; custom: true; id: string };
type ExpiryItem = { date: string; name: string; kind: 'expiry'; productId: string };
type Item = BuiltInEvent | CustomItem | ExpiryItem;

/** Sự kiện sale có sẵn trong [from, to] (gồm cả hai đầu), kể cả quá khứ. */
function builtInInRange(from: string, to: string): BuiltInEvent[] {
  const years: number[] = [];
  for (let y = Number(from.slice(0, 4)); y <= Number(to.slice(0, 4)); y++) years.push(y);
  return years.flatMap(getSaleEvents).filter((e) => e.date >= from && e.date <= to);
}

export function calendarRoutes() {
  const r = new Hono<{ Variables: { userId: string } }>();
  r.use('*', requireUser);

  /*
   * GET /api/calendar
   *  - ?from=YYYY-MM-DD&to=YYYY-MM-DD (cả hai, gồm 2 đầu, tối đa 62 ngày): sự kiện có sẵn + sự kiện riêng
   *    + ngày hết hạn sản phẩm (kind 'expiry', productId) trong khoảng, kể cả tháng đã qua. Dùng cho lưới lịch.
   *  - ?days=N (cũ, giữ tương thích): từ hôm nay (giờ VN) N ngày, chỉ sự kiện sale (không có hết hạn).
   */
  r.get('/', async (c) => {
    const fromQ = c.req.query('from');
    const toQ = c.req.query('to');
    const custom = (e: { _id: unknown; date: string; name: string }): CustomItem => ({
      date: e.date,
      name: e.name,
      kind: 'custom',
      custom: true,
      id: String(e._id),
    });

    if (fromQ !== undefined || toQ !== undefined) {
      const { from, to } = rangeSchema.parse({ from: fromQ, to: toQ });
      const [mine, expiring] = await Promise.all([
        SaleEvent.find({ userId: c.var.userId, date: { $gte: from, $lte: to } }).lean(),
        // expiryAt lưu dạng chuỗi bắt đầu bằng YYYY-MM-DD (có thể kèm giờ ISO): so sánh chuỗi theo tiền tố ngày.
        // Món đã hết (status 'het') không còn dùng nên không nhắc hạn sử dụng.
        Product.find(
          { userId: c.var.userId, status: { $ne: 'het' }, expiryAt: { $gte: from, $lte: `${to}￿` } },
          { name: 1, expiryAt: 1 },
        ).lean(),
      ]);
      const expiries: ExpiryItem[] = expiring
        .map((p) => ({ date: String(p.expiryAt).slice(0, 10), name: p.name, kind: 'expiry' as const, productId: String(p._id) }))
        .filter((e) => /^\d{4}-\d{2}-\d{2}$/.test(e.date) && e.date >= from && e.date <= to);
      const events: Item[] = [...builtInInRange(from, to), ...mine.map(custom), ...expiries].sort((a, b) => a.date.localeCompare(b.date));
      return c.json({ events });
    }

    const days = Math.min(Math.max(Math.floor(Number(c.req.query('days')) || 60), 1), 366);
    const from = todayVn();
    const end = new Date(Date.parse(`${from}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
    const mine = await SaleEvent.find({ userId: c.var.userId, date: { $gte: from, $lt: end } }).lean();
    const events: Item[] = [...upcomingSaleEvents(from, days), ...mine.map(custom)].sort((a, b) => a.date.localeCompare(b.date));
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
