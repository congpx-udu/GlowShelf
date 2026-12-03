import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useMe } from '../lib/queries';

export function RequireAuth() {
  const me = useMe();
  const { pathname, search } = useLocation();

  if (me.isPending) {
    return (
      <div role="status" className="grid min-h-dvh place-items-center bg-background text-muted-foreground">
        Đang tải…
      </div>
    );
  }
  if (me.isError) {
    return (
      <div role="alert" className="grid min-h-dvh place-items-center bg-background p-md text-center text-destructive-strong">
        Không kết nối được máy chủ. Vui lòng thử lại sau.
      </div>
    );
  }
  if (!me.data) {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <Outlet />;
}
