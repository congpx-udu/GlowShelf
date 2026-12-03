/*
 * Toán ngày cho lịch sale: mọi phép tính trên chuỗi 'YYYY-MM-DD' theo UTC (ngày thuần, không lệch múi giờ).
 * "Hôm nay" lấy theo giờ Việt Nam ở lib/sale.ts (todayVn). Tuần bắt đầu thứ Hai (T2 ... CN).
 */

export type CalendarView = 'month' | 'week' | 'day';

const DAY_MS = 86_400_000;
const p2 = (n: number) => String(n).padStart(2, '0');

export const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);
export const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDays(date: string, n: number): string {
  return fromUtc(toUtc(date) + n * DAY_MS);
}

/** Cộng tháng, giữ ngày nếu được, kẹp về ngày cuối tháng (31/1 + 1 tháng = 28 hoặc 29/2). */
export function addMonths(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const first = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  return `${first.getUTCFullYear()}-${p2(first.getUTCMonth() + 1)}-${p2(Math.min(d, last))}`;
}

/** 0 = thứ Hai ... 6 = Chủ nhật. */
export function weekdayMon(date: string): number {
  return (new Date(toUtc(date)).getUTCDay() + 6) % 7;
}

export const startOfWeek = (date: string) => addDays(date, -weekdayMon(date));
export const startOfMonth = (date: string) => `${date.slice(0, 7)}-01`;
export const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

export function endOfMonth(date: string): string {
  const [y, m] = date.split('-').map(Number) as [number, number];
  return fromUtc(Date.UTC(y, m, 0));
}

export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
}

/** Danh sách ngày [from, to] gồm cả hai đầu. */
export function eachDay(from: string, to: string): string[] {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/** Khoảng ngày hiển thị của mỗi chế độ. Tháng: từ T2 của tuần chứa ngày 1 tới CN của tuần chứa ngày cuối (35 hoặc 42 ngày). */
export function visibleRange(view: CalendarView, anchor: string): { from: string; to: string } {
  if (view === 'day') return { from: anchor, to: anchor };
  if (view === 'week') {
    const from = startOfWeek(anchor);
    return { from, to: addDays(from, 6) };
  }
  const from = startOfWeek(startOfMonth(anchor));
  const last = endOfMonth(anchor);
  return { from, to: addDays(last, 6 - weekdayMon(last)) };
}

/** Bước Quay lại / Tiếp theo chế độ đang xem. */
export function shiftAnchor(view: CalendarView, anchor: string, dir: -1 | 1): string {
  if (view === 'month') return addMonths(anchor, dir);
  return addDays(anchor, view === 'week' ? 7 * dir : dir);
}

export const WEEKDAY_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
export const WEEKDAY_LONG = ['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật'] as const;

const parts = (date: string) => date.split('-').map(Number) as [number, number, number];

/** "Thứ Năm, 3 tháng 12" (+ ", 2026" khi withYear). */
export function longDateVi(date: string, withYear = false): string {
  const [y, m, d] = parts(date);
  return `${WEEKDAY_LONG[weekdayMon(date)]}, ${d} tháng ${m}${withYear ? `, ${y}` : ''}`;
}

/** Nhãn cho ô ngày (trình đọc màn hình): "Thứ Năm, 3 tháng 12, 2 sự kiện". */
export function dayCellLabel(date: string, count: number, today?: string): string {
  const base = `${longDateVi(date)}, ${count === 0 ? 'không có sự kiện' : `${count} sự kiện`}`;
  return date === today ? `Hôm nay, ${base}` : base;
}

/** Tiêu đề thanh công cụ: "Tháng 12 2026" / "30/11 – 6/12/2026" / "Thứ Năm, 3 tháng 12, 2026". */
export function periodTitle(view: CalendarView, anchor: string): string {
  const [y, m] = parts(anchor);
  if (view === 'month') return `Tháng ${m} ${y}`;
  if (view === 'day') return longDateVi(anchor, true);
  const { from, to } = visibleRange('week', anchor);
  const [fy, fm, fd] = parts(from);
  const [ty, tm, td] = parts(to);
  return fy === ty ? `${fd}/${fm} – ${td}/${tm}/${ty}` : `${fd}/${fm}/${fy} – ${td}/${tm}/${ty}`;
}
