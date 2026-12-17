import { useState } from 'react';
import { Link } from 'react-router-dom';
import { forgotPassword } from '../api/auth.js';
import { Button, FormField, Input } from '../components/ui/index.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function onSubmit(e) {
    e.preventDefault();
    setError('');
    if (!email.trim()) return setError('Enter your email address');
    setLoading(true);
    try {
      const { data } = await forgotPassword(email.trim());
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (message) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl">Check your email</h1>
        <p role="status" className="text-sm text-slate-700">
          {message} The link expires in 30 minutes and works once.
        </p>
        <Link to="/login" className="text-sm font-semibold text-brand-info hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <h1 className="text-xl">Forgot your password?</h1>
      <p className="text-sm text-slate-600">
        Enter your account email and we will send you a link to choose a new password.
      </p>
      {error && (
        <p role="alert" className="rounded-md bg-red-100 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      <FormField label="Email" required>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </FormField>
      <Button type="submit" loading={loading}>
        Send reset link
      </Button>
      <Link to="/login" className="text-center text-sm text-brand-info hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}
