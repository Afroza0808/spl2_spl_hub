import { request } from './http.js';

export async function getSystemStatus() {
  const payload = await request('/system/status');
  return payload.data;
}
