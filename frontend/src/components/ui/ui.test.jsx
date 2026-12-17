import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Button, DataTable, FormField, Input, StatusBadge } from './index.js';

describe('UI kit', () => {
  it('Button is disabled and busy while loading', () => {
    render(<Button loading>Save</Button>);
    const btn = screen.getByRole('button', { name: /save/i });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
  });

  it('StatusBadge maps domain statuses to the standard colours', () => {
    render(
      <>
        <StatusBadge status="APPROVED" />
        <StatusBadge status="REVISION_REQUESTED" />
      </>,
    );
    expect(screen.getByText('Approved')).toHaveAttribute('data-variant', 'success');
    expect(screen.getByText('Revision requested')).toHaveAttribute('data-variant', 'warning');
  });

  it('FormField links label, input and error message', () => {
    render(
      <FormField label="Email" required error="Email is invalid">
        <Input />
      </FormField>,
    );
    const input = screen.getByLabelText(/email/i);
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Email is invalid');
  });

  it('DataTable shows rows, an empty state and loading skeletons', () => {
    const columns = [{ key: 'name', header: 'Name' }];
    const { rerender } = render(<DataTable columns={columns} rows={[{ id: 1, name: 'Alpha' }]} />);
    expect(screen.getByText('Alpha')).toBeInTheDocument();

    rerender(<DataTable columns={columns} rows={[]} emptyTitle="No rows" />);
    expect(screen.getByText('No rows')).toBeInTheDocument();

    rerender(<DataTable columns={columns} rows={[]} loading />);
    expect(screen.getAllByTestId('skeleton-row')).toHaveLength(3);
  });
});
