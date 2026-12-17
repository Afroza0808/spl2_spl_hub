import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { cn } from '../../utils/cn.js';

const ToastContext = createContext(null);

const STYLES = {
  success: 'border-teal-700 bg-white text-slate-900',
  info: 'border-brand-info bg-white text-slate-900',
  error: 'border-brand-danger bg-white text-slate-900',
};

// Bottom-right toasts. Success / info dismiss after 4s; errors stay until dismissed (Blueprint G.8).
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id) => setToasts((all) => all.filter((t) => t.id !== id)), []);

  const push = useCallback(
    (type, message) => {
      const id = nextId.current++;
      setToasts((all) => [...all, { id, type, message }]);
      if (type !== 'error') setTimeout(() => dismiss(id), 4000);
      return id;
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (m) => push('success', m),
      info: (m) => push('info', m),
      error: (m) => push('error', m),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="fixed bottom-4 right-4 z-50 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={cn(
              'flex items-start justify-between gap-3 rounded-md border-l-4 p-3 text-sm shadow-lg',
              STYLES[t.type],
            )}
          >
            <span>{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss notification"
              className="text-slate-500 hover:text-slate-900"
            >
              &times;
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
