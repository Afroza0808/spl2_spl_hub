import { NavLink } from 'react-router-dom';
import { cn } from '../../utils/cn.js';
import { visibleNav } from '../../config/navigation.js';
import { useAuth } from '../../auth/AuthContext.jsx';

// 240px sidebar: group headers in small caps, active item = navy-100 background + 3px navy left border
// (Blueprint G.4). On small screens it is a drawer controlled by AppShell.
export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const items = visibleNav(user);
  const groups = [...new Set(items.map((i) => i.group))];

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
          data-testid="sidebar-backdrop"
        />
      )}
      <aside
        id="app-sidebar"
        aria-label="Sidebar"
        className={cn(
          'fixed inset-y-0 left-0 z-40 w-sidebar border-r border-slate-300 bg-white pt-14 transition-transform lg:static lg:z-auto lg:translate-x-0 lg:pt-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <nav aria-label="Main navigation" className="flex flex-col gap-1 py-3">
          {groups.map((group) => (
            <div key={group ?? 'main'} className="flex flex-col">
              {group && (
                <p className="px-4 pb-1 pt-4 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  {group}
                </p>
              )}
              {items
                .filter((i) => i.group === group)
                .map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onClose}
                    className={({ isActive }) =>
                      cn(
                        'border-l-[3px] px-4 py-2 text-sm',
                        isActive
                          ? 'border-navy-800 bg-navy-100 font-semibold text-navy-800'
                          : 'border-transparent text-slate-700 hover:bg-slate-50',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
