import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Coins, User as UserIcon, Bell, ChevronLeft, Ticket } from 'lucide-react';
import { useUserStore, getXpNeededForLevel } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import { ROUTE_CONFIGS, ROUTES } from '@/constants';

export const AppHeader: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const showToast = useUiStore((state) => state.showToast);
  const location = useLocation();
  const navigate = useNavigate();

  // Match route paths supporting parameterized parameter matching
  const currentRoute = Object.values(ROUTE_CONFIGS).find((cfg) => {
    if (cfg.path.includes(':')) {
      const basePattern = cfg.path.split('/:')[0];
      return location.pathname.startsWith(basePattern + '/');
    }
    return cfg.path === location.pathname;
  }) || {
    title: 'A10 LEAGUE',
    hideHeader: false,
  };

  if (currentRoute.hideHeader) return null;

  // Show a contextual back button if not on a primary navigation tab
  const showBackButton = location.pathname !== ROUTES.HOME &&
                          location.pathname !== ROUTES.DRAW &&
                          location.pathname !== ROUTES.COLLECTION &&
                          location.pathname !== ROUTES.SQUAD &&
                          location.pathname !== ROUTES.PROFILE;

  const handleNotificationClick = () => {
    showToast('Notifications: No new transfer updates or battle challenges.', 'info');
  };

  return (
    <header className="absolute top-0 left-0 right-0 w-full h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] pb-0 bg-slate-900/80 backdrop-blur-md border-b border-slate-800/80 flex items-center justify-between px-4 z-40 select-none">
      <div className="flex items-center gap-2">
        {showBackButton ? (
          <button
            onClick={() => navigate(-1)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 active:scale-95 transition-all outline-none"
            aria-label="Go Back"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        ) : (
          <div className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center font-bold text-white shadow-[0_0_10px_rgba(16,185,129,0.3)] overflow-hidden">
            <img src="/logo.jpg" alt="A10 Logo" className="w-full h-full object-cover rounded-lg" />
          </div>
        )}
        <span className="font-extrabold tracking-wider bg-gradient-to-r from-slate-50 to-slate-400 bg-clip-text text-transparent text-xs uppercase">
          {currentRoute.title}
        </span>
      </div>
 
      {/* User Status Section */}
      {profile && (
        <div className="flex items-center gap-2.5">
          {/* Manager Level Badge */}
          <div 
            onClick={() => navigate(ROUTES.PROFILE)}
            className="text-[10px] font-black px-1.5 py-0.5 rounded bg-emerald-950/40 border border-emerald-800/30 text-emerald-400 uppercase cursor-pointer hover:bg-emerald-900/20 active:scale-95 transition-all select-none"
            title={`Level ${profile.level} - ${profile.xp}/${getXpNeededForLevel(profile.level)} XP`}
          >
            LVL {profile.level}
          </div>

          {/* User Balances / Credits Info */}
          <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800/80 px-2.5 py-1 rounded-full">
            <div className="flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
              <span className="text-xs font-bold text-amber-400">
                {profile.drawCredits}
              </span>
            </div>
            {(profile.rewardTickets ?? 0) > 0 && (
              <div className="flex items-center gap-1 border-l border-slate-800/80 pl-2">
                <Ticket className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-xs font-bold text-emerald-300">
                  {profile.rewardTickets}
                </span>
              </div>
            )}
          </div>

          {/* Future-compatible Notification Trigger */}
          <button
            onClick={handleNotificationClick}
            className="p-1.5 rounded-lg border border-slate-800 bg-slate-800/40 text-slate-400 hover:text-slate-200 active:scale-95 transition-all relative outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            {/* Soft indicator of unread messages */}
            <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_4px_#10b981]" />
          </button>

          {/* Profile Avatar / Link */}
          <button
            onClick={() => navigate(ROUTES.PROFILE)}
            className="w-8 h-8 rounded-full border border-emerald-500/20 bg-slate-800/80 overflow-hidden flex items-center justify-center active:scale-95 transition-transform outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
            aria-label="View Profile"
          >
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <UserIcon className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </div>
      )}

      {/* 2px high floating XP progress bar at the bottom edge */}
      {profile && (
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-slate-950 overflow-hidden select-none pointer-events-none">
          <div 
            className="h-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.5)] transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, (profile.xp / getXpNeededForLevel(profile.level)) * 100))}%` }}
          />
        </div>
      )}
    </header>
  );
};

export default AppHeader;
