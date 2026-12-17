import { useLocation } from 'react-router-dom';
import { titleForPath } from '../../config/navigation.js';
import { useAuth } from '../../auth/AuthContext.jsx';

// Navy top bar: product name, context title, notification bell, user area (Blueprint C.0).
// The bell is a static placeholder until Phase 10 (notifications).
export default function TopBar({ onToggleSidebar, sidebarOpen }) {
  const { pathname } = useLocation();
  const { user, logout } = useAuth();
  return (
    <header className="z-50 flex h-14 shrink-0 items-center justify-between bg-navy-800 px-4 text-white">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation"
          aria-expanded={sidebarOpen}
          aria-controls="app-sidebar"
          className="rounded p-1 hover:bg-white/10 lg:hidden"
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
          </svg>
        </button>
        <span className="text-base font-bold">SPL Hub</span>
        <span className="hidden text-sm text-white/70 sm:inline">
          |&nbsp; {titleForPath(pathname)}
        </span>
      </div>
      <div className="flex items-center gap-4 text-sm">
        <button type="button" aria-label="Notifications" className="rounded p-1 hover:bg-white/10">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <path
              d="M6 8a6 6 0 1112 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 004 0"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
        {user ? (
          <>
            <span className="hidden text-white/80 sm:inline" data-testid="topbar-user">
              {user.fullName}
            </span>
            <button
              type="button"
              onClick={logout}
              className="rounded border border-white/40 px-2 py-1 text-xs hover:bg-white/10"
            >
              Sign out
            </button>
          </>
        ) : (
          <span className="hidden text-white/70 sm:inline">Not signed in</span>
        )}
      </div>
    </header>
  );
}
