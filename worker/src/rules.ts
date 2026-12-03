import type { AlertType } from '@glowshelf/shared';

export type PriceInput = {
  newPrice: number;
  targetPrice?: number;
  alertOnAnyDrop: boolean;
  /** Giá thấp nhất 30 ngày qua, tính TRƯỚC khi ghi snapshot mới. */
  min30d?: number;
  dropThresholdPct: number;
};

const positive = (n: number | null | undefined): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;

/** Trả danh sách loại cảnh báo theo thứ tự ưu tiên (target-hit trước). Giá ≤ 0 không bao giờ sinh cảnh báo. */
export function evaluatePrice(i: PriceInput): AlertType[] {
  if (!positive(i.newPrice)) return [];
  const alerts: AlertType[] = [];
  if (positive(i.targetPrice) && i.newPrice <= i.targetPrice) alerts.push('target-hit');
  if (i.alertOnAnyDrop && positive(i.min30d) && i.newPrice <= i.min30d * (1 - i.dropThresholdPct / 100)) {
    alerts.push('price-drop');
  }
  return alerts;
}

const DAY_MS = 24 * 3600 * 1000;

/** Gửi nếu chưa từng gửi, đã ≥ 24h kể từ lần trước, hoặc giá mới thấp hơn giá đã báo. */
export function shouldNotify(
  prev: { sentAt: Date; price?: number | null } | undefined,
  newPrice: number | undefined,
  now: Date,
): boolean {
  if (!prev) return true;
  if (now.getTime() - prev.sentAt.getTime() >= DAY_MS) return true;
  return newPrice != null && prev.price != null && newPrice < prev.price;
}

function toMinutes(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h <= 23 && min <= 59 ? h * 60 + min : null;
}

/** Phút trong ngày (0..1439) theo múi giờ cho trước. */
export function minutesInZone(now: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(
    now,
  );
  const g = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return g('hour') * 60 + g('minute');
}

/** [start, end) theo giờ địa phương; hỗ trợ khoảng vắt qua nửa đêm. start == end hoặc giá trị sai → không im lặng. */
export function inQuietHours(now: Date, start: string, end: string, tz = 'Asia/Ho_Chi_Minh'): boolean {
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (s == null || e == null || s === e) return false;
  const t = minutesInZone(now, tz);
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/** Ngày theo giờ VN dạng YYYY-MM-DD. */
export function dateInZone(now: Date, tz = 'Asia/Ho_Chi_Minh'): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(
    now,
  );
  const g = (t: string) => parts.find((p) => p.type === t)!.value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}

/** Cộng ngày trên chuỗi YYYY-MM-DD (lịch thuần, không phụ thuộc múi giờ). */
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d) + days * DAY_MS).toISOString().slice(0, 10);
}
