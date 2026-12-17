import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../api/auth.js';
import { Button, FormField, Input } from '../components/ui/index.js';
import { fieldErrors } from '../utils/formErrors.js';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) return setErrors({ confirm: 'Passwords do not match' });
    setErrors({});
    setLoading(true);
    try {
      await resetPassword({ token, password: form.password });
      setDone(true);
    } catch (err) {
      const mapped = fieldErrors(err);
      setErrors({ password: mapped.password });
      setError(mapped.password ? '' : err.message);
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl">Password updated</h1>
        <p role="status" className="text-sm text-slate-700">
          Your password has been changed and you were signed out everywhere.
        </p>
        <Link to="/login" className="text-sm font-semibold text-brand-info hover:underline">
          Sign in
        </Link>
      </div>
    );
  }

  if (!token) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl">Reset link missing</h1>
        <p role="alert" className="text-sm text-slate-700">
          This page needs the link from your reset email.
        </p>
        <Link
          to="/forgot-password"
          className="text-sm font-semibold text-brand-info hover:underline"
        >
          Request a new link
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <h1 className="text-xl">Choose a new password</h1>
      {error && (
        <p role="alert" className="rounded-md bg-red-100 p-3 text-sm text-red-800">
          {error}{' '}
          <Link to="/forgot-password" className="font-semibold underline">
            Request a new link
          </Link>
        </p>
      )}
      <FormField
        label="New password"
        required
        helper="10 to 72 characters with at least one letter and one digit."
        error={errors.password}
      >
        <Input
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
        />
      </FormField>
      <FormField label="Confirm new password" required error={errors.confirm}>
        <Input
          type="password"
          autoComplete="new-password"
          value={form.confirm}
          onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
        />
      </FormField>
      <Button type="submit" loading={loading}>
        Update password
      </Button>
    </form>
  );
}
