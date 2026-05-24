import React from 'react';
import { useUiStore } from '@/stores/useUiStore';
import type { RewardNotification, CardRarity } from '@/types';
import { Coins, Star, Gift, TrendingUp, Info, Swords } from 'lucide-react';

// ─── Rarity glow config ───────────────────────────────────────────────────────
const RARITY_STYLES: Record<CardRarity, { border: string; glow: string; text: string }> = {
  legend: { border: 'border-amber-400/60', glow: 'shadow-amber-500/25', text: 'text-amber-300' },
  black:  { border: 'border-purple-500/60', glow: 'shadow-purple-500/25', text: 'text-purple-300' },
  gold:   { border: 'border-yellow-500/60', glow: 'shadow-yellow-500/20', text: 'text-yellow-300' },
  silver: { border: 'border-blue-400/50',   glow: 'shadow-blue-400/15',   text: 'text-blue-300'   },
  bronze: { border: 'border-amber-700/50',  glow: 'shadow-amber-700/15',  text: 'text-amber-500'  },
  white:  { border: 'border-slate-600/50',  glow: 'shadow-slate-400/10',  text: 'text-slate-300'  },
};

const DEFAULT_STYLE = { border: 'border-slate-700/60', glow: 'shadow-slate-900/20', text: 'text-slate-200' };

// ─── Per-notification card ────────────────────────────────────────────────────
const NotificationCard: React.FC<{
  notification: RewardNotification;
  onDismiss: (id: string) => void;
}> = ({ notification, onDismiss }) => {
  const rStyle = notification.rarity ? RARITY_STYLES[notification.rarity] : DEFAULT_STYLE;

  const Icon = (() => {
    switch (notification.type) {
      case 'ball_obtained':    return Star;
      case 'credits_earned':   return Coins;
      case 'reward_claimed':   return Gift;
      case 'level_up':         return TrendingUp;
      case 'online_attack':    return Swords;
      default:                 return Info;
    }
  })();

  const prefix = (() => {
    switch (notification.type) {
      case 'credits_earned': return notification.amount != null ? `+${notification.amount} CRS — ` : '';
      case 'ball_obtained':  return notification.rarity ? `${notification.rarity.toUpperCase()} — ` : '';
      case 'online_attack':  return 'ATTACK — ';
      default: return '';
    }
  })();

  return (
    <div
      onClick={() => onDismiss(notification.id)}
      className={`
        flex items-center gap-3 px-4 py-3 rounded-2xl border backdrop-blur-md cursor-pointer
        bg-slate-950/90 shadow-lg transition-all duration-200 active:scale-95 select-none
        ${rStyle.border} ${rStyle.glow}
        animate-slide-in-notification
      `}
      role="status"
      aria-live="polite"
    >
      {/* Icon Badge */}
      <div className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center bg-slate-900 border ${rStyle.border}`}>
        <Icon className={`w-3.5 h-3.5 ${rStyle.text}`} />
      </div>

      {/* Content */}
      <div className="flex flex-col gap-0.5 flex-1 min-w-0">
        <span className="text-[11px] font-black text-white leading-tight truncate">
          <span className={`${rStyle.text}`}>{prefix}</span>
          {notification.title}
        </span>
        {notification.subtitle && (
          <span className="text-[9.5px] text-slate-500 font-bold truncate">
            {notification.subtitle}
          </span>
        )}
      </div>

      {/* Dismiss hint */}
      <span className="text-[8px] text-slate-600 font-bold shrink-0">✕</span>
    </div>
  );
};

// ─── Stack renderer (placed inside AppLayout) ─────────────────────────────────
export const RewardNotificationStack: React.FC = () => {
  const notifications = useUiStore((s) => s.notifications);
  const dismissNotification = useUiStore((s) => s.dismissNotification);

  if (notifications.length === 0) return null;

  return (
    <div
      className="absolute left-3 right-3 z-[60] flex flex-col gap-2 pointer-events-none"
      style={{ top: 'calc(4.5rem + env(safe-area-inset-top, 0px))' }}
    >
      {notifications.map((n) => (
        <div key={n.id} className="pointer-events-auto">
          <NotificationCard notification={n} onDismiss={dismissNotification} />
        </div>
      ))}
    </div>
  );
};
