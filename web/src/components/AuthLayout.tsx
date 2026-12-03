import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="hero-glow grid min-h-dvh place-items-center bg-background px-md py-2xl">
      <div className="flex w-full max-w-md flex-col items-stretch">
        <Link to="/" aria-label="GlowShelf - về trang chủ" className="mx-auto flex min-h-touch items-center">
          <Logo size="lg" />
        </Link>
        <p className="m-0 mt-sm text-center text-sm text-muted-foreground">Tủ mỹ phẩm &amp; săn sale cho người thương</p>
        <div className="mt-xl rounded-2xl border border-border bg-card p-lg shadow-xl sm:p-xl">
          <h1 className="m-0 mb-lg text-3xl text-foreground">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

/** Địa chỉ chuyển hướng sau đăng nhập: chỉ nhận đường dẫn nội bộ. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/tu-do';
}
