import { useMemo, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarClock, ChevronLeft, ChevronRight, CircleAlert, Plus, Trash2 } from 'lucide-react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { Modal } from '../components/Modal';
import {
  DayList,
  EventRow,
  KIND_META,
  Legend,
  MonthGrid,
  WeekColumns,
  eventKey,
  eventTitle,
  groupByDate,
  kindOf,
} from '../components/SaleCalendar';
import { eachDay, longDateVi, periodTitle, sameMonth, shiftAnchor, visibleRange, type CalendarView } from '../lib/calendarDates';
import { useAddCalendarEvent, useCalendar, useCalendarRange, useDeleteCalendarEvent } from '../lib/queries';
import { countdown, daysUntil, formatDateVi, todayVn } from '../lib/sale';
import type { CalendarEventDTO } from '../lib/types';
import { DESKTOP_QUERY, useMediaQuery } from '../lib/useMediaQuery';

const VIEWS: { id: CalendarView; label: string }[] = [
  { id: 'month', label: 'Tháng' },
  { id: 'week', label: 'Tuần' },
  { id: 'day', label: 'Ngày' },
];

const segBtn =
  'inline-flex min-h-touch min-w-touch items-center whitespace-nowrap justify-center gap-xs flex-1 px-xs text-sm font-semibold transition-colors duration-200 first:rounded-l-full first:pl-sm last:rounded-r-full last:pr-sm sm:flex-none sm:px-md sm:first:pl-md sm:last:pr-md';

/** Thẻ đếm ngược tới đợt sale gần nhất (theo giờ VN), gọn phía trên lịch. */
function NextSaleCard({ today }: { today: string }) {
  const upcoming = useCalendar(90);
  const next = upcoming.data?.[0];
  if (upcoming.isPending) return <div aria-hidden="true" className="h-[76px] animate-pulse rounded-2xl bg-muted" />;
  if (!next) return null;
  const k = kindOf(next);
  const { icon: Icon, tint } = KIND_META[k];
  return (
    <section aria-label="Sự kiện sale sắp tới" className="flex items-center gap-md rounded-2xl border border-border bg-primary-soft/60 px-md py-sm sm:px-lg">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-background/60">
        <Icon aria-hidden="true" className={`size-5 ${tint}`} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="m-0 flex items-center gap-xs text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
          <CalendarClock aria-hidden="true" className="size-3.5" />
          Sắp tới
        </p>
        <p className="m-0 truncate font-heading text-2xl font-semibold leading-tight text-foreground">{next.name}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="m-0 text-base font-bold text-gold">{countdown(daysUntil(next.date, today))}</p>
        <p className="m-0 text-xs text-muted-foreground">{formatDateVi(next.date)}</p>
      </div>
    </section>
  );
}

function Toolbar({
  view,
  anchor,
  onView,
  onToday,
  onShift,
}: {
  view: CalendarView;
  anchor: string;
  onView: (v: CalendarView) => void;
  onToday: () => void;
  onShift: (dir: -1 | 1) => void;
}) {
  return (
    <div className="flex flex-col gap-sm xl:grid xl:grid-cols-[1fr_auto_1fr] xl:items-center xl:gap-md">
      <h2 aria-live="polite" className="order-first m-0 text-center text-3xl text-foreground xl:order-none xl:col-start-2 xl:row-start-1">
        {periodTitle(view, anchor)}
      </h2>
      <div className="grid grid-cols-2 gap-xs sm:flex sm:items-center sm:justify-between xl:contents">
        <div role="group" aria-label="Điều hướng thời gian" className="flex rounded-full border border-border-strong xl:col-start-1 xl:row-start-1 xl:justify-self-start">
          <button type="button" onClick={onToday} className={`${segBtn} flex-none text-foreground hover:bg-muted`}>
            Hôm nay
          </button>
          <button type="button" onClick={() => onShift(-1)} aria-label="Quay lại" className={`${segBtn} border-l border-border-strong text-foreground hover:bg-muted`}>
            <ChevronLeft aria-hidden="true" className="size-4" />
            <span className="hidden sm:inline">Quay lại</span>
          </button>
          <button type="button" onClick={() => onShift(1)} aria-label="Tiếp" className={`${segBtn} border-l border-border-strong text-foreground hover:bg-muted`}>
            <span className="hidden sm:inline">Tiếp</span>
            <ChevronRight aria-hidden="true" className="size-4" />
          </button>
        </div>
        <div role="group" aria-label="Chế độ xem" className="flex rounded-full border border-border-strong xl:col-start-3 xl:row-start-1 xl:justify-self-end">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => onView(v.id)}
              className={`${segBtn} ${view === v.id ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`}
            >
              {v.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Thêm sự kiện riêng cho một ngày (tên 1-60 ký tự, ngày từ hôm nay trở đi). */
function AddEventDialog({ date, today, existing, onClose, onOpen }: { date: string | null; today: string; existing: CalendarEventDTO[]; onClose: () => void; onOpen: (e: CalendarEventDTO) => void }) {
  const add = useAddCalendarEvent();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const past = date != null && date < today;

  const close = () => {
    setName('');
    setError(null);
    add.reset();
    onClose();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!date) return;
    const n = name.trim();
    if (!n) return setError('Nhập tên sự kiện');
    if (n.length > 60) return setError('Tên tối đa 60 ký tự');
    setError(null);
    add.mutate({ date, name: n }, { onSuccess: close });
  };

  return (
    <Modal open={date != null} title={past ? 'Sự kiện trong ngày' : 'Thêm sự kiện'} subtitle={date ? longDateVi(date, true) : undefined} onClose={close}>
      {existing.length > 0 && (
        <div className="mb-md flex flex-col gap-xs">
          <p className="m-0 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">Trong ngày này</p>
          {existing.map((e) => (
            <EventRow
              key={eventKey(e)}
              event={e}
              today={today}
              onOpen={(ev) => {
                close();
                onOpen(ev);
              }}
            />
          ))}
        </div>
      )}
      {past ? (
        <p className="m-0 text-muted-foreground">
          {existing.length === 0 ? 'Không có sự kiện. ' : ''}Ngày đã qua: chỉ thêm được sự kiện từ hôm nay trở đi.
        </p>
      ) : (
        <form noValidate onSubmit={submit} className="flex flex-col gap-md">
          <Field
            label="Tên sự kiện"
            name="event-name"
            autoComplete="off"
            maxLength={80}
            value={name}
            onChange={(e) => setName(e.target.value)}
            error={error ?? undefined}
            hint="Ví dụ: Sinh nhật shop yêu thích, ngày nhận thưởng…"
            data-autofocus=""
          />
          {add.isError && (
            <p role="alert" className="m-0 flex items-center gap-xs text-sm text-destructive-strong">
              <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
              Không thêm được sự kiện. Vui lòng thử lại.
            </p>
          )}
          <div className="flex justify-end gap-sm">
            <Button variant="ghost" onClick={close}>
              Huỷ
            </Button>
            <Button type="submit" loading={add.isPending}>
              <Plus aria-hidden="true" className="size-5" />
              Thêm sự kiện
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}

function EventDialog({ event, today, onClose, onDelete }: { event: CalendarEventDTO | null; today: string; onClose: () => void; onDelete: (e: CalendarEventDTO) => void }) {
  if (!event) return null;
  const k = kindOf(event);
  const { icon: Icon, label, tint, soft } = KIND_META[k];
  const d = daysUntil(event.date, today);
  return (
    <Modal open title={eventTitle(event)} subtitle={longDateVi(event.date, true)} onClose={onClose}>
      <div className="flex flex-col gap-md">
        <p className="m-0 flex items-center gap-sm">
          <span className={`grid size-9 place-items-center rounded-full ${soft}`}>
            <Icon aria-hidden="true" className={`size-4 ${tint}`} />
          </span>
          <span className="text-foreground">{label}</span>
        </p>
        <p className="m-0 rounded-xl bg-surface-sunken px-md py-sm text-foreground">
          {d >= 0 ? (
            <>
              <span className="font-bold text-gold">{countdown(d)}</span>
              <span className="text-muted-foreground"> · {formatDateVi(event.date)}</span>
            </>
          ) : (
            <span className="text-muted-foreground">Đã qua {-d} ngày · {formatDateVi(event.date)}</span>
          )}
        </p>
        {k === 'custom' && event.id && (
          <div className="flex justify-end">
            <Button variant="secondary" className="hover:border-destructive hover:text-destructive-strong" onClick={() => onDelete(event)}>
              <Trash2 aria-hidden="true" className="size-5" />
              Xoá sự kiện
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default function Calendar() {
  const today = todayVn();
  const navigate = useNavigate();
  const wide = useMediaQuery(DESKTOP_QUERY);
  const [view, setView] = useState<CalendarView>('month');
  const [anchor, setAnchor] = useState(today);
  // Ngày đang focus/chọn (bàn phím, và ngày xem danh sách trên mobile).
  const [focusDate, setFocusDate] = useState(today);
  const wantFocus = useRef(false);
  const [addDate, setAddDate] = useState<string | null>(null);
  const [detail, setDetail] = useState<CalendarEventDTO | null>(null);
  const [toDelete, setToDelete] = useState<CalendarEventDTO | null>(null);
  const remove = useDeleteCalendarEvent();

  const { from, to } = visibleRange(view, anchor);
  const events = useCalendarRange(from, to);
  const byDate = useMemo(() => groupByDate(events.data), [events.data]);

  const openEvent = (e: CalendarEventDTO) => {
    if (kindOf(e) === 'expiry' && e.productId) navigate(`/sp/${e.productId}`);
    else setDetail(e);
  };
  const goTo = (date: string) => {
    setFocusDate(date);
    setAnchor(date);
  };
  /** Điều hướng phím: đổi tháng/tuần chỉ khi ngày mới ra khỏi khoảng đang xem. */
  const navigateTo = (date: string) => {
    setFocusDate(date);
    if (view === 'month' ? !sameMonth(date, anchor) : date < from || date > to) setAnchor(date);
  };
  const onDay = (date: string) => {
    setFocusDate(date);
    if (!wide && view === 'month') return; // mobile: chọn ngày, danh sách hiện bên dưới
    setAddDate(date);
  };
  const shift = (dir: -1 | 1) => {
    const next = shiftAnchor(view, anchor, dir);
    setAnchor(next);
    setFocusDate(view === 'month' ? (sameMonth(today, next) ? today : `${next.slice(0, 7)}-01`) : next);
  };
  const changeView = (v: CalendarView) => {
    setView(v);
    setAnchor(focusDate);
  };

  const selectedEvents = byDate.get(focusDate) ?? [];

  return (
    <div className="flex flex-col gap-lg">
      <div>
        <h1 className="m-0 text-4xl text-foreground md:text-5xl">Lịch sale</h1>
        <p className="m-0 mt-xs text-sm text-muted-foreground">Ngày sale lớn, sự kiện của bạn và hạn dùng sản phẩm.</p>
      </div>

      <NextSaleCard today={today} />

      <section aria-label="Lịch" className="flex flex-col gap-md">
        <Toolbar view={view} anchor={anchor} onView={changeView} onToday={() => goTo(today)} onShift={shift} />

        {events.isError && !events.data ? (
          <div role="alert" className="flex flex-col items-start gap-md rounded-xl border border-destructive/40 bg-destructive-soft p-lg">
            <p className="m-0 flex items-center gap-sm text-destructive-strong">
              <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
              Không tải được lịch sale.
            </p>
            <Button variant="secondary" onClick={() => void events.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : events.isPending ? (
          <div aria-busy="true" role="status" aria-label="Đang tải lịch" className="h-[28rem] animate-pulse rounded-2xl bg-muted" />
        ) : (
          <div aria-busy={events.isPlaceholderData || undefined} className={`transition-opacity duration-200 ${events.isPlaceholderData ? 'opacity-70' : ''}`}>
            {view === 'month' && (
              <>
                <MonthGrid
                  from={from}
                  to={to}
                  anchor={anchor}
                  today={today}
                  byDate={byDate}
                  focusDate={focusDate}
                  wantFocus={wantFocus}
                  onNavigate={navigateTo}
                  onDay={onDay}
                  onOpen={openEvent}
                  onMore={(d) => {
                    setView('day');
                    goTo(d);
                  }}
                  compact={!wide}
                  selected={focusDate}
                />
                {!wide && (
                  <div className="mt-md flex flex-col gap-sm" aria-live="polite">
                    <div className="flex items-center justify-between gap-sm">
                      <h3 className="m-0 font-sans text-base font-semibold text-foreground">{longDateVi(focusDate)}</h3>
                      {focusDate >= today && (
                        <Button variant="secondary" size="sm" onClick={() => setAddDate(focusDate)}>
                          <Plus aria-hidden="true" className="size-4" />
                          Thêm sự kiện
                        </Button>
                      )}
                    </div>
                    {selectedEvents.length === 0 ? (
                      <p className="m-0 rounded-xl border border-dashed border-border-strong p-md text-center text-sm text-muted-foreground">Không có sự kiện trong ngày này.</p>
                    ) : (
                      <ul className="m-0 flex list-none flex-col gap-xs p-0">
                        {selectedEvents.map((e) => (
                          <li key={eventKey(e)}>
                            <EventRow event={e} today={today} onOpen={openEvent} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </>
            )}
            {view === 'week' &&
              (wide ? (
                <WeekColumns
                  from={from}
                  today={today}
                  byDate={byDate}
                  focusDate={focusDate}
                  wantFocus={wantFocus}
                  onNavigate={navigateTo}
                  onDay={onDay}
                  onOpen={openEvent}
                />
              ) : (
                <DayList days={eachDay(from, to)} today={today} byDate={byDate} onAdd={setAddDate} onOpen={openEvent} />
              ))}
            {view === 'day' && <DayList days={[anchor]} today={today} byDate={byDate} onAdd={setAddDate} onOpen={openEvent} />}
          </div>
        )}

        <Legend />
      </section>

      <AddEventDialog date={addDate} today={today} existing={addDate ? (byDate.get(addDate) ?? []) : []} onClose={() => setAddDate(null)} onOpen={openEvent} />
      <EventDialog
        event={detail}
        today={today}
        onClose={() => setDetail(null)}
        onDelete={(e) => {
          setDetail(null);
          setToDelete(e);
        }}
      />
      <ConfirmDialog
        open={toDelete !== null}
        title="Xoá sự kiện này?"
        description={toDelete ? `“${toDelete.name}” sẽ bị xoá khỏi lịch của bạn.` : undefined}
        confirmLabel="Xoá sự kiện"
        loading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete?.id && remove.mutate(toDelete.id, { onSettled: () => setToDelete(null) })}
      />
    </div>
  );
}
