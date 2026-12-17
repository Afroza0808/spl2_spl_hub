// Navigation registry. Later phases add items here (and the workspace registry for
// module-level items, Blueprint C.8). Items unavailable to a user are removed, not greyed out.
export const GLOBAL_NAV = [
  { label: 'My Profile', to: '/profile', group: null },
  {
    label: 'Users & Approvals',
    to: '/admin/users',
    group: 'Administration',
    permission: 'account.approve',
  },
  {
    label: 'System Status',
    to: '/system-status',
    group: 'Administration',
    permission: 'account.approve',
  },
  // Later phases add: Module Dashboard (Phase 4), Project Ideas and Notifications (Phase 10).
  { label: 'UI Kit', to: '/dev/ui-kit', group: 'Developer', devOnly: true },
];

export function visibleNav(user) {
  const granted = new Set((user && user.permissions) || []);
  return GLOBAL_NAV.filter(
    (item) =>
      (!item.devOnly || import.meta.env.DEV) && (!item.permission || granted.has(item.permission)),
  );
}

export function titleForPath(pathname) {
  const match = GLOBAL_NAV.find(
    (item) => pathname === item.to || pathname.startsWith(`${item.to}/`),
  );
  return match ? match.label : 'SPL Hub';
}
