import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from './navItems';

export function BottomNav() {
  return (
    <nav
      aria-label="Điều hướng chính"
      data-variant="bottom"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface-sunken/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className="m-0 grid h-nav list-none grid-cols-4 items-center p-0">
        {NAV_ITEMS.map(({ to, label, icon: Icon, primary }) =>
          primary ? (
            <li key={to} className="flex justify-center">
              <NavLink
                to={to}
                aria-label={label}
                className="-mt-xl flex size-14 items-center justify-center rounded-full bg-primary text-on-primary shadow-lg ring-4 ring-background transition-[filter] duration-200 hover:brightness-105 active:brightness-95"
              >
                <Icon aria-hidden="true" className="size-7" strokeWidth={2.25} />
              </NavLink>
            </li>
          ) : (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `group flex min-h-touch flex-col items-center justify-center gap-[2px] text-xs font-medium transition-colors duration-200 ${isActive ? 'text-primary-strong' : 'text-muted-foreground hover:text-foreground'}`
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={`grid h-7 w-12 place-items-center rounded-full transition-colors duration-200 ${isActive ? 'bg-primary-soft' : ''}`}
                    >
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    {label}
                  </>
                )}
              </NavLink>
            </li>
          ),
        )}
      </ul>
    </nav>
  );
}
