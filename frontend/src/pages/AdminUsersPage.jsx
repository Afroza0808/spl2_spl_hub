import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approveUser, getUser, listUsers, rejectUser, revokeUser } from '../api/adminUsers.js';
import {
  Button,
  Card,
  DataTable,
  FormField,
  Input,
  Select,
  Spinner,
  StatusBadge,
  Textarea,
  useToast,
} from '../components/ui/index.js';
import { useAuth } from '../auth/AuthContext.jsx';

const label = (code) => code.charAt(0) + code.slice(1).toLowerCase().replace(/_/g, ' ');

function ReviewPanel({ userId, onClose }) {
  const toast = useToast();
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const [reason, setReason] = useState('');
  const [granted, setGranted] = useState(null); // null = use the requested roles
  const [error, setError] = useState('');

  const {
    data,
    isPending,
    error: loadError,
  } = useQuery({
    queryKey: ['admin-user', userId],
    queryFn: () => getUser(userId),
  });

  const done = (msg) => {
    toast.success(msg);
    qc.invalidateQueries({ queryKey: ['admin-users'] });
    qc.invalidateQueries({ queryKey: ['admin-user', userId] });
    setReason('');
    setError('');
  };
  const failed = (err) => setError(err.message);

  const approve = useMutation({
    mutationFn: (roles) => approveUser(userId, roles),
    onSuccess: () => done('Account approved'),
    onError: failed,
  });
  const reject = useMutation({
    mutationFn: () => rejectUser(userId, reason),
    onSuccess: () => done('Request rejected'),
    onError: failed,
  });
  const revoke = useMutation({
    mutationFn: () => revokeUser(userId, reason),
    onSuccess: () => done('Access revoked'),
    onError: failed,
  });

  if (isPending) return <Spinner className="h-6 w-6 text-navy-800" label="Loading user" />;
  if (loadError) return <p role="alert">{loadError.message}</p>;

  const u = data.data.user;
  const p = u.profile || {};
  const isFacultyPending = u.status === 'PENDING' && u.accountType === 'FACULTY';
  const selected = granted ?? u.pendingRoles;
  const toggle = (role) =>
    setGranted(selected.includes(role) ? selected.filter((r) => r !== role) : [...selected, role]);

  return (
    <Card
      title={`Review: ${u.fullName}`}
      actions={
        <button type="button" onClick={onClose} className="text-sm text-slate-600 hover:underline">
          Close
        </button>
      }
    >
      <dl className="mb-4 grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div>
          <dt className="inline font-medium">Email: </dt>
          <dd className="inline">{u.email}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Type: </dt>
          <dd className="inline">{label(u.accountType)}</dd>
        </div>
        <div>
          <dt className="inline font-medium">Status: </dt>
          <dd className="inline">
            <StatusBadge status={u.status} />
          </dd>
        </div>
        {u.accountType === 'STUDENT' && (
          <div>
            <dt className="inline font-medium">Roll / batch: </dt>
            <dd className="inline">
              {p.rollNo} / {p.batchNo}
            </dd>
          </div>
        )}
        {u.accountType === 'FACULTY' && (
          <div>
            <dt className="inline font-medium">Designation: </dt>
            <dd className="inline">{p.designation}</dd>
          </div>
        )}
        {u.accountType === 'ADMIN' && (
          <>
            <div>
              <dt className="inline font-medium">Office: </dt>
              <dd className="inline">{p.office}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="inline font-medium">Justification: </dt>
              <dd className="inline">{p.justification}</dd>
            </div>
          </>
        )}
        <div>
          <dt className="inline font-medium">Approved roles: </dt>
          <dd className="inline">{u.roles.length ? u.roles.map(label).join(', ') : 'None'}</dd>
        </div>
        {u.statusReason && (
          <div className="sm:col-span-2">
            <dt className="inline font-medium">Reason: </dt>
            <dd className="inline">{u.statusReason}</dd>
          </div>
        )}
      </dl>

      {error && (
        <p role="alert" className="mb-3 rounded-md bg-red-100 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {u.status === 'PENDING' && (
        <div className="flex flex-col gap-4">
          {isFacultyPending && (
            <fieldset className="flex flex-wrap items-center gap-4 text-sm">
              <legend className="mb-1 text-xs font-medium text-slate-700">
                Roles to grant (requested: {u.pendingRoles.map(label).join(' + ')})
              </legend>
              {['SUPERVISOR', 'EXAMINER'].map((role) => (
                <label key={role} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.includes(role)}
                    onChange={() => toggle(role)}
                  />
                  {label(role)}
                </label>
              ))}
            </fieldset>
          )}
          <Button
            loading={approve.isPending}
            disabled={isFacultyPending && selected.length === 0}
            onClick={() => approve.mutate(isFacultyPending ? selected : undefined)}
          >
            Approve
          </Button>
          <FormField label="Rejection reason" helper="Shown to the applicant after sign-in.">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <Button
            variant="danger"
            loading={reject.isPending}
            disabled={reason.trim().length < 5}
            onClick={() => reject.mutate()}
          >
            Reject request
          </Button>
        </div>
      )}

      {u.status === 'ACTIVE' && u.id !== me.id && u.accountType !== 'STUDENT' && (
        <div className="flex flex-col gap-3">
          <FormField label="Reason for revoking access">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} />
          </FormField>
          <Button
            variant="danger"
            loading={revoke.isPending}
            disabled={reason.trim().length < 5}
            onClick={() => revoke.mutate()}
          >
            Revoke access
          </Button>
        </div>
      )}
    </Card>
  );
}

// Users & Approvals (Blueprint C.14 / F-03).
export default function AdminUsersPage() {
  const [filters, setFilters] = useState({ status: 'PENDING', accountType: '', q: '', page: 1 });
  const [selectedId, setSelectedId] = useState(null);
  const set = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value, page: 1 }));

  const { data, isPending, error } = useQuery({
    queryKey: ['admin-users', filters],
    queryFn: () => listUsers(filters),
  });

  const columns = [
    { key: 'fullName', header: 'Name' },
    { key: 'email', header: 'Email' },
    { key: 'accountType', header: 'Type', render: (u) => label(u.accountType) },
    {
      key: 'roles',
      header: 'Roles',
      render: (u) => {
        const shown = u.status === 'PENDING' ? u.pendingRoles : u.roles;
        return shown.length ? shown.map(label).join(', ') : '-';
      },
    },
    { key: 'status', header: 'Status', render: (u) => <StatusBadge status={u.status} /> },
    {
      key: 'action',
      header: '',
      render: (u) => (
        <button
          type="button"
          className="text-sm font-semibold text-brand-info hover:underline"
          onClick={() => setSelectedId(u.id)}
          aria-label={`Review ${u.fullName}`}
        >
          Review
        </button>
      ),
    },
  ];

  const meta = data && data.meta;
  const lastPage = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <>
      <h1>Users &amp; Approvals</h1>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <FormField label="Status">
          <Select value={filters.status} onChange={set('status')}>
            <option value="">All</option>
            <option value="PENDING">Pending</option>
            <option value="ACTIVE">Active</option>
            <option value="REJECTED">Rejected</option>
            <option value="SUSPENDED">Suspended</option>
          </Select>
        </FormField>
        <FormField label="Account type">
          <Select value={filters.accountType} onChange={set('accountType')}>
            <option value="">All</option>
            <option value="STUDENT">Student</option>
            <option value="FACULTY">Faculty</option>
            <option value="ADMIN">IIT Admin</option>
          </Select>
        </FormField>
        <FormField label="Search name or email">
          <Input value={filters.q} onChange={set('q')} />
        </FormField>
      </div>

      {error ? (
        <p role="alert" className="rounded-md bg-red-100 p-3 text-sm text-red-800">
          {error.message}
        </p>
      ) : (
        <DataTable
          caption="Users"
          columns={columns}
          rows={data ? data.data : []}
          loading={isPending}
          emptyTitle="No users match these filters"
          emptyMessage="Change the filters to see other accounts."
        />
      )}

      {meta && meta.total > meta.pageSize && (
        <div className="flex items-center justify-between text-sm">
          <Button
            variant="secondary"
            disabled={filters.page <= 1}
            onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
          >
            Previous
          </Button>
          <span>
            Page {meta.page} of {lastPage}
          </span>
          <Button
            variant="secondary"
            disabled={filters.page >= lastPage}
            onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
          >
            Next
          </Button>
        </div>
      )}

      {selectedId && (
        <ReviewPanel key={selectedId} userId={selectedId} onClose={() => setSelectedId(null)} />
      )}
    </>
  );
}
