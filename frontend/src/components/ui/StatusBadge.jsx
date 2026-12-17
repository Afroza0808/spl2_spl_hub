import { cn } from '../../utils/cn.js';

const VARIANTS = {
  success: 'bg-green-100 text-green-800',
  info: 'bg-blue-100 text-blue-800',
  warning: 'bg-amber-100 text-amber-800',
  danger: 'bg-red-100 text-red-800',
  neutral: 'bg-slate-200 text-slate-700',
  confidential: 'bg-purple-100 text-brand-confidential',
};

// Standard status vocabulary and colours (Blueprint G.7). Extend as phases add statuses.
export const STATUS_VARIANTS = {
  DRAFT: 'neutral',
  ACTIVE: 'success',
  CLOSED: 'neutral',
  PENDING: 'warning',
  APPROVED: 'success',
  REJECTED: 'danger',
  SUSPENDED: 'danger',
  REVOKED: 'neutral',
  SUBMITTED: 'info',
  REVISION_REQUESTED: 'warning',
  PROPOSED: 'info',
  FINAL: 'success',
  ACCEPTED: 'success',
  DECLINED: 'danger',
  EXPIRED: 'neutral',
  CANCELLED: 'neutral',
  OVERDUE: 'danger',
  DONE: 'success',
  PUBLISHED: 'success',
};

const humanize = (s) => s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ');

export default function StatusBadge({ status, variant, children }) {
  const resolved = variant || STATUS_VARIANTS[status] || 'neutral';
  return (
    <span
      data-variant={resolved}
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold',
        VARIANTS[resolved],
      )}
    >
      {children ?? (status ? humanize(status) : '')}
    </span>
  );
}
