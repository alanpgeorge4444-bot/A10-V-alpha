import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useStarterSquadStore } from '@/stores/useStarterSquadStore';
import { Sparkles, ChevronRight, Users } from 'lucide-react';

/**
 * StarterOnboardingPopup
 * ----------------------
 * Shown once after the player claims their Starter Squad pack.
 * Guides them toward the Event Draws section to open their 15 draws.
 * Dismissed via CTA or backdrop tap — never shown again.
 */
export const StarterOnboardingPopup: React.FC = () => {
  const { showOnboardingPopup, dismissOnboardingPopup, drawsRemaining } = useStarterSquadStore();
  const navigate = useNavigate();

  if (!showOnboardingPopup) return null;

  const handleGoToEventDraws = () => {
    dismissOnboardingPopup();
    navigate('/draw/events');
  };

  const handleDismiss = () => {
    dismissOnboardingPopup();
  };

  return (
    <div className="absolute inset-0 z-[80] flex items-end justify-center p-4 pb-6 select-none">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm"
        onClick={handleDismiss}
      />

      {/* Popup card — slides up from bottom */}
      <div className="relative w-full max-w-[420px] bg-slate-900/95 border border-emerald-500/20 rounded-3xl p-6 flex flex-col gap-5 shadow-2xl shadow-emerald-950/40 animate-slide-up z-10 overflow-hidden">

        {/* Ambient glow */}
        <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-emerald-500/60 to-transparent rounded-t-3xl" />

        {/* Header icon row */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-950/60 border border-emerald-500/30 flex items-center justify-center shadow-[0_0_16px_rgba(16,185,129,0.15)]">
            <Users className="w-6 h-6 text-emerald-400" />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">
              Starter Squad Ready
            </span>
            <h2 className="text-base font-black text-white uppercase tracking-tight leading-none">
              Your First 15 Balls Await
            </h2>
          </div>
        </div>

        {/* Body copy */}
        <div className="flex flex-col gap-2">
          <p className="text-[11px] text-slate-300 leading-relaxed">
            Your starter squad recruitment pack is loaded and ready. Head to{' '}
            <span className="text-emerald-400 font-black">Event Draws</span> and open your{' '}
            <span className="text-white font-black">{drawsRemaining} Ball recruitment draws</span>{' '}
            to build your first lineup.
          </p>
          <p className="text-[10px] text-slate-500 leading-relaxed">
            Each draw pulls from the Starter White Ball pool. Fill your squad slots and get your first match-ready lineup assembled.
          </p>
        </div>

        {/* Progress indicator */}
        <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-800 rounded-xl px-3 py-2">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400 animate-pulse shrink-0" />
          <div className="flex flex-col gap-0.5 flex-1">
            <span className="text-[8.5px] font-black text-slate-400 uppercase tracking-widest">
              Starter Pack Progress
            </span>
            <div className="flex items-center gap-1.5">
              <div className="flex-1 h-1 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                  style={{ width: `${((15 - drawsRemaining) / 15) * 100}%` }}
                />
              </div>
              <span className="text-[8px] font-black text-emerald-400 font-mono shrink-0">
                {15 - drawsRemaining}/15
              </span>
            </div>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col gap-2">
          <button
            onClick={handleGoToEventDraws}
            className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-950/30 cursor-pointer"
          >
            <span>Open Starter Pack</span>
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            onClick={handleDismiss}
            className="w-full h-10 bg-transparent text-slate-500 hover:text-slate-400 font-bold text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
          >
            Open Later
          </button>
        </div>
      </div>
    </div>
  );
};

export default StarterOnboardingPopup;
