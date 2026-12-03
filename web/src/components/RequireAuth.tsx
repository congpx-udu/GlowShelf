import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { CloudOff, Loader2 } from 'lucide-react';
import { didUserLogOut, useMe } from '../lib/queries';
import { LogoMark } from './Logo';

export function RequireAuth() {
  const me = useMe();
  const { pathname, search } = useLocation();

  if (me.isPending) {
    return (
      <div role="status" className="grid min-h-dvh place-items-center bg-background text-muted-foreground">
        <span className="flex flex-col items-center gap-md">
          <LogoMark className="size-12" />
          <span className="inline-flex items-center gap-sm">
            <Loader2 aria-hidden="true" className="size-5 animate-spin text-primary-strong" />
            Đang tải…
          </span>
        </span>
      </div>
    );
  }
  if (me.isError) {
    return (
      <div role="alert" className="grid min-h-dvh place-items-center bg-background p-md">
        <div className="flex max-w-sm flex-col items-center gap-md rounded-2xl border border-border bg-card p-xl text-center">
          <span className="grid size-12 place-items-center rounded-full bg-destructive-soft text-destructive-strong">
            <CloudOff aria-hidden="true" className="size-6" />
          </span>
          <p className="m-0 text-foreground">Không kết nối được máy chủ. Vui lòng thử lại sau.</p>
        </div>
      </div>
    );
  }
  if (!me.data) {
    // Tự đăng xuất -> về Landing; hết phiên -> đăng nhập lại rồi quay về trang đang xem.
    if (didUserLogOut()) return <Navigate to="/" replace />;
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <Outlet />;
}
