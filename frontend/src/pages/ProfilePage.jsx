import { Card, StatusBadge } from '../components/ui/index.js';
import { useAuth } from '../auth/AuthContext.jsx';

const label = (code) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ');

function Row({ name, children }) {
  return (
    <div className="flex justify-between gap-4 border-b border-slate-200 py-2 text-sm last:border-0">
      <dt className="font-medium text-slate-700">{name}</dt>
      <dd className="text-right text-slate-900">{children}</dd>
    </div>
  );
}

// Current-user profile (read-only in Phase 2; module dashboard arrives in Phase 4).
export default function ProfilePage() {
  const { user } = useAuth();
  const p = user.profile || {};
  return (
    <>
      <h1>My profile</h1>
      <Card title="Account">
        <dl>
          <Row name="Name">{user.fullName}</Row>
          <Row name="Email">{user.email}</Row>
          <Row name="Account type">{label(user.accountType)}</Row>
          <Row name="Status">
            <StatusBadge status={user.status} />
          </Row>
          <Row name="Roles">{user.roles.length ? user.roles.map(label).join(', ') : 'None'}</Row>
          {user.accountType === 'STUDENT' && (
            <>
              <Row name="Roll number">{p.rollNo}</Row>
              <Row name="Batch">{p.batchNo}</Row>
            </>
          )}
          {user.accountType === 'FACULTY' && <Row name="Designation">{p.designation}</Row>}
          {user.accountType === 'ADMIN' && <Row name="Office">{p.office}</Row>}
          {p.phone && <Row name="Phone">{p.phone}</Row>}
        </dl>
      </Card>
    </>
  );
}
