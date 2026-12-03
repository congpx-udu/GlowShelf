import type { InputHTMLAttributes, Ref } from 'react';
import { CircleAlert } from 'lucide-react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Class ô nhập dùng chung (input, select, textarea): nền chìm, viền --color-input (>= 3:1), bo 12px. */
export const controlClass =
  'w-full rounded-lg border bg-surface-sunken px-md py-sm text-base text-foreground transition-colors duration-200 hover:border-muted-foreground';

/** Dòng lỗi dưới ô: icon + chữ (không chỉ dựa vào màu). */
export function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="m-0 flex items-start gap-xs text-sm text-destructive-strong">
      <CircleAlert aria-hidden="true" className="mt-[0.15rem] size-4 shrink-0" />
      {children}
    </p>
  );
}

/** Ô nhập có nhãn hiển thị; lỗi hiện ngay dưới ô, gắn aria-describedby. */
export function Field({ label, hint, error, id, className = '', ref, ...rest }: Props) {
  const inputId = id ?? `field-${rest.name}`;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy = [error && errorId, hint && hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={inputId} className="text-sm font-semibold text-foreground">
        {label}
      </label>
      <input
        {...rest}
        id={inputId}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-touch ${controlClass} ${error ? 'border-destructive-strong' : 'border-input'} ${className}`}
      />
      {hint && !error && (
        <p id={hintId} className="m-0 text-sm text-muted-foreground">
          {hint}
        </p>
      )}
      {error && <FieldError id={errorId}>{error}</FieldError>}
    </div>
  );
}
