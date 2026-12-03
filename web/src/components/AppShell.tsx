import { Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { LogOut } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { Sidebar } from './Sidebar';
import { DESKTOP_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { useLogout } from '../lib/queries';

const pageFallback = (
  <div role="status" aria-busy="true" className="grid min-h-64 place-items-center text-muted-foreground">
    Đang tải…
  </div>
);

function MobileHeader() {
  const logout = useLogout();
  return (
    <header className="flex min-h-touch items-center justify-between px-md pt-sm">
      <p className="m-0 font-heading text-xl font-semibold text-foreground">GlowShelf</p>
      <button
        type="button"
        aria-label="Đăng xuất"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className="flex size-touch items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
      >
        <LogOut aria-hidden="true" className="size-6" />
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
      <main className={isDesktop ? 'ml-rail p-lg lg:ml-sidebar lg:p-xl' : 'p-md pb-[calc(var(--size-nav)+var(--space-2xl))]'}>
        <motion.div
          key={pathname}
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
