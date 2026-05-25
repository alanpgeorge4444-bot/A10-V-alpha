import React from 'react';
import { useUiStore } from '@/stores/useUiStore';
import { BallCard } from '../ball/BallCard';
import { Award, Sparkles } from 'lucide-react';
import { audioManager } from '@/utils/audioManager';

export const LevelUpOverlay: React.FC = () => {
  const { levelUpAnimationData, setLevelUpAnimationData } = useUiStore();

  if (!levelUpAnimationData) return null;

  const { oldLevel, newLevel, rewards, rewardCard } = levelUpAnimationData;

  React.useEffect(() => {
    if (rewardCard) {
      const resolvedAudio = rewardCard.audio_url ?? rewardCard.audio ?? rewardCard.sound_path ?? '';
      if (resolvedAudio) {
        audioManager.play(resolvedAudio).catch(() => {});
      }
    }
  }, [rewardCard]);

  React.useEffect(() => {
    const scrollContainer = document.querySelector('[data-page-scroll="true"]');
    if (!scrollContainer || !(scrollContainer instanceof HTMLElement)) return;

    const originalScrollTop = scrollContainer.scrollTop;
    const originalOverflow = scrollContainer.style.overflow;

    // Lock background scrolling
    scrollContainer.style.overflow = 'hidden';
    scrollContainer.scrollTop = originalScrollTop;

    return () => {
      // Restore background scroll state
      scrollContainer.style.overflow = originalOverflow;
      scrollContainer.scrollTop = originalScrollTop;
    };
  }, []);

  const handleDismiss = () => {
    setLevelUpAnimationData(null);
  };

  return (
    <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-6 select-none page-fade-in">
      {/* Decorative ambient background glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 bg-emerald-500/20 rounded-full blur-[100px] pointer-events-none animate-pulse" />
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-48 h-48 bg-amber-500/10 rounded-full blur-[80px] pointer-events-none" />

      {/* Main glassmorphic wrapper */}
      <div className="relative w-full max-w-[380px] bg-slate-900/60 border border-slate-800 rounded-3xl p-6 flex flex-col items-center text-center shadow-[0_0_50px_rgba(16,185,129,0.15)] overflow-hidden">
        {/* Sparkles or particle indicators */}
        <div className="absolute top-4 left-4 text-emerald-450 opacity-40 animate-pulse">
          <Sparkles className="w-5 h-5" />
        </div>
        <div className="absolute bottom-4 right-4 text-amber-450 opacity-40 animate-pulse">
          <Sparkles className="w-5 h-5" />
        </div>

        {/* Level Up Celebration Icon */}
        <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 flex items-center justify-center text-white shadow-[0_0_20px_rgba(16,185,129,0.4)] animate-bounce mb-4">
          <Award className="w-8 h-8" />
        </div>

        <span className="text-[10px] font-black text-emerald-400 uppercase tracking-[0.25em] animate-pulse">
          Promoted
        </span>
        <h2 className="text-3xl font-black bg-gradient-to-r from-emerald-400 via-teal-300 to-amber-300 bg-clip-text text-transparent uppercase tracking-tight mt-1 leading-none">
          Level Up!
        </h2>

        {/* Level Transitions Display */}
        <div className="flex items-center gap-6 mt-6 select-none bg-slate-950/60 border border-slate-900/80 px-6 py-3 rounded-2xl">
          <div className="flex flex-col items-center">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Level</span>
            <span className="text-2xl font-black text-slate-400 font-mono">{oldLevel}</span>
          </div>
          <div className="text-emerald-450 font-black text-lg animate-pulse">→</div>
          <div className="flex flex-col items-center">
            <span className="text-[9px] font-black text-emerald-400 uppercase tracking-wider">Level</span>
            <span className="text-3xl font-black text-white font-mono drop-shadow-[0_0_8px_rgba(16,185,129,0.4)]">{newLevel}</span>
          </div>
        </div>

        {/* Level Rewards Section */}
        {rewards && rewards.length > 0 && (
          <div className="w-full flex flex-col gap-2.5 mt-6 border-t border-slate-800/80 pt-5">
            <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest text-left px-1">
              Unlocked Rewards
            </span>
            <div className="flex flex-col gap-2">
              {rewards.map((r, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between bg-slate-950/40 border border-slate-900/60 px-4 py-2.5 rounded-xl text-left"
                >
                  <span className="text-[11px] font-extrabold text-slate-200 uppercase tracking-wide">
                    {r}
                  </span>
                  <span className="text-[9px] font-black text-emerald-450 uppercase tracking-wider bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">
                    Claimed
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Reward Card Presentation */}
        {rewardCard && (
          <div className="w-full flex flex-col items-center gap-2 mt-5 border-t border-slate-800/80 pt-5">
            <span className="text-[9px] font-black text-amber-400 uppercase tracking-widest">
              Special Reward Player
            </span>
            <div className="transform scale-90 origin-center filter drop-shadow-[0_10px_20px_rgba(245,158,11,0.25)]">
              <BallCard card={rewardCard} size="md" />
            </div>
            <span className="text-[10px] font-black text-amber-300 uppercase tracking-widest font-mono mt-1">
              {rewardCard.name}
            </span>
          </div>
        )}

        {/* Continue Action */}
        <button
          onClick={handleDismiss}
          className="w-full h-12 mt-6 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest active:scale-95 transition-all duration-150 shadow-lg shadow-emerald-600/25 outline-none cursor-pointer flex items-center justify-center gap-1.5"
        >
          <span>Awesome</span>
        </button>
      </div>
    </div>
  );
};
