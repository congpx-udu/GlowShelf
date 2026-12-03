import { Suspense } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2, LogOut } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { Logo } from './Logo';
import { Sidebar } from './Sidebar';
import { DESKTOP_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { useLogout } from '../lib/queries';

const pageFallback = (
  <div role="status" aria-busy="true" className="grid min-h-64 place-items-center text-muted-foreground">
    <span className="inline-flex items-center gap-sm">
      <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary-strong" />
      Đang tải…
    </span>
  </div>
);

function MobileHeader() {
  const logout = useLogout();
  return (
    <header className="sticky top-0 z-10 flex min-h-14 items-center justify-between border-b border-border/70 bg-background/90 px-md backdrop-blur-md">
      <Link to="/tu-do" className="flex min-h-touch items-center">
        <Logo size="sm" />
      </Link>
      <button
        type="button"
        aria-label="Đăng xuất"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="flex size-touch items-center justify-center rounded-full text-muted-foreground transition-colors duration-200 hover:bg-muted hover:text-foreground"
      >
        <LogOut aria-hidden="true" className="size-5" />
      </button>
    </header>
  );
}

export function AppShell() {
  const isDesktop = useMediaQuery(DESKTOP_QUERY);
  const reduce = useReducedMotion();
  const { pathname } = useLocation();

  return (
    <div className="min-h-dvh bg-background">
      {isDesktop ? <Sidebar /> : <MobileHeader />}
      <main
        className={
          isDesktop
            ? 'ml-rail px-lg py-xl lg:ml-sidebar lg:px-2xl lg:py-2xl'
            : 'px-md pt-lg pb-[calc(var(--size-nav)+var(--space-2xl)+env(safe-area-inset-bottom))]'
        }
      >
        <motion.div
          key={pathname}
          className="mx-auto w-full max-w-6xl"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.22, ease: 'easeOut' }}
        >
          <Suspense fallback={pageFallback}>
            <Outlet />
          </Suspense>
        </motion.div>
      </main>
      {!isDesktop && <BottomNav />}
    </div>
  );
}
