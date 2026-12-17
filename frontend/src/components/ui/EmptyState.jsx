export default function EmptyState({ title, message, action }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      {message && <p className="max-w-md text-xs text-slate-500">{message}</p>}
      {action}
    </div>
  );
}
