import { Navigate, Route, Routes } from 'react-router-dom';
import AppShell from './layouts/AppShell.jsx';
import AuthLayout from './layouts/AuthLayout.jsx';
import { GuestOnly, RequireAuth, RequirePermission } from '../auth/guards.jsx';
import { homePathFor, useAuth } from '../auth/AuthContext.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import ForgotPasswordPage from '../pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from '../pages/ResetPasswordPage.jsx';
import PendingApprovalPage from '../pages/PendingApprovalPage.jsx';
import ProfilePage from '../pages/ProfilePage.jsx';
import AdminUsersPage from '../pages/AdminUsersPage.jsx';
import SystemStatusPage from '../pages/SystemStatusPage.jsx';
import NotFoundPage from '../pages/NotFoundPage.jsx';
import UiKitPage from '../pages/UiKitPage.jsx';

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={homePathFor(user)} replace />;
}

// Phase 2 routes (Blueprint B.3). Later phases add /dashboard (Phase 4) and /modules/:moduleId/...
export default function App() {
  return (
    <Routes>
      {/* Public auth screens */}
      <Route element={<GuestOnly />}>
        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        </Route>
      </Route>
      <Route element={<AuthLayout />}>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Signed-in but not yet approved */}
      <Route element={<RequireAuth allowPending />}>
        <Route element={<AuthLayout />}>
          <Route path="/pending-approval" element={<PendingApprovalPage />} />
        </Route>
      </Route>

      {/* Approved accounts */}
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route index element={<HomeRedirect />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route element={<RequirePermission permission="account.approve" />}>
            <Route path="/admin/users" element={<AdminUsersPage />} />
            <Route path="/system-status" element={<SystemStatusPage />} />
          </Route>
          {import.meta.env.DEV && <Route path="/dev/ui-kit" element={<UiKitPage />} />}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
