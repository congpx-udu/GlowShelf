import { useEffect, useId, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { BellRing, CircleAlert, CircleCheck, LogOut, MoonStar, Send, Smartphone, UserRound } from 'lucide-react';
import { Button, buttonClass } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Field } from '../components/Field';
import { ApiError } from '../lib/api';
import { disablePush, enablePush, getDeviceSubscription, IOS_INSTALL_HINT, needsIosInstall, PushNotReadyError } from '../lib/push';
import {
  useLogout,
  useMe,
  useSettings,
  useTelegramLinkToken,
  useTelegramUnlink,
  useUpdateSettings,
} from '../lib/queries';
import { setupZodVi } from '../lib/zodVi';

// Thông báo validate tiếng Việt: gọi ở mọi trang có form (zod nằm trong chunk lazy, không ở bundle chính).
setupZodVi();

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Nhập giờ dạng HH:mm');
const prefsSchema = z.object({
  dropThresholdPct: z.number({ error: 'Nhập số từ 1 đến 90' }).min(1, 'Tối thiểu 1%').max(90, 'Tối đa 90%'),
  quietStart: hhmm,
  quietEnd: hhmm,
});
type PrefsValues = z.infer<typeof prefsSchema>;

function Section({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-md rounded-2xl border border-border bg-card p-lg">
      <h2 className="m-0 flex items-center gap-md text-2xl text-card-foreground">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-strong">{icon}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="m-0 flex items-center gap-sm text-sm text-destructive-strong">
      <CircleAlert aria-hidden="true" className="size-4 shrink-0" />
      {children}
    </p>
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
          className={`relative h-8 w-14 rounded-full border-2 transition-colors duration-200 ${checked ? 'border-primary bg-primary' : 'border-input bg-surface-sunken'}`}
        >
          <span
            className={`absolute top-1/2 size-5 -translate-y-1/2 rounded-full shadow-sm transition-all duration-200 ${checked ? 'left-[calc(100%-1.5rem)] bg-on-primary' : 'left-1 bg-muted-foreground'}`}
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
  // Công tắc push là theo THIẾT BỊ này: có subscription của trình duyệt này hay không (null = đang kiểm tra).
  const [deviceSubscribed, setDeviceSubscribed] = useState<boolean | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    getDeviceSubscription()
      .then((sub) => alive && setDeviceSubscribed(sub != null))
      .catch(() => alive && setDeviceSubscribed(false));
    return () => {
      alive = false;
    };
  }, []);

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
      <div aria-busy="true" role="status" aria-label="Đang tải cài đặt" className="mx-auto flex max-w-2xl flex-col gap-md">
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="h-40 animate-pulse rounded-2xl bg-muted" />
        ))}
      </div>
    );
  }
  if (settings.isError && !settings.data) {
    return (
      <div role="alert" className="mx-auto flex max-w-2xl flex-col items-start gap-md rounded-xl border border-destructive/40 bg-destructive-soft p-lg">
        <p className="m-0 flex items-center gap-sm text-destructive-strong">
          <CircleAlert aria-hidden="true" className="size-5 shrink-0" />
          Không tải được cài đặt.
        </p>
        <Button variant="secondary" onClick={() => void settings.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }

  const { settings: s, telegramConnected } = settings.data;

  const pushOn = s.notifyPush && deviceSubscribed === true;

  const togglePush = async (on: boolean) => {
    setPushMsg(null);
    if (!on) {
      // Chỉ huỷ endpoint của thiết bị này; thiết bị khác của tài khoản vẫn nhận (không đặt notifyPush=false).
      setPushBusy(true);
      try {
        await disablePush();
        setDeviceSubscribed(false);
        setPushMsg('Đã tắt thông báo trên thiết bị này.');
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
        setDeviceSubscribed(true);
        if (!s.notifyPush) await update.mutateAsync({ notifyPush: true });
        setPushMsg('Đã bật thông báo trên thiết bị này.');
      } else if (result === 'denied') {
        setPushMsg('Bạn đã chặn thông báo. Hãy cho phép thông báo cho GlowShelf trong cài đặt trình duyệt rồi thử lại.');
      } else {
        setPushMsg(needsIosInstall() ? IOS_INSTALL_HINT : 'Trình duyệt này chưa hỗ trợ thông báo đẩy.');
      }
    } catch (e) {
      setPushMsg(e instanceof PushNotReadyError ? e.message : 'Không bật được thông báo. Vui lòng thử lại.');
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
    <div className="mx-auto flex max-w-2xl flex-col gap-lg">
      <div>
        <h1 className="m-0 text-4xl text-foreground md:text-5xl">Cài đặt</h1>
        <p className="m-0 mt-xs text-sm text-muted-foreground">Kênh nhận báo giá, ngưỡng giảm và giờ im lặng.</p>
      </div>

      <Section title="Telegram" icon={<Send aria-hidden="true" className="size-5" />}>
        <p className="m-0 flex items-center gap-sm text-muted-foreground">
          {telegramConnected && <CircleCheck aria-hidden="true" className="size-5 shrink-0 text-gold" />}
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
            <Button variant="secondary" className="self-start" loading={linkToken.isPending} onClick={connectTelegram}>
              <Send aria-hidden="true" className="size-5" />
              Kết nối Telegram
            </Button>
            {linkToken.isError && (
              <Alert>
                {linkToken.error instanceof ApiError && linkToken.error.code === 'telegram-not-configured'
                  ? 'Máy chủ chưa cấu hình bot Telegram. Vui lòng thử lại sau.'
                  : 'Không tạo được liên kết. Vui lòng thử lại.'}
              </Alert>
            )}
            {linkToken.isSuccess && (
              <div className="flex flex-col gap-sm">
                <a href={linkToken.data.url} target="_blank" rel="noopener noreferrer" className={buttonClass('secondary', 'md', 'self-start border-primary/60')}>
                  Mở Telegram để kết nối
                </a>
                <p className="m-0 text-sm text-muted-foreground">Bấm “Start” với bot trong Telegram, rồi quay lại đây và tải lại trang.</p>
              </div>
            )}
          </>
        )}
      </Section>

      <Section title="Thông báo đẩy" icon={<BellRing aria-hidden="true" className="size-5" />}>
        <Switch
          label="Thông báo trên thiết bị này"
          checked={pushOn}
          onChange={(v) => void togglePush(v)}
          disabled={pushBusy || deviceSubscribed === null}
        />
        {needsIosInstall() && (
          <p className="m-0 flex items-start gap-sm rounded-lg bg-muted p-md text-sm text-foreground">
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

      <Section title="Ngưỡng và giờ im lặng" icon={<MoonStar aria-hidden="true" className="size-5" />}>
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
          {update.isError && <Alert>Không lưu được. Vui lòng thử lại.</Alert>}
          {saved && !update.isPending && (
            <p role="status" className="m-0 flex items-center gap-sm text-sm text-foreground">
              <CircleCheck aria-hidden="true" className="size-4 shrink-0 text-gold" />
              Đã lưu.
            </p>
          )}
          <Button type="submit" loading={update.isPending} className="self-start">
            Lưu cài đặt
          </Button>
        </form>
      </Section>

      <Section title="Tài khoản" icon={<UserRound aria-hidden="true" className="size-5" />}>
        <p className="m-0 flex flex-col text-foreground">
          <span className="font-semibold">{me.data?.name}</span>
          <span className="break-all text-sm text-muted-foreground">{me.data?.email}</span>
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
