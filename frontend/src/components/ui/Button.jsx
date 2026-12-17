import { cn } from '../../utils/cn.js';
import Spinner from './Spinner.jsx';

const VARIANTS = {
  primary: 'bg-navy-800 text-white hover:bg-navy-800/90 focus-visible:ring-navy-800',
  secondary:
    'border border-navy-800 bg-white text-navy-800 hover:bg-navy-100 focus-visible:ring-navy-800',
  danger: 'bg-brand-danger text-white hover:bg-brand-danger/90 focus-visible:ring-brand-danger',
  link: 'px-0 text-brand-info hover:underline focus-visible:ring-brand-info',
};

// One primary button per view (Blueprint G.6). `loading` disables the button and shows a spinner.
export default function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  type = 'button',
  className,
  children,
  ...rest
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold',
        'transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-60',
        VARIANTS[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}
