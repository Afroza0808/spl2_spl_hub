import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../api/auth.js';
import { Button, FormField, Input, Select, StatusBadge, Textarea } from '../components/ui/index.js';
import { fieldErrors } from '../utils/formErrors.js';

const COMMON = { fullName: '', email: '', phone: '', password: '', confirmPassword: '' };
const EXTRA = {
  STUDENT: { rollNo: '', batchNo: '' },
  FACULTY: { facultyRole: '', designation: '' },
  ADMIN: { office: '', justification: '' },
};
const TYPE_LABELS = { STUDENT: 'Student', FACULTY: 'Faculty', ADMIN: 'IIT Admin' };

const blank = (type) => ({ ...COMMON, ...EXTRA[type] });

export default function RegisterPage() {
  const navigate = useNavigate();
  const [accountType, setAccountType] = useState('STUDENT');
  const [form, setForm] = useState(blank('STUDENT'));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Changing the account type resets the type-specific fields (Blueprint F-01 edge case).
  function changeType(e) {
    const type = e.target.value;
    setAccountType(type);
    setForm((f) => ({ ...blank(type), fullName: f.fullName, email: f.email, phone: f.phone }));
    setErrors({});
    setFormError('');
  }

  function clientValidate() {
    const next = {};
    if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match';
    return next;
  }

  function payload() {
    const { confirmPassword: _ignored, ...rest } = form;
    const body = { accountType, ...rest };
    if (!body.phone) delete body.phone;
    if (accountType === 'STUDENT') body.batchNo = Number(body.batchNo);
    return body;
  }

  async function onSubmit(e) {
    e.preventDefault();
    setFormError('');
    const local = clientValidate();
    setErrors(local);
    if (Object.keys(local).length) return;
    setLoading(true);
    try {
      const { data } = await register(payload());
      if (data.user.requiresApproval) {
        setSubmitted(data.user);
      } else {
        navigate('/login', {
          replace: true,
          state: { notice: 'Account created. Sign in with your email and password.' },
        });
      }
    } catch (err) {
      const mapped = fieldErrors(err);
      setErrors(mapped);
      setFormError(
        Object.keys(mapped).length ? 'Please correct the highlighted fields.' : err.message,
      );
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-xl">Request received</h1>
        <p className="text-sm text-slate-700">
          Your {TYPE_LABELS[submitted.accountType]} account request for{' '}
          <strong>{submitted.email}</strong> is <StatusBadge status="PENDING" />. Access starts only
          after an IIT Admin approves it. You can sign in to check the status.
        </p>
        <Link to="/login" className="text-sm font-semibold text-brand-info hover:underline">
          Go to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <h1 className="text-xl">Create an account</h1>
      {formError && (
        <p role="alert" className="rounded-md bg-red-100 p-3 text-sm text-red-800">
          {formError}
        </p>
      )}

      <FormField label="Account type" required>
        <Select value={accountType} onChange={changeType}>
          <option value="STUDENT">Student</option>
          <option value="FACULTY">Faculty</option>
          <option value="ADMIN">IIT Admin</option>
        </Select>
      </FormField>
      {accountType !== 'STUDENT' && (
        <p className="rounded-md bg-amber-100 p-3 text-xs text-amber-800">
          {TYPE_LABELS[accountType]} accounts need approval by an IIT Admin. Choosing a role here
          only records your request; no access is granted until it is approved.
        </p>
      )}

      <FormField label="Full name" required error={errors.fullName}>
        <Input autoComplete="name" value={form.fullName} onChange={set('fullName')} />
      </FormField>
      <FormField label="Email" required error={errors.email}>
        <Input type="email" autoComplete="email" value={form.email} onChange={set('email')} />
      </FormField>

      {accountType === 'STUDENT' && (
        <>
          <FormField label="Roll number" required error={errors.rollNo}>
            <Input inputMode="numeric" value={form.rollNo} onChange={set('rollNo')} />
          </FormField>
          <FormField label="Batch" required error={errors.batchNo}>
            <Input inputMode="numeric" value={form.batchNo} onChange={set('batchNo')} />
          </FormField>
        </>
      )}

      {accountType === 'FACULTY' && (
        <>
          <FormField label="Faculty role" required error={errors.facultyRole}>
            <Select value={form.facultyRole} onChange={set('facultyRole')}>
              <option value="">Select a role</option>
              <option value="SUPERVISOR">Supervisor</option>
              <option value="EXAMINER">Examiner</option>
              <option value="BOTH">Both (Supervisor and Examiner)</option>
            </Select>
          </FormField>
          <FormField label="Designation" required error={errors.designation}>
            <Input value={form.designation} onChange={set('designation')} />
          </FormField>
        </>
      )}

      {accountType === 'ADMIN' && (
        <>
          <FormField label="Office" required error={errors.office}>
            <Input value={form.office} onChange={set('office')} />
          </FormField>
          <FormField
            label="Justification"
            required
            helper="Why do you need Admin access?"
            error={errors.justification}
          >
            <Textarea value={form.justification} onChange={set('justification')} />
          </FormField>
        </>
      )}

      <FormField label="Phone" error={errors.phone}>
        <Input type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} />
      </FormField>
      <FormField
        label="Password"
        required
        helper="10 to 72 characters with at least one letter and one digit."
        error={errors.password}
      >
        <Input
          type="password"
          autoComplete="new-password"
          value={form.password}
          onChange={set('password')}
        />
      </FormField>
      <FormField label="Confirm password" required error={errors.confirmPassword}>
        <Input
          type="password"
          autoComplete="new-password"
          value={form.confirmPassword}
          onChange={set('confirmPassword')}
        />
      </FormField>

      <Button type="submit" loading={loading}>
        Create account
      </Button>
      <p className="text-center text-sm">
        Already registered?{' '}
        <Link to="/login" className="text-brand-info hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
