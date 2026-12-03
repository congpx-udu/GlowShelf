import type { ReactNode } from 'react';

export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-background p-md">
      <div className="w-full max-w-md rounded-xl bg-card p-lg shadow-md">
        <p className="m-0 font-heading text-2xl font-semibold text-foreground">GlowShelf</p>
        <p className="m-0 mt-xs text-sm text-muted-foreground">Tủ mỹ phẩm &amp; săn sale cho người thương</p>
        <h1 className="mb-lg mt-lg text-3xl font-semibold text-foreground">{title}</h1>
        {children}
      </div>
    </main>
  );
}

/** Địa chỉ chuyển hướng sau đăng nhập: chỉ nhận đường dẫn nội bộ. */
export function safeNext(next: string | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') ? next : '/tu-do';
}
