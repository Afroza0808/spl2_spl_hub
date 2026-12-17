import { useState } from 'react';
import {
  Button,
  Card,
  DataTable,
  FormField,
  Input,
  StatusBadge,
  STATUS_VARIANTS,
  useToast,
} from '../components/ui/index.js';

const SWATCHES = [
  ['navy-800', 'bg-navy-800 text-white'],
  ['navy-100', 'bg-navy-100 text-navy-800'],
  ['teal-700', 'bg-teal-700 text-white'],
  ['amber-600', 'bg-amber-600 text-white'],
  ['brand-info', 'bg-brand-info text-white'],
  ['brand-danger', 'bg-brand-danger text-white'],
  ['brand-confidential', 'bg-brand-confidential text-white'],
];

const SAMPLE_ROWS = [
  { id: 1, module: 'SPL-1', batch: 17, status: 'ACTIVE' },
  { id: 2, module: 'SPL-2', batch: 17, status: 'DRAFT' },
  { id: 3, module: 'SPL-1', batch: 16, status: 'CLOSED' },
];

// Developer-only page (development builds): visual check of tokens and the Phase 1 UI kit.
export default function UiKitPage() {
  const toast = useToast();
  const [value, setValue] = useState('');
  const showError = value.length > 0 && value.length < 3;

  return (
    <>
      <div>
        <h1>UI Kit</h1>
        <p className="mt-1 text-slate-500">
          Design tokens and reusable components (Blueprint section G). Development only.
        </p>
      </div>

      <Card title="Colour tokens">
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map(([name, cls]) => (
            <span key={name} className={`rounded px-3 py-2 text-xs font-medium ${cls}`}>
              {name}
            </span>
          ))}
        </div>
      </Card>

      <Card title="Buttons">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="danger">Danger</Button>
          <Button variant="link">Link</Button>
          <Button loading>Loading</Button>
          <Button disabled>Disabled</Button>
        </div>
      </Card>

      <Card title="Form field">
        <div className="max-w-sm">
          <FormField
            label="Full name"
            required
            helper="Type fewer than 3 characters to see the error state."
            error={showError ? 'Name is too short' : undefined}
          >
            <Input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="Your name"
            />
          </FormField>
        </div>
      </Card>

      <Card title="Status badges">
        <div className="flex flex-wrap gap-2">
          {Object.keys(STATUS_VARIANTS).map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
          <StatusBadge variant="confidential">Faculty only</StatusBadge>
        </div>
      </Card>

      <Card title="Data table">
        <DataTable
          caption="Sample modules"
          columns={[
            { key: 'module', header: 'Module' },
            { key: 'batch', header: 'Batch' },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
          ]}
          rows={SAMPLE_ROWS}
        />
      </Card>

      <Card title="Toasts">
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => toast.success('Saved successfully')}>
            Success
          </Button>
          <Button variant="secondary" onClick={() => toast.info('Registration closes in 3 days')}>
            Info
          </Button>
          <Button
            variant="secondary"
            onClick={() => toast.error('Could not save. Please try again.')}
          >
            Error (stays)
          </Button>
        </div>
      </Card>
    </>
  );
}
