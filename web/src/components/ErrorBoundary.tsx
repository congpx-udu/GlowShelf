import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RotateCw, TriangleAlert } from 'lucide-react';
import { Button } from './Button';

type Props = {
  children: ReactNode;
  /** `page`: chiếm cả màn hình (bao quanh Routes); `section`: khối trong vùng nội dung (bao quanh Outlet của AppShell). */
  variant?: 'page' | 'section';
  /** Mặc định `window.location.reload()` (lấy lại index.html + chunk mới sau deploy). */
  onReload?: () => void;
};

/**
 * Lỗi render hoặc tải chunk lazy thất bại (vd. sau deploy) -> hiện "Đã có lỗi" + nút "Tải lại" thay vì để React
 * gỡ cả cây (màn hình trắng).
 */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[GlowShelf] lỗi giao diện', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    const page = this.props.variant === 'page';
    const reload = this.props.onReload ?? (() => window.location.reload());
    const card = (
      <div
        role="alert"
        className="mx-auto flex w-full max-w-sm flex-col items-center gap-md rounded-2xl border border-border bg-card p-xl text-center"
      >
        <span className="grid size-12 place-items-center rounded-full bg-destructive-soft text-destructive-strong">
          <TriangleAlert aria-hidden="true" className="size-6" />
        </span>
        <h2 className="m-0 text-2xl text-card-foreground">Đã có lỗi</h2>
        <p className="m-0 text-muted-foreground">Trang chưa tải được, có thể vì GlowShelf vừa cập nhật. Tải lại để tiếp tục.</p>
        <Button onClick={reload}>
          <RotateCw aria-hidden="true" className="size-5" />
          Tải lại
        </Button>
      </div>
    );
    return page ? <div className="grid min-h-dvh place-items-center bg-background p-md">{card}</div> : <div className="py-2xl">{card}</div>;
  }
}
