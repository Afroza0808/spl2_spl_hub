import { cn } from '../../utils/cn.js';

// White surface, 1px slate border, 6px radius, minimal shadow (Blueprint G.1).
export default function Card({ title, actions, children, className }) {
  return (
    <section className={cn('rounded-md border border-slate-300 bg-white p-4 shadow-sm', className)}>
      {(title || actions) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          {title && <h3>{title}</h3>}
          {actions}
        </header>
      )}
      {children}
    </section>
  );
}
