import { useEffect, useId, useRef } from 'react';
import { TriangleAlert } from 'lucide-react';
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
  const descId = useId();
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
    <div className="fixed inset-0 z-50 grid place-items-center p-md backdrop-blur-sm" style={{ background: 'var(--color-overlay)' }}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className="w-full max-w-sm rounded-2xl border border-border-strong bg-card p-lg shadow-xl"
      >
        <span className="mb-md grid size-11 place-items-center rounded-full bg-destructive-soft text-destructive-strong">
          <TriangleAlert aria-hidden="true" className="size-5" />
        </span>
        <h2 id={titleId} className="m-0 text-2xl text-card-foreground">
          {title}
        </h2>
        {description && (
          <p id={descId} className="mb-0 mt-sm text-muted-foreground">
            {description}
          </p>
        )}
        <div className="mt-lg flex flex-wrap justify-end gap-sm">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel}>
            Huỷ
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
