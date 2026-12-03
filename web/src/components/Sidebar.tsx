import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { NAV_ITEMS } from './navItems';
import { Logo, LogoMark } from './Logo';
import { useLogout } from '../lib/queries';

// >= 1024px: sidebar đầy đủ (w-sidebar). 768-1023px (tablet): rail thu gọn (w-rail) icon + nhãn nhỏ bên dưới,
// để vùng nội dung tablet đủ rộng (~630px ở 768px thay vì ~460px).
const ITEM =
  'group flex min-h-touch flex-col items-center justify-center gap-xs rounded-lg px-xs py-sm text-center text-xs font-medium leading-tight transition-colors duration-200 lg:flex-row lg:justify-start lg:gap-md lg:px-md lg:text-left lg:text-[0.9375rem]';

export function Sidebar() {
  const logout = useLogout();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-rail flex-col gap-xl border-r border-border bg-surface-sunken px-sm py-lg lg:w-sidebar lg:px-md">
      <NavLink to="/tu-do" className="flex min-h-touch items-center justify-center rounded-lg lg:justify-start lg:px-sm">
        <LogoMark className="size-9 lg:hidden" title="GlowShelf" />
        <span className="hidden lg:block">
          <Logo size="md" />
        </span>
      </NavLink>
      <nav aria-label="Điều hướng chính" data-variant="sidebar" className="flex-1">
        <ul className="m-0 flex list-none flex-col gap-xs p-0">
          {NAV_ITEMS.map(({ to, label, icon: Icon, primary }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `${ITEM} ${isActive ? 'bg-muted font-semibold text-foreground' : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'}`
                }
              >
                {primary ? (
                  // "Thêm" là lối tắt, không phải CTA chính của trang: chấm tròn hồng nhỏ thay vì cả nút đặc.
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-on-primary">
                    <Icon aria-hidden="true" className="size-4" strokeWidth={2.5} />
                  </span>
                ) : (
                  <Icon aria-hidden="true" className="size-5 shrink-0" />
                )}
                {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <button
        type="button"
        onClick={() => logout.mutate()}
        disabled={logout.isPending}
        className={`${ITEM} text-muted-foreground hover:bg-muted/60 hover:text-foreground`}
      >
        <LogOut aria-hidden="true" className="size-5 shrink-0" />
        Đăng xuất
      </button>
    </aside>
  );
}
