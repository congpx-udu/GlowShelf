import { useRef, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MonthGrid, eventTitle, groupByDate, kindOf } from './SaleCalendar';
import { sameMonth, visibleRange } from '../lib/calendarDates';
import type { CalendarEventDTO } from '../lib/types';

const EVENTS: CalendarEventDTO[] = [
  { date: '2026-12-03', name: 'Sinh nhật shop', kind: 'custom', custom: true, id: 'c1' },
  { date: '2026-12-03', name: 'Kem chống nắng', kind: 'expiry', productId: 'p1' },
  { date: '2026-12-12', name: 'Sale 12.12', kind: 'double-day' },
];

function Harness({ onDay = vi.fn(), onOpen = vi.fn() }: { onDay?: (d: string) => void; onOpen?: (e: CalendarEventDTO) => void }) {
  const [anchor, setAnchor] = useState('2026-12-03');
  const [focus, setFocus] = useState('2026-12-03');
  const wantFocus = useRef(false);
  const { from, to } = visibleRange('month', anchor);
  return (
    <MonthGrid
      from={from}
      to={to}
      anchor={anchor}
      today="2026-12-03"
      byDate={groupByDate(EVENTS)}
      focusDate={focus}
      wantFocus={wantFocus}
      onNavigate={(d) => {
        setFocus(d);
        if (!sameMonth(d, anchor)) setAnchor(d);
      }}
      onDay={onDay}
      onOpen={onOpen}
      onMore={vi.fn()}
    />
  );
}

describe('SaleCalendar', () => {
  it('maps kinds and titles (expiry is prefixed)', () => {
    expect(EVENTS.map(kindOf)).toEqual(['custom', 'expiry', 'double-day']);
    expect(eventTitle(EVENTS[1]!)).toBe('Hết hạn: Kem chống nắng');
  });

  it('month grid: Monday-first, Vietnamese day labels, events as pills, roving focus with arrow keys', async () => {
    const user = userEvent.setup();
    const onDay = vi.fn();
    const onOpen = vi.fn();
    render(<Harness onDay={onDay} onOpen={onOpen} />);

    const headers = screen.getAllByRole('columnheader').map((h) => h.textContent);
    expect(headers).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);

    const today = screen.getByRole('button', { name: 'Hôm nay, Thứ Năm, 3 tháng 12, 2 sự kiện' });
    expect(today).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('button', { name: 'Thứ Bảy, 12 tháng 12, 1 sự kiện' })).toHaveAttribute('tabindex', '-1');

    // Chỉ MỘT điểm Tab trong lưới: pill không nằm trong thứ tự Tab.
    const grid = screen.getByRole('grid');
    expect(grid.querySelectorAll('[tabindex="0"]')).toHaveLength(1);
    expect(screen.getByRole('button', { name: /Hết hạn: Kem chống nắng/ })).toHaveAttribute('tabindex', '-1');
    await user.click(screen.getByRole('button', { name: /Hết hạn: Kem chống nắng/ }));
    expect(onOpen).toHaveBeenCalledWith(EVENTS[1]);
    expect(onDay).not.toHaveBeenCalled();

    today.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('button', { name: /^Thứ Sáu, 4 tháng 12/ })).toHaveFocus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('button', { name: /^Thứ Sáu, 11 tháng 12/ })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onDay).toHaveBeenCalledWith('2026-12-11');

    // PageDown sang tháng sau: lưới đổi tháng và focus vẫn theo ngày
    await user.keyboard('{PageDown}');
    expect(screen.getByRole('button', { name: /^Thứ Hai, 11 tháng 1/ })).toHaveFocus();
  });
});
