import { useEffect, useId, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BellRing, LogOut, Send, Smartphone } from 'lucide-react';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { disablePush, enablePush, IOS_INSTALL_HINT, needsIosInstall } from '../lib/push';
import {
  useLogout,
  useMe,
  useSettings,
  useTelegramLinkToken,
  useTelegramUnlink,
  useUpdateSettings,
} from '../lib/queries';

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Nhập giờ dạng HH:mm');
const prefsSchema = z.object({
  dropThresholdPct: z.number({ error: 'Nhập số từ 1 đến 90' }).min(1, 'Tối thiểu 1%').max(90, 'Tối đa 90%'),
  quietStart: hhmm,
  quietEnd: hhmm,
});
type PrefsValues = z.infer<typeof prefsSchema>;

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-md rounded-lg border border-border bg-card p-md">
      <h2 className="m-0 flex items-center gap-sm text-xl font-semibold text-card-foreground">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  const labelId = useId();
  return (
    <div className="flex min-h-touch items-center justify-between gap-md">
      <span id={labelId} className="text-foreground">
        {label}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={labelId}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        // Vùng chạm 44px (h-touch) bao quanh rãnh 32px nhìn thấy.
        className="flex h-touch w-16 shrink-0 items-center justify-center rounded-full disabled:opacity-60"
      >
        <span
          aria-hidden="true"
          className={`relative h-8 w-14 rounded-full border-2 transition-colors duration-200 ${checked ? 'border-primary bg-primary' : 'border-border-strong bg-muted'}`}
        >
          <span
            className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full transition-all duration-200 ${checked ? 'left-[calc(100%-1.5rem)] bg-on-primary' : 'left-1 bg-border-strong'}`}
          />
        </span>
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const me = useMe();
  const settings = useSettings();
  const update = useUpdateSettings();
  const linkToken = useTelegramLinkToken();
  const unlink = useTelegramUnlink();
  const logout = useLogout();
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PrefsValues>({ resolver: zodResolver(prefsSchema), mode: 'onBlur' });

  useEffect(() => {
    if (settings.data) {
      const { dropThresholdPct, quietStart, quietEnd } = settings.data.settings;
      reset({ dropThresholdPct, quietStart, quietEnd });
    }
  }, [settings.data, reset]);

  if (settings.isPending) {
    return (
      <div aria-busy="true" role="status" aria-label="Đang tải cài đặt" className="mx-auto flex max-w-xl flex-col gap-md">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
    );
  }
  if (settings.isError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-sm">
        <p className="m-0 text-destructive-strong">Không tải được cài đặt.</p>
        <Button variant="secondary" onClick={() => void settings.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }

  const { settings: s, telegramConnected } = settings.data;

  const togglePush = async (on: boolean) => {
    setPushMsg(null);
    if (!on) {
      setPushBusy(true);
      try {
        await disablePush();
        await update.mutateAsync({ notifyPush: false });
      } catch {
        setPushMsg('Không tắt được thông báo. Vui lòng thử lại.');
      } finally {
        setPushBusy(false);
      }
      return;
    }
    setPushBusy(true);
    try {
      const result = await enablePush();
      if (result === 'granted') {
        await update.mutateAsync({ notifyPush: true });
        setPushMsg('Đã bật thông báo trên thiết bị này.');
      } else if (result === 'denied') {
        setPushMsg('Bạn đã chặn thông báo. Hãy cho phép thông báo cho GlowShelf trong cài đặt trình duyệt rồi thử lại.');
      } else {
        setPushMsg(needsIosInstall() ? IOS_INSTALL_HINT : 'Trình duyệt này chưa hỗ trợ thông báo đẩy.');
      }
    } catch {
      setPushMsg('Không bật được thông báo. Vui lòng thử lại.');
    } finally {
      setPushBusy(false);
    }
  };

  const connectTelegram = () =>
    linkToken.mutate(undefined, {
      // Best effort: trình duyệt (iOS) có thể chặn; nút "Mở Telegram để kết nối" bên dưới là đường chính.
      onSuccess: ({ url }) => {
        window.open(url, '_blank', 'noopener,noreferrer');
      },
    });

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-lg">
      <h1 className="m-0 text-3xl font-semibold text-foreground">Cài đặt</h1>

      <Section title="Telegram" icon={<Send aria-hidden="true" className="size-6" />}>
        <p className="m-0 text-muted-foreground">
          {telegramConnected ? 'Đã kết nối. Bot sẽ nhắn khi sản phẩm giảm giá.' : 'Kết nối để nhận báo giá qua Telegram.'}
        </p>
        {telegramConnected ? (
          <>
            <Switch label="Nhận thông báo qua Telegram" checked={s.notifyTelegram} onChange={(v) => update.mutate({ notifyTelegram: v })} disabled={update.isPending} />
            <Button variant="secondary" className="self-start" onClick={() => setConfirmUnlink(true)}>
              Huỷ kết nối Telegram
            </Button>
          </>
        ) : (
          <>
            <Button className="self-start" loading={linkToken.isPending} onClick={connectTelegram}>
              Kết nối Telegram
            </Button>
            {linkToken.isError && (
              <p role="alert" className="m-0 text-sm text-destructive-strong">
                Không tạo được liên kết. Vui lòng thử lại.
              </p>
            )}
            {linkToken.isSuccess && (
              <div className="flex flex-col gap-sm">
                <a
                  href={linkToken.data.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-touch items-center justify-center gap-sm self-start rounded-md bg-primary px-lg font-semibold text-on-primary hover:opacity-90"
                >
                  <Send aria-hidden="true" className="size-5" />
                  Mở Telegram để kết nối
                </a>
                <p className="m-0 text-sm text-muted-foreground">Bấm “Start” với bot trong Telegram, rồi quay lại đây và tải lại trang.</p>
              </div>
            )}
          </>
        )}
      </Section>

      <Section title="Thông báo đẩy" icon={<BellRing aria-hidden="true" className="size-6" />}>
        <Switch label="Thông báo trên thiết bị này" checked={s.notifyPush} onChange={(v) => void togglePush(v)} disabled={pushBusy} />
        {needsIosInstall() && (
          <p className="m-0 flex items-start gap-sm rounded-md bg-muted p-md text-sm text-foreground">
            <Smartphone aria-hidden="true" className="mt-xs size-5 shrink-0" />
            {IOS_INSTALL_HINT}
          </p>
        )}
        {pushMsg && (
          <p role="status" className="m-0 text-sm text-muted-foreground">
            {pushMsg}
          </p>
        )}
      </Section>

      <Section title="Ngưỡng và giờ im lặng" icon={null}>
        <form
          noValidate
          className="flex flex-col gap-md"
          onSubmit={handleSubmit((v) => {
            setSaved(false);
            update.mutate(v, { onSuccess: () => setSaved(true) });
          })}
        >
          <Field
            label="Báo khi giá giảm từ (%)"
            type="number"
            inputMode="numeric"
            min={1}
            max={90}
            error={errors.dropThresholdPct?.message}
            {...register('dropThresholdPct', { valueAsNumber: true })}
          />
          <div className="grid gap-md sm:grid-cols-2">
            <Field label="Im lặng từ" type="time" error={errors.quietStart?.message} {...register('quietStart')} />
            <Field label="Đến" type="time" error={errors.quietEnd?.message} {...register('quietEnd')} />
          </div>
          {update.isError && (
            <p role="alert" className="m-0 text-sm text-destructive-strong">
              Không lưu được. Vui lòng thử lại.
            </p>
          )}
          {saved && !update.isPending && (
            <p role="status" className="m-0 text-sm text-muted-foreground">
              Đã lưu.
            </p>
          )}
          <Button type="submit" loading={update.isPending} className="self-start">
            Lưu cài đặt
          </Button>
        </form>
      </Section>

      <Section title="Tài khoản" icon={null}>
        <p className="m-0 text-foreground">
          {me.data?.name} <span className="text-muted-foreground">· {me.data?.email}</span>
        </p>
        <Button variant="secondary" className="self-start" loading={logout.isPending} onClick={() => logout.mutate()}>
          <LogOut aria-hidden="true" className="size-5" />
          Đăng xuất
        </Button>
      </Section>

      <ConfirmDialog
        open={confirmUnlink}
        title="Huỷ kết nối Telegram?"
        description="Bạn sẽ không nhận được báo giá qua Telegram nữa."
        confirmLabel="Huỷ kết nối"
        loading={unlink.isPending}
        onCancel={() => setConfirmUnlink(false)}
        onConfirm={() => unlink.mutate(undefined, { onSettled: () => setConfirmUnlink(false) })}
      />
    </div>
  );
}
