import type { ButtonHTMLAttributes, Ref } from 'react';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'md' | 'sm';

/*
 * Thứ bậc CTA (Rose Noir): mỗi màn hình chỉ MỘT nút "primary" (nền hồng, chữ tối).
 * secondary = viền mảnh (ghost outline), ghost = chỉ chữ, danger = nền đỏ san hô cho thao tác xoá.
 */
const variants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-on-primary shadow-sm hover:brightness-105 hover:shadow-md active:brightness-95',
  secondary: 'border border-border-strong bg-transparent text-foreground hover:border-input hover:bg-muted',
  ghost: 'bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
  danger: 'bg-destructive text-on-destructive hover:brightness-105 active:brightness-95',
};

const sizes: Record<ButtonSize, string> = {
  md: 'px-lg text-[0.9375rem]',
  sm: 'px-md text-sm',
};

/** Class dùng chung cho nút và <Link>/<a> trông như nút (cao >= 44px, dạng viên thuốc). */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', extra = ''): string {
  return `inline-flex min-h-touch cursor-pointer items-center justify-center gap-sm rounded-full font-semibold whitespace-nowrap transition-[background-color,border-color,color,box-shadow,filter] duration-200 disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant]} ${sizes[size]} ${extra}`;
}

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  ref?: Ref<HTMLButtonElement>;
};

export function Button({ variant = 'primary', size = 'md', loading = false, disabled, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClass(variant, size, className)}
    >
      {loading && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
      {children}
    </button>
  );
}
