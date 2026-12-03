import { Suspense, useEffect, useRef } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'motion/react';
import { Loader2, LogOut } from 'lucide-react';
import { BottomNav } from './BottomNav';
import { ErrorBoundary } from './ErrorBoundary';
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
  const mainRef = useRef<HTMLElement>(null);
  const firstPath = useRef(pathname);

  // Đổi trang: đưa focus về vùng nội dung chính (trình đọc màn hình đọc trang mới, Tab tiếp từ nội dung chứ không từ
  // nav). Bỏ qua lần tải đầu, và không giành focus nếu trang mới đã tự focus một phần tử bên trong main.
  useEffect(() => {
    if (pathname === firstPath.current) return;
    firstPath.current = '';
    const main = mainRef.current;
    if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#noi-dung"
        className="sr-only focus:not-sr-only focus:fixed focus:left-md focus:top-md focus:z-50 focus:inline-flex focus:min-h-touch focus:items-center focus:rounded-full focus:bg-primary focus:px-lg focus:font-semibold focus:text-on-primary"
      >
        Bỏ qua, tới nội dung chính
      </a>
      {isDesktop ? <Sidebar /> : <MobileHeader />}
      <main
        id="noi-dung"
        ref={mainRef}
        tabIndex={-1}
        className={`outline-none ${
          isDesktop
            ? 'ml-rail px-lg py-xl lg:ml-sidebar lg:px-2xl lg:py-2xl'
            : 'px-md pt-lg pb-[calc(var(--size-nav)+var(--space-2xl)+env(safe-area-inset-bottom))]'
        }`}
      >
        <motion.div
          key={pathname}
          className="mx-auto w-full max-w-6xl"
          initial={reduce ? false : { opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.22, ease: 'easeOut' }}
        >
          {/* Boundary trong motion.div có key = pathname: đổi trang là boundary mới, nav vẫn dùng được khi trang lỗi. */}
          <ErrorBoundary variant="section">
            <Suspense fallback={pageFallback}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </motion.div>
      </main>
      {!isDesktop && <BottomNav />}
    </div>
  );
}
