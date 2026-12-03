import { NavLink } from 'react-router-dom';
import { LogOut, Sparkles } from 'lucide-react';
import { NAV_ITEMS } from './navItems';
import { useLogout } from '../lib/queries';

// >= 1024px: sidebar đầy đủ (w-sidebar). 768-1023px (tablet): rail thu gọn (w-rail) icon + nhãn nhỏ bên dưới,
// để vùng nội dung tablet đủ rộng (~630px ở 768px thay vì ~460px).
const ITEM =
  'flex min-h-touch flex-col items-center justify-center gap-xs rounded-md px-xs py-sm text-center text-xs font-medium leading-tight transition-colors duration-200 lg:flex-row lg:justify-start lg:gap-sm lg:px-md lg:text-left lg:text-base';

export function Sidebar() {
  const logout = useLogout();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-rail flex-col gap-lg border-r border-border bg-card p-sm lg:w-sidebar lg:p-md">
      <p className="m-0 flex items-center justify-center gap-xs font-heading text-2xl font-semibold text-foreground lg:justify-start">
        <Sparkles aria-hidden="true" className="size-6 text-primary-strong lg:hidden" />
        <span className="sr-only lg:not-sr-only">GlowShelf</span>
      </p>
      <nav aria-label="Điều hướng chính" data-variant="sidebar" className="flex-1">
        <ul className="m-0 flex list-none flex-col gap-xs p-0">
          {NAV_ITEMS.map(({ to, label, icon: Icon, primary }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `${ITEM} ${
                    primary
                      ? 'bg-primary text-on-primary hover:opacity-90'
                      : isActive
                        ? 'bg-muted text-primary-strong'
                        : 'text-muted-foreground hover:bg-muted'
                  }`
                }
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" />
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
        className={`${ITEM} text-muted-foreground hover:bg-muted`}
      >
        <LogOut aria-hidden="true" className="size-5 shrink-0" />
        Đăng xuất
      </button>
    </aside>
  );
}
