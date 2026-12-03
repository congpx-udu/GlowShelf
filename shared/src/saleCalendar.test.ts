import { describe, expect, it } from 'vitest';
import { getSaleEvents, upcomingSaleEvents } from './saleCalendar.ts';

describe('sale calendar', () => {
  const e2026 = getSaleEvents(2026);
  it('has expected 2026 events', () => {
    expect(e2026.filter((e) => e.kind === 'double-day')).toHaveLength(12);
    expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-12-12', kind: 'double-day', name: 'Sale 12.12' }));
    expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-11-27', kind: 'black-friday', name: 'Black Friday' }));
    expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-02-17', kind: 'tet', name: 'Tết Nguyên Đán' }));
    expect(e2026.filter((e) => e.kind === 'payday')).toHaveLength(24);
    expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-12-15', name: 'Ngày lương 15/12' }));
  });
  it('payday is the 15th and 25th', () => {
    expect(e2026).toContainEqual(expect.objectContaining({ date: '2026-12-25', kind: 'payday', name: 'Ngày lương 25/12' }));
    expect(e2026.find((e) => e.date === '2026-12-31' && e.kind === 'payday')).toBeUndefined();
  });
  it('is sorted by date', () => {
    const d = e2026.map((e) => e.date);
    expect(d).toEqual([...d].sort());
  });
  it('upcoming spans year boundary and includes fromDate', () => {
    expect(upcomingSaleEvents('2026-12-30', 5).map((e) => e.date)).toContain('2027-01-01');
    expect(upcomingSaleEvents('2026-12-12', 1).map((e) => e.date)).toContain('2026-12-12');
  });
});
