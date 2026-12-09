export function CardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-28 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 animate-pulse"
        >
          <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-800 rounded mb-4" />
          <div className="h-7 w-32 bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6 }) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 animate-pulse">
      <div className="h-9 bg-slate-100 dark:bg-slate-800 rounded-xl" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-11 bg-slate-100/80 dark:bg-slate-800/60 rounded-xl" />
      ))}
    </div>
  );
}
