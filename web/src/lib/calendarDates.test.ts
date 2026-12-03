import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  dayCellLabel,
  eachDay,
  periodTitle,
  shiftAnchor,
  startOfWeek,
  visibleRange,
  weekdayMon,
} from './calendarDates';

describe('calendarDates', () => {
  it('weekday starts on Monday', () => {
    expect(weekdayMon('2026-11-30')).toBe(0); // thứ Hai
    expect(weekdayMon('2026-12-03')).toBe(3); // thứ Năm
    expect(weekdayMon('2026-12-06')).toBe(6); // Chủ nhật
    expect(startOfWeek('2026-12-06')).toBe('2026-11-30');
  });

  it('adds days and months across boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2027-01-15', -1)).toBe('2026-12-15');
  });

  it('month grid covers whole weeks Monday-first (Dec 2026 = 30/11 .. 3/1, 5 rows)', () => {
    const r = visibleRange('month', '2026-12-03');
    expect(r).toEqual({ from: '2026-11-30', to: '2027-01-03' });
    expect(eachDay(r.from, r.to)).toHaveLength(35);
    // tháng cần 6 hàng
    const aug = visibleRange('month', '2026-08-10');
    expect(eachDay(aug.from, aug.to)).toHaveLength(42);
  });

  it('week and day ranges and navigation', () => {
    expect(visibleRange('week', '2026-12-03')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(visibleRange('day', '2026-12-03')).toEqual({ from: '2026-12-03', to: '2026-12-03' });
    expect(shiftAnchor('week', '2026-12-03', 1)).toBe('2026-12-10');
    expect(shiftAnchor('day', '2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftAnchor('month', '2026-12-03', -1)).toBe('2026-11-03');
  });

  it('Vietnamese labels', () => {
    expect(dayCellLabel('2026-12-03', 2)).toBe('Thứ Năm, 3 tháng 12, 2 sự kiện');
    expect(dayCellLabel('2026-12-03', 0, '2026-12-03')).toBe('Hôm nay, Thứ Năm, 3 tháng 12, không có sự kiện');
    expect(periodTitle('month', '2026-12-03')).toBe('Tháng 12 2026');
    expect(periodTitle('week', '2026-12-03')).toBe('30/11 – 6/12/2026');
    expect(periodTitle('week', '2026-12-31')).toBe('28/12/2026 – 3/1/2027');
    expect(periodTitle('day', '2026-12-03')).toBe('Thứ Năm, 3 tháng 12, 2026');
  });
});
