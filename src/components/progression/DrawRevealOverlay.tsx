import React, { useEffect } from 'react';
import { BallCard } from '@/components/ball/BallCard';
import { Sparkles } from 'lucide-react';
import type { Card } from '@/types';
import { audioManager } from '@/utils/audioManager';
import { getResolvedCardAudio } from '@/services/cards/cardSchemaService';
import { lockScroll, unlockScroll } from '@/utils/scrollLock';


/**
 * DrawRevealOverlay
 * -----------------
 * Fullscreen cinematic reveal for recruitment draws.
 *
 * Architecture: Rendered at the AppLayout level (outside PageContainer)
 * so it is NOT affected by the scrollable page container underneath.
 * This prevents the "jump to top" bug when the reveal triggers from a
 * scrolled draw page position.
 *
 * Matches the same scroll-lock pattern as LevelUpOverlay (Stage 9A).
 */
interface DrawRevealOverlayProps {
  step: 'idle' | 'deducting' | 'suspense' | 'revealed';
  card: Card | null;
  isGoldRush?: boolean;
  onContinue: () => void;
  onViewCollection: () => void;
}

export const DrawRevealOverlay: React.FC<DrawRevealOverlayProps> = ({
  step,
  card,
  isGoldRush,
  onContinue,
  onViewCollection,
}) => {
  const isVisible = step === 'suspense' || step === 'revealed';

  // Lock the page scroll container while the overlay is open.
  useEffect(() => {
    if (!isVisible) return;
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [isVisible]);

  // Play card voice line AFTER reveal completes
  useEffect(() => {
    if (step === 'revealed' && card) {
      const resolvedAudio = getResolvedCardAudio(card);
      if (resolvedAudio) {
        audioManager.play(resolvedAudio).catch(() => {});
      }
    }
  }, [step, card]);

  // Clean up audio on close or unmount
  useEffect(() => {
    if (!isVisible) {
      audioManager.stopAndClear();
    }
    return () => {
      audioManager.stopAndClear();
    };
  }, [isVisible]);

  if (!isVisible) return null;

  return (
    <div className="absolute inset-0 z-50 flex flex-col items-center justify-center p-6 bg-slate-950/95 backdrop-blur-md select-none animate-fade-in">

      {/* Cinematic Spotlight Ambient Lighting — rarity-aware */}
      <div
        className={`absolute inset-0 transition-all duration-1000 pointer-events-none ${
          step === 'suspense'
            ? isGoldRush
              ? 'bg-[radial-gradient(circle_at_center,rgba(234,179,8,0.22)_0%,transparent_70%)] animate-pulse'
              : 'bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.05)_0%,transparent_75%)]'
            : card?.rarity === 'black'
            ? 'bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.18)_0%,transparent_70%)] animate-pulse'
            : card?.rarity === 'gold'
            ? 'bg-[radial-gradient(circle_at_center,rgba(234,179,8,0.15)_0%,transparent_70%)] animate-pulse'
            : card?.rarity === 'silver'
            ? 'bg-[radial-gradient(circle_at_center,rgba(59,130,246,0.10)_0%,transparent_70%)]'
            : card?.rarity === 'bronze'
            ? 'bg-[radial-gradient(circle_at_center,rgba(180,83,9,0.08)_0%,transparent_70%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(148,163,184,0.05)_0%,transparent_70%)]'
        }`}
      />

      {step === 'suspense' ? (
        /* ── SUSPENSE: Skeleton silhouette ── */
        <div className="flex flex-col items-center gap-6 z-10 animate-pulse">
          <div className={`relative w-64 h-80 rounded-2xl border p-4 flex items-center justify-center shadow-2xl overflow-hidden animate-bounce-slow ${
            isGoldRush 
              ? 'border-yellow-500/50 shadow-yellow-500/25 bg-slate-950 shadow-2xl' 
              : 'border-slate-900 bg-slate-950'
          }`}>
            <div className={`absolute inset-0 opacity-40 bg-gradient-to-t from-slate-900 to-slate-950 ${
              isGoldRush ? 'via-yellow-950/20' : 'via-emerald-950/20'
            }`} />
            <div className={`absolute w-40 h-40 rounded-full border-2 border-dashed animate-[spin_10s_linear_infinite] ${
              isGoldRush ? 'border-yellow-500/35' : 'border-emerald-500/20'
            }`} />
            <Sparkles className={`w-16 h-16 animate-pulse ${
              isGoldRush ? 'text-yellow-500/40 drop-shadow-[0_0_12px_rgba(234,179,8,0.4)]' : 'text-emerald-500/30'
            }`} />
            
            {/* Additional gold sparkles for gold rush animation */}
            {isGoldRush && (
              <>
                <div className="absolute top-1/4 left-1/4 w-1.5 h-1.5 rounded-full bg-yellow-400/30 animate-ping" />
                <div className="absolute bottom-1/4 right-1/4 w-2 h-2 rounded-full bg-yellow-300/20 animate-pulse" />
                <div className="absolute top-1/3 right-1/4 w-1 h-1 rounded-full bg-amber-400/40 animate-ping [animation-delay:0.5s]" />
                <div className="absolute bottom-1/3 left-1/5 w-1.5 h-1.5 rounded-full bg-yellow-400/30 animate-pulse [animation-delay:0.8s]" />
              </>
            )}
          </div>
          <div className="flex flex-col items-center gap-1 text-center">
            <span className={`text-xs font-black uppercase tracking-widest animate-pulse ${
              isGoldRush ? 'text-yellow-400 drop-shadow-[0_0_8px_rgba(234,179,8,0.3)]' : 'text-emerald-450'
            }`}>
              {isGoldRush ? 'Recruiting Gold Asset...' : 'Recruiting Asset...'}
            </span>
            <span className="text-[10px] text-slate-500">Unlocking Rarity Signature</span>
          </div>
        </div>
      ) : (
        /* ── REVEALED: Cinematic full-art showcase ── */
        <div className="flex flex-col items-center gap-8 z-10 w-full max-w-[380px] animate-scale-up">

          <div className="flex flex-col items-center text-center gap-1 select-none">
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest leading-none">
              Portal Recruitment Successful
            </span>
            <h2 className="text-xl font-black text-white uppercase tracking-tight mt-1">
              New Collectible Acquired
            </h2>
          </div>

          {/* Large showcase full-art card with rarity ambient glow */}
          <div className="relative group">
            <div
              className={`absolute inset-0 -m-3 blur-xl opacity-80 rounded-2xl pointer-events-none ${
                card?.rarity === 'black'
                  ? 'bg-purple-600/30 shadow-[0_0_50px_rgba(168,85,247,0.3)] animate-pulse'
                  : card?.rarity === 'gold'
                  ? 'bg-yellow-500/20 shadow-[0_0_40px_rgba(234,179,8,0.2)] animate-pulse'
                  : card?.rarity === 'silver'
                  ? 'bg-blue-500/15'
                  : card?.rarity === 'bronze'
                  ? 'bg-amber-600/10'
                  : 'bg-slate-500/5'
              }`}
            />
            <div className="relative z-10 shadow-2xl">
              <BallCard card={card!} size="lg" fullArt={true} />
            </div>
          </div>

          {/* Rarity + name detail */}
          <div className="flex flex-col items-center text-center gap-0.5">
            <span
              className={`text-xs font-extrabold uppercase tracking-wider ${
                card?.rarity === 'black' ? 'text-purple-400' :
                card?.rarity === 'gold'  ? 'text-yellow-400'  :
                card?.rarity === 'silver'? 'text-blue-400'    :
                card?.rarity === 'bronze'? 'text-amber-600'   :
                'text-slate-400'
              }`}
            >
              {card?.rarity} Unit
            </span>
            <span className="text-lg font-black text-white uppercase tracking-tight">
              {card?.name}
            </span>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-2.5 w-full mt-2">
            <button
              onClick={onContinue}
              className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 shadow-md shadow-emerald-950/20"
            >
              Continue Recruitment
            </button>
            <button
              onClick={onViewCollection}
              className="w-full h-11 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 cursor-pointer flex items-center justify-center"
            >
              View In Vault Collection
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default DrawRevealOverlay;
