import React, { useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Database, LogOut } from 'lucide-react';
import { ROUTES } from '@/constants';

export const AdminLayout: React.FC = () => {
  const location = useLocation();

  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Admin layout mounted');
    }
  }, [isDev]);

  const navItems = [
    {
      path: ROUTES.ADMIN_DASHBOARD,
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      path: ROUTES.ADMIN_CARDS,
      label: 'Cards Catalog',
      icon: Database,
    },
  ];

  return (
    <div className="w-full h-full flex flex-col bg-slate-950 text-slate-100 overflow-hidden">
      {/* Admin Panel Header */}
      <header className="h-14 border-b border-indigo-950/60 bg-slate-900/40 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />
          <span className="text-[11px] font-mono font-black tracking-wider uppercase text-indigo-400">
            A10 Admin Console
          </span>
        </div>
        <Link 
          to={ROUTES.HOME}
          className="h-8 px-3 rounded-lg border border-slate-800 hover:bg-slate-800 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5 transition-colors"
        >
          <LogOut size={12} />
          <span>Exit</span>
        </Link>
      </header>

      {/* Admin Sub-navigation Tab Strip */}
      <nav className="h-11 bg-slate-950 border-b border-slate-900 px-4 flex items-center gap-2 shrink-0">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          const Icon = item.icon;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`h-8 px-3 rounded-lg flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider transition-all select-none ${
                isActive 
                  ? 'bg-indigo-950/40 border border-indigo-800/40 text-indigo-300' 
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <Icon size={13} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Scrollable Panel Content Area */}
      <main className="flex-1 overflow-y-auto px-4 py-5 scrollbar-none overscroll-contain select-none">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
