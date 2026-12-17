import { request } from './http.js';

export const register = (payload) => request('/auth/register', { method: 'POST', body: payload });
export const login = (payload) => request('/auth/login', { method: 'POST', body: payload });
export const logout = () => request('/auth/logout', { method: 'POST', body: {} });
export const getMe = () => request('/me');
export const forgotPassword = (email) =>
  request('/auth/forgot-password', { method: 'POST', body: { email } });
export const resetPassword = (payload) =>
  request('/auth/reset-password', { method: 'POST', body: payload });
