import { useState, type FormEvent } from 'react';
import { CalendarClock, CalendarPlus, Trash2 } from 'lucide-react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { SALE_KIND_LABELS } from '../lib/labels';
import { useAddCalendarEvent, useCalendar, useDeleteCalendarEvent } from '../lib/queries';
import { countdown, daysUntil, formatDateVi, todayVn } from '../lib/sale';
import type { CalendarEventDTO } from '../lib/types';

function AddEventForm() {
  const add = useAddCalendarEvent();
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [errors, setErrors] = useState<{ date?: string; name?: string }>({});

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (!date) next.date = 'Chọn ngày';
    else if (date < todayVn()) next.date = 'Chọn ngày từ hôm nay trở đi';
    if (!name.trim()) next.name = 'Nhập tên sự kiện';
    else if (name.trim().length > 60) next.name = 'Tên tối đa 60 ký tự';
    setErrors(next);
    if (next.date || next.name) return;
    add.mutate(
      { date, name: name.trim() },
      {
        onSuccess: () => {
          setDate('');
          setName('');
        },
      },
    );
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-md rounded-lg border border-border bg-card p-md" aria-labelledby="add-event-title">
      <h2 id="add-event-title" className="m-0 text-xl font-semibold text-card-foreground">
        Thêm sự kiện riêng
      </h2>
      <div className="grid gap-md sm:grid-cols-2">
        <Field label="Ngày" type="date" min={todayVn()} value={date} onChange={(e) => setDate(e.target.value)} error={errors.date} name="event-date" />
        <Field label="Tên sự kiện" value={name} onChange={(e) => setName(e.target.value)} error={errors.name} name="event-name" autoComplete="off" />
      </div>
      {add.isError && (
        <p role="alert" className="m-0 text-sm text-destructive-strong">
          Không thêm được sự kiện. Vui lòng thử lại.
        </p>
      )}
      <Button type="submit" loading={add.isPending} className="self-start">
        <CalendarPlus aria-hidden="true" className="size-5" />
        Thêm sự kiện
      </Button>
    </form>
  );
}

export default function Calendar() {
  const events = useCalendar(90);
  const remove = useDeleteCalendarEvent();
  const [toDelete, setToDelete] = useState<CalendarEventDTO | null>(null);
  const today = todayVn();
  const next = events.data?.[0];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-lg">
      <h1 className="m-0 text-3xl font-semibold text-foreground">Lịch sale</h1>

      {events.isPending ? (
        <div aria-busy="true" role="status" aria-label="Đang tải lịch sale" className="flex flex-col gap-md">
          <div className="h-28 animate-pulse rounded-lg bg-muted" />
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
      ) : events.isError ? (
        <div role="alert" className="flex flex-col items-start gap-sm rounded-lg bg-muted p-lg">
          <p className="m-0 text-destructive-strong">Không tải được lịch sale.</p>
          <Button variant="secondary" onClick={() => void events.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : (
        <>
          {next ? (
            <section aria-label="Sự kiện sắp tới" className="rounded-lg bg-primary p-lg text-on-primary">
              <p className="m-0 flex items-center gap-sm text-sm font-semibold">
                <CalendarClock aria-hidden="true" className="size-5" />
                Sắp tới
              </p>
              <p className="mb-0 mt-sm font-heading text-2xl font-semibold">{next.name}</p>
              <p className="m-0 mt-xs text-lg">
                {countdown(daysUntil(next.date, today))} · {formatDateVi(next.date)}
              </p>
            </section>
          ) : (
            <p className="m-0 rounded-lg bg-muted p-lg text-muted-foreground">Chưa có đợt sale nào trong 90 ngày tới.</p>
          )}

          {events.data.length > 0 && (
            <ol className="m-0 flex list-none flex-col gap-sm border-l-2 border-border p-0 pl-md">
              {events.data.map((e) => (
                <li
                  key={e.id ?? `${e.date}-${e.name}`}
                  className="flex items-center justify-between gap-md rounded-lg border border-border bg-card p-md"
                >
                  <div className="min-w-0">
                    <p className="m-0 font-semibold text-card-foreground">{e.name}</p>
                    <p className="m-0 text-sm text-muted-foreground">
                      {formatDateVi(e.date)} · {SALE_KIND_LABELS[e.kind ?? (e.custom ? 'custom' : '')] ?? 'Sự kiện'}
                    </p>
                    {/* Mobile: đếm ngược xuống dòng dưới để tên sự kiện không bị ép hẹp cạnh nút xoá. */}
                    <p className="m-0 mt-xs text-sm font-semibold text-primary-strong sm:hidden">{countdown(daysUntil(e.date, today))}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-sm">
                    <span className="hidden text-sm font-semibold text-primary-strong sm:inline">{countdown(daysUntil(e.date, today))}</span>
                    {e.custom && e.id && (
                      <button
                        type="button"
                        aria-label={`Xoá sự kiện ${e.name}`}
                        onClick={() => setToDelete(e)}
                        className="flex size-touch items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                      >
                        <Trash2 aria-hidden="true" className="size-5" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      <AddEventForm />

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
