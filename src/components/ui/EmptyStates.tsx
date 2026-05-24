import React from 'react';
import { Inbox, UserPlus, Search, BellOff } from 'lucide-react';

interface EmptyStateProps {
  title: string;
  description: string;
  actionText?: string;
  onActionClick?: () => void;
}

/**
 * Reusable empty container block when a manager's cards collection roster vault is empty
 */
export const EmptyCollection: React.FC<EmptyStateProps> = ({
  title = 'No Collectible Balls Found',
  description = 'Your vault is currently empty. Head over to the Draw Portal to recruit your first squad players!',
  actionText = 'Go to Draw Portal',
  onActionClick,
}) => {
  return (
    <div className="bg-slate-900/40 border border-slate-800/80 backdrop-blur-md rounded-2xl p-8 flex flex-col items-center text-center gap-4 shadow-xl page-fade-in">
      <div className="w-14 h-14 rounded-full bg-slate-950/80 border border-slate-800 flex items-center justify-center text-slate-500 shadow-inner">
        <Inbox className="w-6 h-6 animate-pulse-slow" />
      </div>
      <div className="flex flex-col gap-1 max-w-[280px]">
        <h3 className="text-sm font-extrabold text-white uppercase tracking-wider">{title}</h3>
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
      </div>
      {actionText && onActionClick && (
        <button
          onClick={onActionClick}
          className="mt-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-950/20 active:scale-95 transition-all duration-150"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};

/**
 * Reusable empty field vacancies helper for empty GK/Squad position nodes
 */
export const EmptySquad: React.FC<EmptyStateProps> = ({
  title = 'Tactical Pitch Vacancy',
  description = 'No player has been assigned to this position slot. Assign a compatible card to boost your chemistry OVR rating!',
  actionText = 'Assign Player',
  onActionClick,
}) => {
  return (
    <div className="bg-slate-900/40 border border-dashed border-slate-800/80 backdrop-blur-md rounded-2xl p-6 flex flex-col items-center text-center gap-3.5 shadow-md page-fade-in">
      <div className="w-12 h-12 rounded-full bg-emerald-950/20 border border-emerald-800/30 flex items-center justify-center text-emerald-500">
        <UserPlus className="w-5 h-5" />
      </div>
      <div className="flex flex-col gap-1 max-w-[260px]">
        <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wide">{title}</h3>
        <p className="text-[11px] text-slate-400 leading-relaxed">{description}</p>
      </div>
      {actionText && onActionClick && (
        <button
          onClick={onActionClick}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 font-bold text-[10px] rounded-lg active:scale-95 transition-all duration-150"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};

/**
 * Filter filters mismatch alert indicator
 */
export const NoResults: React.FC<Pick<EmptyStateProps, 'title' | 'description'>> = ({
  title = 'No Matches Found',
  description = 'Try refining your selected filters or search parameters to discover other tactical assets.',
}) => {
  return (
    <div className="py-12 flex flex-col items-center text-center gap-3 page-fade-in">
      <div className="w-10 h-10 rounded-full bg-slate-900/60 border border-slate-800 flex items-center justify-center text-slate-500">
        <Search className="w-4 h-4" />
      </div>
      <div className="flex flex-col gap-0.5 max-w-[240px]">
        <span className="text-xs font-bold text-slate-300 uppercase tracking-wide">{title}</span>
        <span className="text-[10px] text-slate-400">{description}</span>
      </div>
    </div>
  );
};

/**
 * Empty inbox helper for notifications or direct messaging logs
 */
export const EmptyNotifications: React.FC<EmptyStateProps> = ({
  title = 'No Messages Yet',
  description = 'Your inbox is clear. Important match reports and transfer notifications will appear here.',
  actionText,
  onActionClick,
}) => {
  return (
    <div className="bg-slate-900/40 border border-slate-800/80 backdrop-blur-md rounded-2xl p-6 flex flex-col items-center text-center gap-3.5 shadow-md page-fade-in">
      <div className="w-12 h-12 rounded-full bg-slate-950/80 border border-slate-800 flex items-center justify-center text-slate-500 shadow-inner animate-pulse-slow">
        <BellOff className="w-5 h-5" />
      </div>
      <div className="flex flex-col gap-1 max-w-[260px]">
        <h3 className="text-xs font-bold text-slate-200 uppercase tracking-wide">{title}</h3>
        <p className="text-[11px] text-slate-400 leading-relaxed">{description}</p>
      </div>
      {actionText && onActionClick && (
        <button
          onClick={onActionClick}
          className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/60 font-bold text-[10px] rounded-lg active:scale-95 transition-all duration-150"
        >
          {actionText}
        </button>
      )}
    </div>
  );
};

