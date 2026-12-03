import { NavLink } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { NAV_ITEMS } from './navItems';
import { useLogout } from '../lib/queries';

export function Sidebar() {
  const logout = useLogout();
  return (
    <aside className="fixed inset-y-0 left-0 z-20 flex w-sidebar flex-col gap-lg border-r border-border bg-card p-md">
      <p className="m-0 font-heading text-2xl font-semibold text-foreground">GlowShelf</p>
      <nav aria-label="Điều hướng chính" data-variant="sidebar" className="flex-1">
        <ul className="m-0 flex list-none flex-col gap-xs p-0">
          {NAV_ITEMS.map(({ to, label, icon: Icon, primary }) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-touch items-center gap-sm rounded-md px-md py-sm font-medium transition-colors duration-200 ${
                    primary
                      ? 'bg-primary text-on-primary hover:opacity-90'
                      : isActive
                        ? 'bg-muted text-primary-strong'
                        : 'text-muted-foreground hover:bg-muted'
                  }`
                }
              >
                <Icon aria-hidden="true" className="size-5" />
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
        className="flex min-h-touch items-center gap-sm rounded-md px-md py-sm font-medium text-muted-foreground hover:bg-muted"
      >
        <LogOut aria-hidden="true" className="size-5" />
        Đăng xuất
      </button>
    </aside>
  );
}
