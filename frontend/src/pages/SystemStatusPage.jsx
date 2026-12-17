import { useQuery } from '@tanstack/react-query';
import { getSystemStatus } from '../api/system.js';
import { Card, Spinner, StatusBadge } from '../components/ui/index.js';

function ConnectionRow({ label, ok, detail }) {
  return (
    <li className="flex items-center justify-between gap-3 border-b border-slate-200 py-2 last:border-0">
      <span className="font-medium text-slate-700">{label}</span>
      <span className="flex items-center gap-2 text-xs text-slate-500">
        {detail}
        <StatusBadge variant={ok ? 'success' : 'danger'}>
          {ok ? 'Connected' : 'Unavailable'}
        </StatusBadge>
      </span>
    </li>
  );
}

function SystemStatusCard() {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: ['system-status'],
    queryFn: getSystemStatus,
  });

  return (
    <Card
      title="System connection"
      actions={
        <button
          type="button"
          onClick={() => refetch()}
          className="text-xs text-brand-info hover:underline"
        >
          Refresh
        </button>
      }
    >
      {isPending && (
        <p className="flex items-center gap-2 text-slate-500">
          <Spinner /> Checking API and database...
        </p>
      )}

      {error && (
        <div role="alert" className="flex flex-col gap-2">
          <ConnectionRow label="API" ok={false} detail={error.code} />
          <p className="text-xs text-slate-600">{error.message}</p>
          <p className="text-xs text-slate-500">
            Start the backend with <code className="rounded bg-slate-100 px-1">npm run dev</code>{' '}
            and make sure MySQL is running and migrated (
            <code className="rounded bg-slate-100 px-1">npm run db:setup</code> in /backend).
          </p>
        </div>
      )}

      {data && (
        <ul>
          <ConnectionRow label="API" ok detail={`v${data.apiVersion} - ${data.environment}`} />
          <ConnectionRow
            label="MySQL"
            ok={data.database.connected}
            detail={`${data.database.name} - ${data.database.serverVersion}`}
          />
          <ConnectionRow
            label="Database foundation"
            ok={Boolean(data.foundation?.migrated)}
            detail={
              data.foundation?.migrated
                ? `${data.foundation.roles} roles, ${data.foundation.permissions} permissions`
                : 'run npm run db:setup'
            }
          />
        </ul>
      )}
    </Card>
  );
}

// Phase 1 verification page: proves browser -> API -> MySQL connectivity.
// Dashboards and module workspaces belong to later phases (Blueprint J.5).
export default function SystemStatusPage() {
  return (
    <>
      <div>
        <h1>System Status</h1>
        <p className="mt-1 text-slate-500">
          Live check of the frontend, API and database connection.
        </p>
      </div>
      <SystemStatusCard />
    </>
  );
}
