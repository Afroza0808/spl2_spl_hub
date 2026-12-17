import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button, FormField, Input } from '../components/ui/index.js';
import { homePathFor, useAuth } from '../auth/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const notice = location.state && location.state.notice;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!form.email.trim()) next.email = 'Enter your email address';
    if (!form.password) next.password = 'Enter your password';
    setErrors(next);
    setError('');
    if (Object.keys(next).length) return;
    setLoading(true);
    try {
      const user = await login({ email: form.email.trim(), password: form.password });
      const from = location.state && location.state.from && location.state.from.pathname;
      navigate(user.status === 'PENDING' ? homePathFor(user) : from || homePathFor(user), {
        replace: true,
      });
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <h1 className="text-xl">Sign in</h1>
      {notice && (
        <p role="status" className="rounded-md bg-green-100 p-3 text-sm text-green-800">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-md bg-red-100 p-3 text-sm text-red-800">
          {error}
        </p>
      )}
      <FormField label="Email" required error={errors.email}>
        <Input type="email" autoComplete="username" value={form.email} onChange={set('email')} />
      </FormField>
      <FormField label="Password" required error={errors.password}>
        <Input
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={set('password')}
        />
      </FormField>
      <Button type="submit" loading={loading}>
        Sign in
      </Button>
      <div className="flex justify-between text-sm">
        <Link to="/forgot-password" className="text-brand-info hover:underline">
          Forgot password?
        </Link>
        <Link to="/register" className="text-brand-info hover:underline">
          Create an account
        </Link>
      </div>
    </form>
  );
}
