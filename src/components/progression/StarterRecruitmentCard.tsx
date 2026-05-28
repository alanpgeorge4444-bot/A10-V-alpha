import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useStarterSquadStore, TOTAL_STARTER_DRAWS } from '@/stores/useStarterSquadStore';
import { Users, ChevronRight, Gift, Sparkles } from 'lucide-react';
import { logger } from '@/utils/logger';

/**
 * StarterRecruitmentCard — Stage 10G.4
 * ----------------------------------------
 * Home page onboarding card. Shows in TWO states:
 *
 *   UNCLAIMED: "Claim your Starter Pack" invite → navigates to Event Draws
 *   ACTIVE:    "Continue your Starter Draws"    → navigates to Event Draws
 *
 * HIDDEN when:
 *   - completed === true  (all 15 draws done — self-cleans permanently)
 *
 * Root cause fix (10G.4):
 *   The previous 10G.1–10G.3 versions only rendered when claimed === true.
 *   New players who haven't visited Event Draws yet had claimed === false,
 *   so the card was always null for new sessions. This revision also renders
 *   in the unclaimed state as a discovery/invitation card.
 *
 * Single-tap: navigates to /draw/events for both states.
 */
export const StarterRecruitmentCard: React.FC = () => {
  const { completed, claimed, drawsRemaining } = useStarterSquadStore();
  const navigate = useNavigate();

  // DEV diagnostic: confirm mount and state values — moved to useEffect (no side effects in render body)
  React.useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[StarterRecruitmentCard] mounted', { completed, claimed, drawsRemaining });
      logger.info('UX', `StarterRecruitmentCard — completed:${completed} claimed:${claimed} remaining:${drawsRemaining}`);
    }
  }, [completed, claimed, drawsRemaining]);

  // Permanently hidden only after all 15 draws are done
  if (completed || drawsRemaining <= 0) return null;

  const isUnclaimed = !claimed;
  const drawsUsed = TOTAL_STARTER_DRAWS - drawsRemaining;
  const progressPct = claimed ? (drawsUsed / TOTAL_STARTER_DRAWS) * 100 : 0;

  return (
    <button
      onClick={() => navigate('/draw/events')}
      className="w-full text-left bg-gradient-to-b from-emerald-950/50 to-slate-950/70 border border-emerald-500/20 hover:border-emerald-500/35 rounded-2xl overflow-hidden transition-all duration-200 active:scale-[0.99] cursor-pointer group shadow-lg"
    >
      {/* Top accent line */}
      <div className="h-[2px] w-full bg-gradient-to-r from-emerald-500/60 via-teal-400/40 to-transparent" />

      <div className="p-4 flex flex-col gap-3.5">

        {/* ── HEADER: icon · title · badge ── */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center shrink-0">
              {isUnclaimed
                ? <Gift className="w-4 h-4 text-emerald-400" />
                : <Users className="w-4 h-4 text-emerald-400" />
              }
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[8.5px] font-black text-emerald-400 uppercase tracking-widest leading-none">
                {isUnclaimed ? 'New Player Pack' : 'Onboarding'}
              </span>
              <span className="text-sm font-black text-white uppercase tracking-tight leading-tight">
                Starter Squad
              </span>
            </div>
          </div>

          {/* State badge — prominent, readable */}
          <div className="flex flex-col items-center bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-2.5 py-1.5 shrink-0">
            {isUnclaimed ? (
              <>
                <span className="text-lg font-black text-emerald-400 font-mono leading-none">15</span>
                <span className="text-[7.5px] font-black text-emerald-500/70 uppercase tracking-widest leading-none mt-0.5">
                  free draws
                </span>
              </>
            ) : (
              <>
                <span className="text-lg font-black text-emerald-400 font-mono leading-none">{drawsRemaining}</span>
                <span className="text-[7.5px] font-black text-emerald-500/70 uppercase tracking-widest leading-none mt-0.5">
                  draws left
                </span>
              </>
            )}
          </div>
        </div>

        {/* ── DESCRIPTION ── */}
        <p className="text-[10.5px] text-slate-400 leading-relaxed">
          {isUnclaimed
            ? <>Your 15 complimentary starter draws are waiting. Head to{' '}<span className="text-emerald-400 font-bold">Event Draws</span> to claim your pack and build your first squad.</>
            : <>Your starter pack is active. Open your remaining draws in{' '}<span className="text-emerald-400 font-bold">Event Draws</span> to complete your first squad lineup.</>
          }
        </p>

        {/* ── PROGRESS SECTION (active state only) ── */}
        {claimed && (
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5 text-emerald-500/60" />
                <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">
                  Pack Progress
                </span>
              </div>
              <span className="text-[8.5px] font-black text-slate-400 font-mono">
                {drawsUsed} / {TOTAL_STARTER_DRAWS}
              </span>
            </div>
            <div className="w-full h-2 bg-slate-800/80 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
                style={{ width: `${progressPct || 4}%` }}
              />
            </div>
          </div>
        )}

        {/* ── CTA FOOTER ── */}
        <div className="flex items-center justify-between pt-0.5">
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
            {isUnclaimed ? 'Free for new players' : 'Tap to continue'}
          </span>
          <div className="flex items-center gap-1 text-emerald-400 group-hover:text-emerald-300 transition-colors">
            <span className="text-[9px] font-black uppercase tracking-wider">
              {isUnclaimed ? 'Go to Event Draws' : 'Open Event Draws'}
            </span>
            <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </div>

      </div>
    </button>
  );
};

export default StarterRecruitmentCard;
