import { Building2 } from 'lucide-react';

export default function Logo({ light = false, collapsed = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-9 h-9 rounded-xl bg-emerald-500 flex items-center justify-center shadow-md shadow-emerald-500/25 shrink-0">
        <Building2 className="w-5 h-5 text-white" />
      </div>
      {!collapsed && (
        <div className="leading-tight">
          <span className={`text-lg font-bold tracking-tight ${light ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
            Rent<span className="text-emerald-500">Ease</span>
          </span>
          <p className={`text-[10px] font-medium tracking-wide uppercase ${light ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
            Property DBMS
          </p>
        </div>
      )}
    </div>
  );
}
