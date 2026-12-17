import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as authApi from '../api/auth.js';

const AuthContext = createContext(null);

// status: 'loading' (checking the session) | 'authenticated' | 'anonymous'.
// The browser only holds an HTTP-only session cookie, so the user is always loaded from GET /me.
export function AuthProvider({ children }) {
  const [state, setState] = useState({ status: 'loading', user: null, loggedOut: false });

  const refresh = useCallback(async () => {
    try {
      const { data } = await authApi.getMe();
      setState({ status: 'authenticated', user: data.user, loggedOut: false });
      return data.user;
    } catch {
      setState({ status: 'anonymous', user: null, loggedOut: false });
      return null;
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const login = useCallback(async (credentials) => {
    const { data } = await authApi.login(credentials);
    setState({ status: 'authenticated', user: data.user, loggedOut: false });
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } finally {
      // loggedOut: the next sign-in must not be sent back to the previous user's page.
      setState({ status: 'anonymous', user: null, loggedOut: true });
    }
  }, []);

  const value = useMemo(
    () => ({ ...state, login, logout, refresh }),
    [state, login, logout, refresh],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

export const hasPermission = (user, code) => Boolean(user && user.permissions.includes(code));

// Where a signed-in user lands.
export function homePathFor(user) {
  if (!user) return '/login';
  if (user.status === 'PENDING') return '/pending-approval';
  if (hasPermission(user, 'account.approve')) return '/admin/users';
  return '/profile';
}
