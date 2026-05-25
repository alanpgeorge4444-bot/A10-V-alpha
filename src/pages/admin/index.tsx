import React, { useEffect } from 'react';
import { useUserStore } from '@/stores/useUserStore';
import { ShieldCheck, Server, Cpu, Database, Activity } from 'lucide-react';

export const AdminDashboard: React.FC = () => {
  const profile = useUserStore((state) => state.profile);

  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Admin route accessed');
      if (profile?.role === 'admin') {
        console.log('[DEV-DIAGNOSTIC] Admin role verified', { username: profile.username });
      }
    }
  }, [profile, isDev]);

  const stats = [
    { label: 'Environment', value: isDev ? 'Development' : 'Production', icon: Cpu },
    { label: 'Database Status', value: 'Connected (PostgreSQL)', icon: Database },
    { label: 'API Connection', value: 'Healthy (RPC)', icon: Server },
    { label: 'System Latency', value: 'Normal', icon: Activity },
  ];

  return (
    <div className="flex flex-col gap-5 page-fade-in">
      {/* Verification Badge & User Banner */}
      <div className="p-4 rounded-xl border border-indigo-950/80 bg-slate-900/20 backdrop-blur-sm flex items-start gap-4">
        <div className="w-10 h-10 rounded-lg bg-indigo-950/60 border border-indigo-800/40 flex items-center justify-center text-indigo-400 shrink-0">
          <ShieldCheck size={22} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-400">
            Security Status
          </div>
          <div className="text-sm font-black text-slate-100 mt-0.5 truncate">
            Admin Session Verified
          </div>
          <div className="text-[10px] font-medium text-slate-500 mt-1">
            Logged in as: <span className="text-slate-300 font-mono font-semibold">@{profile?.username || 'admin'}</span>
          </div>
        </div>
      </div>

      {/* System Parameters List */}
      <div className="flex flex-col gap-2.5">
        <h3 className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-slate-500 px-1">
          System Overview
        </h3>
        <div className="grid grid-cols-1 gap-2">
          {stats.map((stat, i) => {
            const Icon = stat.icon;
            return (
              <div 
                key={i}
                className="p-3 rounded-lg bg-slate-900/30 border border-slate-900/60 flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <Icon size={14} className="text-slate-500" />
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {stat.label}
                  </span>
                </div>
                <span className="text-[10px] font-mono font-bold text-slate-200">
                  {stat.value}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Modules Placeholder */}
      <div className="p-5 rounded-xl border border-dashed border-slate-900 bg-slate-950 flex flex-col items-center justify-center text-center gap-2 mt-4">
        <span className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-slate-500">
          Future Modules
        </span>
        <p className="text-[10px] text-slate-600 max-w-[200px]">
          Card CRUD operations, asset uploads, and database synchronization functions will deploy here.
        </p>
      </div>
    </div>
  );
};

export default AdminDashboard;
