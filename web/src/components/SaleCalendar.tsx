import { useEffect, useRef, type KeyboardEvent } from 'react';
import { CalendarHeart, Gift, Hourglass, Plus, Sparkles, Star, Wallet, type LucideIcon } from 'lucide-react';
import {
  WEEKDAY_LONG,
  WEEKDAY_SHORT,
  addDays,
  addMonths,
  dayCellLabel,
  eachDay,
  longDateVi,
  sameMonth,
  startOfMonth,
  startOfWeek,
} from '../lib/calendarDates';
import { countdown, daysUntil } from '../lib/sale';
import type { CalendarEventDTO } from '../lib/types';

/* ---------- Loại sự kiện: màu (token --color-event-*), icon, nhãn ---------- */

export type KindKey = 'double-day' | 'payday' | 'black-friday' | 'tet' | 'custom' | 'expiry';

type KindMeta = { label: string; icon: LucideIcon; pill: string; dot: string; tint: string; soft: string };

// Class viết đầy đủ để Tailwind quét được.
export const KIND_META: Record<KindKey, KindMeta> = {
  'double-day': { label: 'Sale ngày đôi', icon: Sparkles, pill: 'border-event-sale bg-event-sale/15', dot: 'bg-event-sale', tint: 'text-event-sale', soft: 'bg-event-sale/15' },
  payday: { label: 'Ngày lương', icon: Wallet, pill: 'border-event-payday bg-event-payday/15', dot: 'bg-event-payday', tint: 'text-event-payday', soft: 'bg-event-payday/15' },
  'black-friday': { label: 'Black Friday', icon: Gift, pill: 'border-event-mega bg-event-mega/15', dot: 'bg-event-mega', tint: 'text-event-mega', soft: 'bg-event-mega/15' },
  tet: { label: 'Tết', icon: CalendarHeart, pill: 'border-event-tet bg-event-tet/15', dot: 'bg-event-tet', tint: 'text-event-tet', soft: 'bg-event-tet/15' },
  custom: { label: 'Sự kiện của bạn', icon: Star, pill: 'border-event-custom bg-event-custom/15', dot: 'bg-event-custom', tint: 'text-event-custom', soft: 'bg-event-custom/15' },
  expiry: { label: 'Hết hạn', icon: Hourglass, pill: 'border-event-expiry bg-event-expiry/15', dot: 'bg-event-expiry', tint: 'text-event-expiry', soft: 'bg-event-expiry/15' },
};

export const KIND_ORDER: KindKey[] = ['double-day', 'payday', 'black-friday', 'tet', 'custom', 'expiry'];

export function kindOf(e: CalendarEventDTO): KindKey {
  if (e.kind === 'expiry') return 'expiry';
  if (e.custom || e.kind === 'custom') return 'custom';
  return e.kind && e.kind in KIND_META ? (e.kind as KindKey) : 'custom';
}

export function eventTitle(e: CalendarEventDTO): string {
  return kindOf(e) === 'expiry' ? `Hết hạn: ${e.name}` : e.name;
}

export const eventKey = (e: CalendarEventDTO) => e.id ?? e.productId ?? `${e.date}-${e.kind}-${e.name}`;

/** Gom sự kiện theo ngày. */
export function groupByDate(events: CalendarEventDTO[] | undefined): Map<string, CalendarEventDTO[]> {
  const m = new Map<string, CalendarEventDTO[]>();
  for (const e of events ?? []) m.set(e.date, [...(m.get(e.date) ?? []), e]);
  return m;
}

export function Legend() {
  return (
    <ul aria-label="Chú thích loại sự kiện" className="m-0 flex list-none flex-wrap gap-x-md gap-y-xs p-0 text-xs text-muted-foreground">
      {KIND_ORDER.map((k) => {
        const { label, icon: Icon, tint } = KIND_META[k];
        return (
          <li key={k} className="inline-flex items-center gap-xs">
            <Icon aria-hidden="true" className={`size-3.5 ${tint}`} />
            {label}
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- Pill (lưới tháng/tuần) và dòng sự kiện (danh sách, >= 44px) ---------- */

/**
 * Pill trong lưới tháng/tuần: tabIndex -1 để lưới chỉ có MỘT điểm Tab (roving tabindex trên ô ngày).
 * Người dùng bàn phím mở sự kiện qua Enter trên ô ngày (hộp thoại liệt kê sự kiện của ngày) hoặc chế độ Ngày.
 */
export function EventPill({ event, onOpen }: { event: CalendarEventDTO; onOpen: (e: CalendarEventDTO) => void }) {
  const k = kindOf(event);
  const { icon: Icon, pill, tint, label } = KIND_META[k];
  return (
    <button
      type="button"
      onClick={(ev) => {
        ev.stopPropagation();
        onOpen(event);
      }}
      tabIndex={-1}
      title={eventTitle(event)}
      aria-label={`${eventTitle(event)} (${label})`}
      className={`pointer-events-auto relative z-10 flex min-h-6 w-full min-w-0 items-center gap-xs rounded-md border-l-[3px] px-xs py-[3px] text-left text-xs font-medium text-foreground transition-[filter] duration-200 hover:brightness-125 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${pill}`}
    >
      <Icon aria-hidden="true" className={`size-3.5 shrink-0 ${tint}`} />
      <span className="truncate">{eventTitle(event)}</span>
    </button>
  );
}

export function EventRow({ event, today, onOpen }: { event: CalendarEventDTO; today: string; onOpen: (e: CalendarEventDTO) => void }) {
  const k = kindOf(event);
  const { icon: Icon, label, tint, soft } = KIND_META[k];
  const d = daysUntil(event.date, today);
  return (
    <button
      type="button"
      onClick={() => onOpen(event)}
      className="flex min-h-touch w-full items-center gap-md rounded-xl border border-border bg-card px-md py-sm text-left transition-colors duration-200 hover:border-border-strong hover:bg-muted"
    >
      <span className={`grid size-9 shrink-0 place-items-center rounded-full ${soft}`}>
        <Icon aria-hidden="true" className={`size-4 ${tint}`} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-semibold text-foreground">{eventTitle(event)}</span>
        <span className="text-xs text-muted-foreground">{label}</span>
      </span>
      {k !== 'expiry' && d >= 0 && <span className="shrink-0 text-xs font-semibold text-gold">{countdown(d)}</span>}
    </button>
  );
}

/* ---------- Điều hướng bàn phím (roving tabindex) ---------- */

/** Ngày mới theo phím: mũi tên ±1/±7, Home/End đầu/cuối tuần, PageUp/PageDown ±1 tháng. null nếu không phải phím điều hướng. */
export function keyToDate(key: string, date: string): string | null {
  switch (key) {
    case 'ArrowLeft':
      return addDays(date, -1);
    case 'ArrowRight':
      return addDays(date, 1);
    case 'ArrowUp':
      return addDays(date, -7);
    case 'ArrowDown':
      return addDays(date, 7);
    case 'Home':
      return startOfWeek(date);
    case 'End':
      return addDays(startOfWeek(date), 6);
    case 'PageUp':
      return addMonths(date, -1);
    case 'PageDown':
      return addMonths(date, 1);
    default:
      return null;
  }
}

/** Focus lại ô ngày sau khi điều hướng bằng phím (kể cả khi lưới vừa đổi tháng). */
function useFocusDate(focusDate: string, wantFocus: { current: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!wantFocus.current) return;
    const el = ref.current?.querySelector<HTMLElement>(`[data-date="${focusDate}"]`);
    if (el) {
      el.focus();
      wantFocus.current = false;
    }
  });
  return ref;
}

type GridProps = {
  from: string;
  to: string;
  anchor: string;
  today: string;
  byDate: Map<string, CalendarEventDTO[]>;
  focusDate: string;
  wantFocus: { current: boolean };
  onNavigate: (date: string) => void;
  onDay: (date: string) => void;
  onOpen: (e: CalendarEventDTO) => void;
  onMore: (date: string) => void;
  /** Mobile: ô nhỏ có chấm màu, chọn ngày để xem danh sách bên dưới. */
  compact?: boolean;
  selected?: string;
};

const MAX_PILLS = 3;

export function MonthGrid({ from, to, anchor, today, byDate, focusDate, wantFocus, onNavigate, onDay, onOpen, onMore, compact, selected }: GridProps) {
  const ref = useFocusDate(focusDate, wantFocus);
  const days = eachDay(from, to);
  const weeks: string[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  // Ô được Tab tới: ngày đang focus nếu nằm trong lưới, ngược lại ngày 1 của tháng.
  const tabDate = focusDate >= from && focusDate <= to ? focusDate : startOfMonth(anchor);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, date: string) => {
    const next = keyToDate(e.key, date);
    if (!next) return;
    e.preventDefault();
    wantFocus.current = true;
    onNavigate(next);
  };

  return (
    <div ref={ref} role="grid" aria-label="Lịch tháng" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div role="row" className="grid grid-cols-7 border-b border-border bg-surface-sunken">
        {WEEKDAY_SHORT.map((w, i) => (
          <div key={w} role="columnheader" aria-label={WEEKDAY_LONG[i]} className="py-sm text-center text-xs font-semibold tracking-wide text-muted-foreground">
            {w}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} role="row" className="grid grid-cols-7 border-b border-border last:border-b-0">
          {week.map((date) => {
            const events = byDate.get(date) ?? [];
            const inMonth = sameMonth(date, anchor);
            const isToday = date === today;
            const isSelected = compact && date === selected;
            const visible = events.length > MAX_PILLS ? events.slice(0, MAX_PILLS - 1) : events;
            const more = events.length - visible.length;
            return (
              <div
                key={date}
                role="gridcell"
                aria-selected={compact ? isSelected : undefined}
                className={`relative border-r border-border last:border-r-0 ${inMonth ? '' : 'bg-surface-sunken'} ${
                  isToday && !compact ? 'bg-primary-soft/45' : ''
                } ${compact ? 'h-14' : 'min-h-28 lg:min-h-32'}`}
              >
                <button
                  type="button"
                  data-date={date}
                  tabIndex={date === tabDate ? 0 : -1}
                  aria-label={dayCellLabel(date, events.length, today)}
                  aria-current={isToday ? 'date' : undefined}
                  onClick={() => onDay(date)}
                  onKeyDown={(e) => onKey(e, date)}
                  className={`absolute inset-0 z-0 cursor-pointer transition-colors duration-200 hover:bg-muted/50 focus-visible:-outline-offset-2 ${
                    isSelected ? 'bg-primary-soft' : ''
                  }`}
                />
                <div className={`pointer-events-none relative flex h-full flex-col ${compact ? 'items-center justify-center gap-[3px]' : 'gap-xs p-xs'}`}>
                  <span
                    aria-hidden="true"
                    className={`grid size-7 place-items-center rounded-full text-sm ${compact ? '' : 'self-end'} ${
                      isToday ? 'bg-primary font-bold text-on-primary' : inMonth ? 'font-medium text-foreground' : 'text-muted-foreground'
                    }`}
                  >
                    {Number(date.slice(8))}
                  </span>
                  {compact ? (
                    <span aria-hidden="true" className="flex h-1.5 gap-[3px]">
                      {events.slice(0, 3).map((e) => (
                        <span key={eventKey(e)} className={`size-1.5 rounded-full ${KIND_META[kindOf(e)].dot}`} />
                      ))}
                    </span>
                  ) : (
                    <div className="flex min-w-0 flex-col gap-[3px]">
                      {visible.map((e) => (
                        <EventPill key={eventKey(e)} event={e} onOpen={onOpen} />
                      ))}
                      {more > 0 && (
                        <button
                          type="button"
                          tabIndex={-1}
                          onClick={() => onMore(date)}
                          className="pointer-events-auto relative z-10 min-h-6 rounded-md px-xs text-left text-xs font-semibold text-primary-strong hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          +{more} nữa
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Tuần (tablet/desktop): 7 cột, mỗi cột danh sách sự kiện cả ngày. */
export function WeekColumns({ from, today, byDate, focusDate, wantFocus, onNavigate, onDay, onOpen }: Omit<GridProps, 'to' | 'anchor' | 'onMore'>) {
  const ref = useFocusDate(focusDate, wantFocus);
  const days = eachDay(from, addDays(from, 6));
  const tabDate = days.includes(focusDate) ? focusDate : days[0];
  return (
    <div ref={ref} role="grid" aria-label="Lịch tuần" className="overflow-hidden rounded-2xl border border-border bg-card">
      <div role="row" className="grid grid-cols-7">
        {days.map((date, i) => {
          const events = byDate.get(date) ?? [];
          const isToday = date === today;
          return (
            <div key={date} role="gridcell" className={`relative flex min-h-80 flex-col border-r border-border last:border-r-0 ${isToday ? 'bg-primary-soft/45' : ''}`}>
              <button
                type="button"
                data-date={date}
                tabIndex={date === tabDate ? 0 : -1}
                aria-label={dayCellLabel(date, events.length, today)}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => onDay(date)}
                onKeyDown={(e) => {
                  const next = keyToDate(e.key, date);
                  if (!next) return;
                  e.preventDefault();
                  wantFocus.current = true;
                  onNavigate(next);
                }}
                className="absolute inset-0 z-0 cursor-pointer transition-colors duration-200 hover:bg-muted/50 focus-visible:-outline-offset-2"
              />
              <div aria-hidden="true" className="pointer-events-none relative flex flex-col items-center gap-xs border-b border-border bg-surface-sunken/70 py-sm">
                <span className="text-xs font-semibold text-muted-foreground">{WEEKDAY_SHORT[i]}</span>
                <span className={`grid size-8 place-items-center rounded-full text-base ${isToday ? 'bg-primary font-bold text-on-primary' : 'font-semibold text-foreground'}`}>
                  {Number(date.slice(8))}
                </span>
              </div>
              <div className="pointer-events-none relative flex flex-col gap-xs p-xs">
                {events.map((e) => (
                  <EventPill key={eventKey(e)} event={e} onOpen={onOpen} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Danh sách ngày (tuần trên mobile, ngày): mỗi ngày một khối, sự kiện dạng dòng >= 44px, nút thêm sự kiện. */
export function DayList({
  days,
  today,
  byDate,
  onAdd,
  onOpen,
}: {
  days: string[];
  today: string;
  byDate: Map<string, CalendarEventDTO[]>;
  onAdd: (date: string) => void;
  onOpen: (e: CalendarEventDTO) => void;
}) {
  return (
    <ol className="m-0 flex list-none flex-col gap-md p-0">
      {days.map((date) => {
        const events = byDate.get(date) ?? [];
        const isToday = date === today;
        return (
          <li key={date} aria-current={isToday ? 'date' : undefined} className={`rounded-2xl border p-md ${isToday ? 'border-primary/60 bg-primary-soft/40' : 'border-border bg-card/60'}`}>
            <div className="mb-sm flex min-h-touch items-center justify-between gap-sm">
              <h3 className="m-0 flex items-center gap-sm font-sans text-sm font-semibold text-foreground">
                {isToday && <span className="rounded-full bg-primary px-sm py-[2px] text-xs font-bold text-on-primary">Hôm nay</span>}
                {longDateVi(date)}
              </h3>
              {date >= today && (
                <button
                  type="button"
                  onClick={() => onAdd(date)}
                  aria-label={`Thêm sự kiện ngày ${longDateVi(date)}`}
                  className="flex size-touch shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
                >
                  <Plus aria-hidden="true" className="size-5" />
                </button>
              )}
            </div>
            {events.length === 0 ? (
              <p className="m-0 text-sm text-muted-foreground">Không có sự kiện.</p>
            ) : (
              <ul className="m-0 flex list-none flex-col gap-xs p-0">
                {events.map((e) => (
                  <li key={eventKey(e)}>
                    <EventRow event={e} today={today} onOpen={onOpen} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}

