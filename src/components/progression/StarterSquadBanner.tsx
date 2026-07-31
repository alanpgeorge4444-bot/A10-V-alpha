import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useStarterSquadStore, TOTAL_STARTER_DRAWS } from '@/stores/useStarterSquadStore';
import { useUserStore } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import { useProgressionStore } from '@/stores/useProgressionStore';
import { cardsService } from '@/services/cards/cardsService';
import { getResolvedCardAudio } from '@/services/cards/cardSchemaService';
import { audioManager } from '@/utils/audioManager';
import { Users, Gift, CheckCircle, Sparkles } from 'lucide-react';

/**
 * StarterSquadBanner
 * ------------------
 * Displayed inside Event Draws when the player has not yet completed
 * their 15 starter draws.
 *
 * Lifecycle:
 *   - "Claim Starter Squad" CTA on first visit (unclaimed state)
 *   - Active draw button when claimed and draws remain
 *   - Hidden permanently once all 15 draws are consumed
 *
 * Architecture:
 *   - Uses DrawRevealOverlay (layout-level) via useUiStore.setDrawRevealData
 *   - Uses cardsService.drawStarterCard() — White Ball pool only
 *   - Uses useStarterSquadStore for persistent progress tracking
 */
export const StarterSquadBanner: React.FC = () => {
  const {
    claimed,
    drawsRemaining,
    completed,
    claimStarterPack,
    consumeStarterDraw,
  } = useStarterSquadStore();

  const profile = useUserStore((s) => s.profile);
  const {
    isDrawAnimationPlaying,
    setDrawAnimationPlaying,
    showToast,
    showNotification,
    setNotificationsSuppressed,
    setDrawRevealData,
    setRevealOverlayOpen,
  } = useUiStore();

  const queryClient = useQueryClient();
  const [isClaiming, setIsClaiming] = useState(false);

  // Hidden permanently after completion
  if (completed || drawsRemaining <= 0) return null;

  const drawsUsed = TOTAL_STARTER_DRAWS - drawsRemaining;
  const progressPct = (drawsUsed / TOTAL_STARTER_DRAWS) * 100;

  // ── CLAIM ACTION ─────────────────────────────────────────────────────────────
  const handleClaim = () => {
    if (isClaiming || claimed) return;
    setIsClaiming(true);
    claimStarterPack();
    setIsClaiming(false);
    showToast('🎉 Starter Squad pack unlocked! Open your 15 recruitment draws.', 'success');
  };

  // ── DRAW ACTION ───────────────────────────────────────────────────────────────
  const handleStarterDraw = async () => {
    if (isDrawAnimationPlaying || !profile || !claimed || drawsRemaining <= 0) return;

    // Unlock audio context for later reveal
    audioManager.unlock();

    setDrawAnimationPlaying(true);
    setNotificationsSuppressed(true);

    try {
      const response = await cardsService.drawStarterCard(profile.id);

      if (response.error || !response.data) {
        showToast(response.error?.message || 'Starter draw failed. Please try again.', 'error');
        setDrawAnimationPlaying(false);
        setNotificationsSuppressed(false);
        return;
      }

      const result = response.data;
      const userCard = result.user_card || result;
      // Normalize: extract the Card from the UserCard wrapper (same pattern as draw/index.tsx)
      const card: import('@/types').Card = (userCard.card ?? userCard) as import('@/types').Card;

      // Preload and unlock audio immediately when API returns (within user gesture window)
      const resolvedAudio = getResolvedCardAudio(card);
      if (resolvedAudio) {
        audioManager.preloadAndUnlock(resolvedAudio);
      }

      // Invalidate collection and profile caches
      queryClient.invalidateQueries({ queryKey: ['inventory', profile.id] });
      queryClient.invalidateQueries({ queryKey: ['profile', profile.id] });

      const nextRemaining = result.starter_draws_remaining !== undefined 
        ? result.starter_draws_remaining 
        : Math.max(0, drawsRemaining - 1);
      const nextCompleted = result.starter_pack_completed !== undefined 
        ? result.starter_pack_completed 
        : nextRemaining === 0;

      // Decrement starter draw counter (persisted locally and synced via Zustand profile)
      consumeStarterDraw(nextRemaining, nextCompleted);

      // Sync the starter_recruitment mission in StarterMissionsPanel
      const newDrawsUsed = TOTAL_STARTER_DRAWS - nextRemaining;
      useProgressionStore.getState().syncStarterRecruitmentMission(
        Math.min(newDrawsUsed, TOTAL_STARTER_DRAWS),
        TOTAL_STARTER_DRAWS
      );

      // Increment starter missions
      useProgressionStore.getState().incrementMissionProgress('recruit_1', 1);
      useProgressionStore.getState().incrementMissionProgress('recruit_3', 1);

      // Award XP
      if (result.profile) {
        useUserStore.getState().setProfile({
          ...profile,
          xp: result.profile.xp,
          level: result.profile.level,
        });

        // Trigger level up animation if applicable
        if (result.xp_result && result.xp_result.leveled_up) {
          useUiStore.getState().setLevelUpAnimationData({
            oldLevel: profile.level,
            newLevel: result.xp_result.level,
            rewards: result.xp_result.rewards || [],
            rewardCard: result.xp_result.reward_card ? (result.xp_result.reward_card.card || result.xp_result.reward_card) : null,
          });
        }
      } else {
        // Award XP for starter recruitment in mock session
        useUserStore.getState().addXp(5);
      }

      // Trigger the layout-level reveal overlay (same as standard draw)
      // Starter draws use 'suspense' briefly then auto-transition to revealed
      setDrawRevealData({ step: 'suspense', card });
      setRevealOverlayOpen(true);

      // Shorter suspense for White Balls — lighter, faster reveal
      const STARTER_SUSPENSE_MS = 800;
      setTimeout(() => {
        setDrawRevealData({ step: 'revealed', card });

        // Stage 8B notification — suppressed during reveal
        showNotification('ball_obtained', card.name, {
          subtitle: 'Starter Ball recruited',
          rarity: card.rarity as import('@/types').CardRarity,
          duration: 3000,
        });
      }, STARTER_SUSPENSE_MS);

    } catch {
      showToast('An unexpected error occurred during starter draw.', 'error');
      setDrawAnimationPlaying(false);
      setNotificationsSuppressed(false);
    }
  };

  return (
    <div className="relative bg-gradient-to-b from-emerald-950/30 to-slate-950/60 border border-emerald-500/20 rounded-3xl p-5 flex flex-col gap-4 shadow-xl overflow-hidden select-none">

      {/* Ambient decorative glow */}
      <div className="absolute -top-10 -right-10 w-32 h-32 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-0 left-0 right-0 h-[1px] bg-gradient-to-r from-transparent via-emerald-500/40 to-transparent rounded-t-3xl" />

      {/* Header row */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-0.5 z-10">
          <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5" />
            Onboarding Pack
          </span>
          <h3 className="text-base font-black text-white uppercase tracking-tight">
            Starter Squad Recruitment
          </h3>
          <span className="text-[10px] text-slate-450 mt-0.5">
            White Ball Collection • First Lineup
          </span>
        </div>

        {/* Draw count badge */}
        <div className="flex flex-col items-end gap-0.5 bg-slate-950/60 border border-emerald-500/20 px-3 py-1.5 rounded-xl z-10">
          <span className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest">Draws Left</span>
          <span className="text-sm font-black text-emerald-400 font-mono">
            {claimed ? drawsRemaining : TOTAL_STARTER_DRAWS}
          </span>
        </div>
      </div>

      {/* Card preview silhouettes */}
      <div className="h-28 bg-slate-950/40 border border-slate-900/40 rounded-2xl flex items-center justify-center relative overflow-hidden">
        <div className="absolute w-20 h-20 bg-emerald-500/8 rounded-full blur-2xl animate-pulse" />
        <div className="flex items-center gap-3 z-10">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`rounded-xl border bg-slate-900/80 flex items-center justify-center transition-all ${
                i === 1
                  ? 'w-16 h-22 border-emerald-500/40 text-emerald-500/60 scale-110 shadow-lg shadow-emerald-950/30'
                  : 'w-12 h-18 border-slate-800/50 text-slate-700/50 opacity-60'
              }`}
            >
              <Users className={`${i === 1 ? 'w-5 h-5 text-emerald-500/50' : 'w-4 h-4 text-slate-700'}`} />
            </div>
          ))}
        </div>
      </div>

      {/* Description */}
      <p className="text-[10px] text-slate-450 leading-relaxed z-10">
        Open your 15 complimentary starter draws to recruit your founding squad. All pulls are from the White Ball collection — build your first lineup and start managing your team.
      </p>

      {/* Progress bar — shown once claimed */}
      {claimed && (
        <div className="flex flex-col gap-1.5 z-10">
          <div className="flex justify-between items-center">
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Pack Progress</span>
            <span className="text-[8px] font-black text-emerald-400 font-mono">{drawsUsed} / {TOTAL_STARTER_DRAWS}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-800/80 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* CTA */}
      {!claimed ? (
        /* UNCLAIMED — show claim button */
        <button
          onClick={handleClaim}
          disabled={isClaiming}
          className="w-full h-13 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer shadow-lg bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 shadow-emerald-600/20 z-10"
        >
          <Gift className="w-4 h-4" />
          <span>Claim Starter Squad</span>
        </button>
      ) : drawsRemaining > 0 ? (
        /* CLAIMED + DRAWS REMAINING — active draw button */
        <button
          onClick={handleStarterDraw}
          disabled={isDrawAnimationPlaying}
          className={`w-full h-13 rounded-2xl font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2.5 transition-all duration-200 cursor-pointer shadow-lg z-10 ${
            isDrawAnimationPlaying
              ? 'bg-slate-950 border border-slate-900 text-slate-600 cursor-not-allowed'
              : 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 shadow-emerald-600/20'
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>
            {isDrawAnimationPlaying
              ? 'Recruiting...'
              : `Open Starter Draw (${drawsRemaining} left)`}
          </span>
        </button>
      ) : (
        /* COMPLETED state — shown briefly before banner unmounts */
        <div className="w-full h-12 rounded-2xl bg-slate-900/60 border border-emerald-500/20 flex items-center justify-center gap-2 z-10">
          <CheckCircle className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-black text-emerald-400 uppercase tracking-wider">Starter Pack Complete</span>
        </div>
      )}
    </div>
  );
};

export default StarterSquadBanner;
