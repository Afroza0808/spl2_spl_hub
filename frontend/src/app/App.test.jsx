import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient } from '@tanstack/react-query';
import App from './App.jsx';
import AppProviders from './AppProviders.jsx';

function renderAt(path) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppProviders client={client}>
        <App />
      </AppProviders>
    </MemoryRouter>,
  );
}

const reply = (body, status = 200) =>
  Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
const apiError = (status, code, message, details) =>
  reply({ error: { code, message, details, requestId: 'r1' } }, status);

const user = (over = {}) => ({
  id: 1,
  email: 'u@example.test',
  fullName: 'Test User',
  accountType: 'STUDENT',
  status: 'ACTIVE',
  roles: ['STUDENT'],
  pendingRoles: [],
  permissions: ['team.manage'],
  profile: { rollNo: '1234', batchNo: 16 },
  ...over,
});
const admin = user({
  accountType: 'ADMIN',
  fullName: 'Ada Admin',
  roles: ['ADMIN'],
  permissions: ['account.approve'],
  profile: { office: 'IIT' },
});

// Routes fetch calls by "METHOD /path" to canned replies.
function mockApi(routes) {
  const fetchMock = vi.fn((url, init = {}) => {
    const key = `${init.method || 'GET'} ${String(url).replace('/api/v1', '').split('?')[0]}`;
    const handler = routes[key];
    return handler ? handler(init) : apiError(404, 'ROUTE_NOT_FOUND', `no mock for ${key}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const anonymous = { 'GET /me': () => apiError(401, 'UNAUTHENTICATED', 'Authentication required') };

afterEach(() => vi.unstubAllGlobals());

describe('route protection', () => {
  it('redirects anonymous visitors from "/" and protected pages to the login page', async () => {
    mockApi(anonymous);
    renderAt('/admin/users');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('sends a signed-in student to the profile and shows no admin navigation', async () => {
    mockApi({ 'GET /me': () => reply({ data: { user: user() } }) });
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    const nav = screen.getByRole('navigation', { name: 'Main navigation' });
    expect(nav).not.toHaveTextContent('Users & Approvals');
    expect(nav).not.toHaveTextContent('System Status');
  });

  it('shows "Access denied" when a student opens an admin page directly', async () => {
    mockApi({ 'GET /me': () => reply({ data: { user: user() } }) });
    renderAt('/admin/users');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
  });

  it('confines a PENDING faculty account to the pending-approval page', async () => {
    mockApi({
      'GET /me': () =>
        reply({
          data: {
            user: user({
              accountType: 'FACULTY',
              status: 'PENDING',
              roles: [],
              permissions: [],
              pendingRoles: ['EXAMINER', 'SUPERVISOR'],
            }),
          },
        }),
    });
    renderAt('/profile');
    expect(await screen.findByRole('heading', { name: 'Awaiting approval' })).toBeInTheDocument();
    expect(screen.getByText('Examiner, Supervisor')).toBeInTheDocument();
  });

  it('gives an admin the Users & Approvals page and System Status', async () => {
    mockApi({
      'GET /me': () => reply({ data: { user: admin } }),
      'GET /admin/users': () => reply({ data: [], meta: { page: 1, pageSize: 25, total: 0 } }),
    });
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Users & Approvals' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'System Status' })).toBeInTheDocument();
  });

  it('renders a not-found page for unknown routes when signed in', async () => {
    mockApi({ 'GET /me': () => reply({ data: { user: user() } }) });
    renderAt('/does-not-exist');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});

describe('login', () => {
  it('shows the generic API error and keeps the user on the page', async () => {
    mockApi({
      ...anonymous,
      'POST /auth/login': () => apiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password'),
    });
    renderAt('/login');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/Email/), 'a@b.co');
    await u.type(screen.getByLabelText(/Password/), 'whatever123');
    await u.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('signs in, sends the CSRF header, and lands on the home page', async () => {
    let signedIn = false;
    const fetchMock = mockApi({
      'GET /me': () =>
        signedIn ? reply({ data: { user: user() } }) : apiError(401, 'UNAUTHENTICATED', 'no'),
      'POST /auth/login': () => {
        signedIn = true;
        return reply({ data: { user: user() } });
      },
    });
    renderAt('/login');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/Email/), 'u@example.test');
    await u.type(screen.getByLabelText(/Password/), 'Passw0rd123');
    await u.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    const loginCall = fetchMock.mock.calls.find(([, init]) => init && init.method === 'POST');
    expect(loginCall[1].headers['X-Requested-With']).toBe('spl-hub');
    expect(loginCall[1].credentials).toBe('include');
  });

  it('requires both fields before calling the API', async () => {
    const fetchMock = mockApi(anonymous);
    renderAt('/login');
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([, i]) => i && i.method === 'POST')).toBe(false);
  });
});

describe('registration form', () => {
  it('offers no Admin-by-default and swaps fields per account type; Faculty has the role dropdown', async () => {
    mockApi(anonymous);
    renderAt('/register');
    const u = userEvent.setup();
    expect(await screen.findByLabelText(/Roll number/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Faculty role/)).not.toBeInTheDocument();

    await u.selectOptions(screen.getByLabelText(/Account type/), 'FACULTY');
    const roleSelect = screen.getByLabelText(/Faculty role/);
    expect(screen.queryByLabelText(/Roll number/)).not.toBeInTheDocument();
    expect(Array.from(roleSelect.options).map((o) => o.value)).toEqual([
      '',
      'SUPERVISOR',
      'EXAMINER',
      'BOTH',
    ]);
    expect(screen.getByText(/only records your request/)).toBeInTheDocument();
  });

  it('shows the awaiting-approval confirmation after a faculty registration', async () => {
    const fetchMock = mockApi({
      ...anonymous,
      'POST /auth/register': () =>
        reply(
          {
            data: {
              user: {
                id: 9,
                email: 'f@example.test',
                accountType: 'FACULTY',
                status: 'PENDING',
                requiresApproval: true,
              },
            },
          },
          201,
        ),
    });
    renderAt('/register');
    const u = userEvent.setup();
    await u.selectOptions(await screen.findByLabelText(/Account type/), 'FACULTY');
    await u.type(screen.getByLabelText(/Full name/), 'Dr Faculty');
    await u.type(screen.getByLabelText(/^Email/), 'f@example.test');
    await u.selectOptions(screen.getByLabelText(/Faculty role/), 'BOTH');
    await u.type(screen.getByLabelText(/Designation/), 'Professor');
    await u.type(screen.getByLabelText(/^Password/), 'Passw0rd123');
    await u.type(screen.getByLabelText(/Confirm password/), 'Passw0rd123');
    await u.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: 'Request received' })).toBeInTheDocument();
    const body = JSON.parse(fetchMock.mock.calls.find(([, i]) => i && i.method === 'POST')[1].body);
    expect(body).toMatchObject({ accountType: 'FACULTY', facultyRole: 'BOTH' });
    expect(body.confirmPassword).toBeUndefined();
    expect(body.roles).toBeUndefined();
  });

  it('maps server validation errors onto the fields and checks password confirmation', async () => {
    mockApi({
      ...anonymous,
      'POST /auth/register': () =>
        apiError(400, 'VALIDATION_ERROR', 'Request validation failed', [
          { in: 'body', path: 'rollNo', message: 'Roll number must be 3-12 digits' },
        ]),
    });
    renderAt('/register');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/Full name/), 'Stu Dent');
    await u.type(screen.getByLabelText(/^Email/), 's@example.test');
    await u.type(screen.getByLabelText(/Roll number/), 'ab');
    await u.type(screen.getByLabelText(/Batch/), '16');
    await u.type(screen.getByLabelText(/^Password/), 'Passw0rd123');
    await u.type(screen.getByLabelText(/Confirm password/), 'different');
    await u.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    await u.clear(screen.getByLabelText(/Confirm password/));
    await u.type(screen.getByLabelText(/Confirm password/), 'Passw0rd123');
    await u.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByText('Roll number must be 3-12 digits')).toBeInTheDocument();
  });
});

describe('admin approval page', () => {
  it('lists pending requests and approves the selected faculty member', async () => {
    const pending = {
      id: 5,
      email: 'f@example.test',
      fullName: 'Dr Faculty',
      accountType: 'FACULTY',
      status: 'PENDING',
      roles: [],
      pendingRoles: ['EXAMINER', 'SUPERVISOR'],
    };
    const fetchMock = mockApi({
      'GET /me': () => reply({ data: { user: admin } }),
      'GET /admin/users': () =>
        reply({ data: [pending], meta: { page: 1, pageSize: 25, total: 1 } }),
      'GET /admin/users/5': () =>
        reply({
          data: { user: { ...pending, profile: { designation: 'Professor' }, statusReason: null } },
        }),
      'POST /admin/users/5/approve': () =>
        reply({ data: { user: { ...pending, status: 'ACTIVE' } } }),
    });
    renderAt('/admin/users');
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Review Dr Faculty' }));
    expect(await screen.findByText('Review: Dr Faculty')).toBeInTheDocument();
    await u.click(screen.getByRole('checkbox', { name: 'Examiner' })); // grant Supervisor only
    await u.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => {
      const call = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/approve'));
      expect(JSON.parse(call[1].body)).toEqual({ roles: ['SUPERVISOR'] });
    });
    expect(await screen.findByText('Account approved')).toBeInTheDocument();
  });

  it('requires a reason before a request can be rejected', async () => {
    const pending = {
      id: 6,
      email: 'x@example.test',
      fullName: 'Someone',
      accountType: 'ADMIN',
      status: 'PENDING',
      roles: [],
      pendingRoles: ['ADMIN'],
    };
    mockApi({
      'GET /me': () => reply({ data: { user: admin } }),
      'GET /admin/users': () =>
        reply({ data: [pending], meta: { page: 1, pageSize: 25, total: 1 } }),
      'GET /admin/users/6': () =>
        reply({
          data: { user: { ...pending, profile: { office: 'IIT', justification: 'Need it' } } },
        }),
    });
    renderAt('/admin/users');
    const u = userEvent.setup();
    await u.click(await screen.findByRole('button', { name: 'Review Someone' }));
    const reject = await screen.findByRole('button', { name: 'Reject request' });
    expect(reject).toBeDisabled();
    await u.type(screen.getByLabelText(/Rejection reason/), 'Not eligible');
    expect(reject).toBeEnabled();
  });
});

describe('password reset screens', () => {
  it('forgot-password shows the same neutral message', async () => {
    mockApi({
      ...anonymous,
      'POST /auth/forgot-password': () =>
        reply({ data: { message: 'If an account exists for that email, a link has been sent.' } }),
    });
    renderAt('/forgot-password');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/Email/), 'x@example.test');
    await u.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('status')).toHaveTextContent('If an account exists');
  });

  it('reset-password submits the token from the link and reports an invalid link', async () => {
    const fetchMock = mockApi({
      ...anonymous,
      'POST /auth/reset-password': () =>
        apiError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid, expired or already used'),
    });
    renderAt('/reset-password?token=abc123abc123abc123abc123');
    const u = userEvent.setup();
    await u.type(await screen.findByLabelText(/^New password/), 'Newpass-1234');
    await u.type(screen.getByLabelText(/Confirm new password/), 'Newpass-1234');
    await u.click(screen.getByRole('button', { name: 'Update password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('invalid, expired or already used');
    const body = JSON.parse(fetchMock.mock.calls.find(([, i]) => i && i.method === 'POST')[1].body);
    expect(body.token).toBe('abc123abc123abc123abc123');
  });
});
