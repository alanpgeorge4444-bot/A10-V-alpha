import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { NAVIGATION_ITEMS } from '@/constants';

export const BottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <nav 
      className="fixed bottom-0 left-auto right-auto w-full max-w-[480px] h-[72px] bg-slate-950/85 backdrop-blur-lg border-t border-slate-900/60 flex items-center justify-around px-2 z-40 pb-[env(safe-area-inset-bottom)] select-none"
      role="navigation"
      aria-label="Bottom Navigation"
    >
      {NAVIGATION_ITEMS.map((item) => {
        const isActive = location.pathname === item.path;
        const Icon = item.icon;

        return (
          <button
            key={item.path}
            onClick={() => navigate(item.path)}
            className="flex flex-col items-center justify-center flex-1 h-full gap-1 text-slate-400 active:scale-95 transition-all duration-150 relative group outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 rounded-xl"
            aria-label={`Navigate to ${item.label}`}
            aria-current={isActive ? 'page' : undefined}
          >
            {/* Visual active indicator bar on top of bottom navigation */}
            {isActive && (
              <span className="absolute top-0 w-8 h-[3px] rounded-full bg-emerald-500 shadow-[0_0_10px_#10b981]" />
            )}

            <div className={`p-1 rounded-xl transition-all duration-200 ${
              isActive 
                ? 'text-emerald-500 scale-110 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]' 
                : 'group-hover:text-slate-250 text-slate-400'
            }`}>
              <Icon className="w-[22px] h-[22px]" />
            </div>

            <span className={`text-[10px] tracking-wide font-semibold transition-colors duration-150 ${
              isActive ? 'text-emerald-400 font-extrabold' : 'text-slate-500'
            }`}>
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

export default BottomNav;
