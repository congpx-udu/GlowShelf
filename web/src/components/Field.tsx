import type { InputHTMLAttributes, Ref } from 'react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  ref?: Ref<HTMLInputElement>;
};

/** Ô nhập có nhãn hiển thị; lỗi hiện ngay dưới ô, gắn aria-describedby. */
export function Field({ label, error, id, className = '', ref, ...rest }: Props) {
  const inputId = id ?? `field-${rest.name}`;
  const errorId = `${inputId}-error`;
  return (
    <div className="flex flex-col gap-xs">
      <label htmlFor={inputId} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <input
        {...rest}
        id={inputId}
        ref={ref}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={`min-h-touch rounded-md border bg-card px-md py-sm text-base text-foreground ${error ? 'border-destructive-strong' : 'border-border-strong'} ${className}`}
      />
      {error && (
        <p id={errorId} className="text-sm text-destructive-strong">
          {error}
        </p>
      )}
    </div>
  );
}
