import { useEffect, useId, useRef } from 'react';
import { Button } from './Button';

type Props = {
  open: boolean;
  title: string;
  description?: string;
  confirmLabel: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Hộp thoại xác nhận cho thao tác xoá: Esc để huỷ, tự focus nút "Huỷ", trả focus khi đóng. */
export function ConfirmDialog({ open, title, description, confirmLabel, loading, onConfirm, onCancel }: Props) {
  const titleId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-md" style={{ background: 'var(--color-overlay)' }}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={titleId} className="w-full max-w-sm rounded-xl bg-card p-lg shadow-xl">
        <h2 id={titleId} className="m-0 text-xl font-semibold text-card-foreground">
          {title}
        </h2>
        {description && <p className="mb-0 mt-sm text-muted-foreground">{description}</p>}
        <div className="mt-lg flex justify-end gap-sm">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel}>
            Huỷ
          </Button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex min-h-touch items-center justify-center rounded-md bg-destructive-strong px-lg py-sm font-semibold text-on-destructive disabled:opacity-60"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
