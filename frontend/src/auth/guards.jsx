import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Spinner } from '../components/ui/index.js';
import ForbiddenPage from '../pages/ForbiddenPage.jsx';
import { hasPermission, homePathFor, useAuth } from './AuthContext.jsx';

function FullPageSpinner() {
  return (
    <div className="flex h-full items-center justify-center text-navy-800">
      <Spinner className="h-8 w-8" label="Checking your session" />
    </div>
  );
}

// Signed-in users only. Accounts awaiting approval are confined to /pending-approval.
export function RequireAuth({ allowPending = false }) {
  const { status, user, loggedOut } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'anonymous')
    return <Navigate to="/login" replace state={loggedOut ? undefined : { from: location }} />;
  if (user.status === 'PENDING' && !allowPending)
    return <Navigate to="/pending-approval" replace />;
  return <Outlet />;
}

// Login / register pages: signed-in users are sent to their home page instead.
export function GuestOnly() {
  const { status, user } = useAuth();
  if (status === 'loading') return <FullPageSpinner />;
  if (status === 'authenticated') return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}

// The UI check is a convenience only; the API enforces the same permission on every request.
export function RequirePermission({ permission }) {
  const { user } = useAuth();
  if (!hasPermission(user, permission)) return <ForbiddenPage />;
  return <Outlet />;
}
