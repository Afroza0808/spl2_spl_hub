import { Navigate } from 'react-router-dom';
import { Button, StatusBadge } from '../components/ui/index.js';
import { homePathFor, useAuth } from '../auth/AuthContext.jsx';

// Shown to Faculty / Admin accounts until an IIT Admin acts. Re-checking reloads GET /me, so an
// approval that happened meanwhile is picked up and the user is moved on.
export default function PendingApprovalPage() {
  const { user, refresh, logout } = useAuth();
  if (user.status !== 'PENDING') return <Navigate to={homePathFor(user)} replace />;

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl">Awaiting approval</h1>
      <p className="text-sm text-slate-700">
        Hello {user.fullName}. Your account <StatusBadge status="PENDING" /> has not been approved
        by an IIT Admin yet. You have no access to SPL Hub features until then.
      </p>
      {user.pendingRoles.length > 0 && (
        <p className="text-sm text-slate-700">
          Requested role(s):{' '}
          <strong>
            {user.pendingRoles.map((r) => r.charAt(0) + r.slice(1).toLowerCase()).join(', ')}
          </strong>
        </p>
      )}
      <div className="flex gap-3">
        <Button onClick={refresh}>Check status</Button>
        <Button variant="secondary" onClick={logout}>
          Sign out
        </Button>
      </div>
    </div>
  );
}
