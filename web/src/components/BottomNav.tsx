import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems';

export function BottomNav() {
  return (
    <nav
      aria-label="Điều hướng chính"
      data-variant="bottom"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-card shadow-lg"
    >
      <ul className="m-0 grid h-nav list-none grid-cols-4 items-center p-0">
        {NAV_ITEMS.map(({ to, label, icon: Icon, primary }) =>
          primary ? (
            <li key={to} className="flex justify-center">
              <NavLink
                to={to}
                aria-label={label}
                className="-mt-lg flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg"
              >
                <Icon aria-hidden="true" className="size-7" />
              </NavLink>
            </li>
          ) : (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `flex min-h-touch flex-col items-center justify-center gap-xs text-xs font-medium ${isActive ? 'text-primary-strong' : 'text-muted-foreground'}`
                }
              >
                <Icon aria-hidden="true" className="size-6" />
                {label}
              </NavLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
