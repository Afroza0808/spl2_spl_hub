import { request } from './http.js';

export function listUsers({ status, accountType, q, page = 1, pageSize = 25 } = {}) {
  const params = new URLSearchParams({ page, pageSize });
  if (status) params.set('status', status);
  if (accountType) params.set('accountType', accountType);
  if (q) params.set('q', q);
  return request(`/admin/users?${params.toString()}`);
}
export const getUser = (id) => request(`/admin/users/${id}`);
export const approveUser = (id, roles) =>
  request(`/admin/users/${id}/approve`, { method: 'POST', body: roles ? { roles } : {} });
export const rejectUser = (id, reason) =>
  request(`/admin/users/${id}/reject`, { method: 'POST', body: { reason } });
export const revokeUser = (id, reason) =>
  request(`/admin/users/${id}/revoke`, { method: 'POST', body: { reason } });
