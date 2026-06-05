import React, { useState, useEffect } from 'react';
import { useUserStore } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import { useProgressionStore, DAILY_REWARDS_CONFIG } from '@/stores/useProgressionStore';
import type { DailyReward } from '@/stores/useProgressionStore';
import { Coins, Ticket, Sparkles, Check, Clock, Gift } from 'lucide-react';
import { BallCard } from '@/components/ball/BallCard';
import { audioManager } from '@/utils/audioManager';
import { getResolvedCardAudio } from '@/services/cards/cardSchemaService';
import type { UserCard, Card } from '@/types';
import { lockScroll, unlockScroll } from '@/utils/scrollLock';

export const DailyRewardPanel: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const { addCredits, addTickets } = useUserStore();
  const showToast = useUiStore((state) => state.showToast);
  const showNotification = useUiStore((state) => state.showNotification);
  
  const { streakCount, checkDailyStatus, claimDailyReward } = useProgressionStore();
  
  const [isClaiming, setIsClaiming] = useState(false);
  const [rewardDrawnCard, setRewardDrawnCard] = useState<UserCard | null>(null);

  // DEV-only diagnostics for component mounting and mobile constraints
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Daily rewards page mounted');
      console.log('[DEV-DIAGNOSTIC] Mobile layout constraints applied');
    }
  }, []);

  useEffect(() => {
    if (rewardDrawnCard) {
      lockScroll();
      if (import.meta.env.DEV) {
        console.log('[DEV-DIAGNOSTIC] Daily reward overlay fallback triggered');
      }
      return () => {
        unlockScroll();
      };
    }
  }, [rewardDrawnCard]);

  if (!profile) return null;

  const status = checkDailyStatus();
  // If consecutive day, the claimable day is nextDayToClaim.
  // If missed, it will reset to 1.
  const claimableDay = status.canClaim ? status.nextDayToClaim : -1;

  const handleClaim = async () => {
    if (!status.canClaim || isClaiming) return;
    setIsClaiming(true);

    // Unlock audio context for later reveal
    audioManager.unlock();

    try {
      const result = await claimDailyReward(profile.id, addCredits, addTickets);
      const { reward, drawnCard } = result;

      // Trigger standard reward notification
      if (reward.rewardType === 'credits') {
        showNotification('credits_earned', 'Daily Streak Claimed', {
          subtitle: `Day ${reward.day} Login Reward`,
          amount: reward.rewardAmount,
        });
      } else if (reward.rewardType === 'tickets') {
        showNotification('reward_claimed', 'Daily Streak Claimed', {
          subtitle: `Day ${reward.day}: Earned 1 Reward Recruit Ticket`,
        });
      } else if (reward.rewardType === 'gold_card') {
        showNotification('ball_obtained', 'Guaranteed Gold Claimed!', {
          subtitle: `Day ${reward.day} Streak Milestone`,
          rarity: 'gold',
        });
        
        // Show flip/reveal overlay for the Gold Card
        if (drawnCard) {
          setRewardDrawnCard(drawnCard);
          // Play card sound preview
          const cardObj = (drawnCard.card || drawnCard) as Card;
          const resolvedAudio = getResolvedCardAudio(cardObj);
          if (resolvedAudio) {
            audioManager.preloadAndUnlock(resolvedAudio);
            audioManager.play(resolvedAudio).catch(() => {});
          }
        }
      }

      showToast(`Day ${reward.day} daily reward claimed!`, 'success');
      
      // DEV-only diagnostic for reward claims
      if (import.meta.env.DEV) {
        console.log('[DEV-DIAGNOSTIC] Reward claim synchronized');
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to claim daily reward.';
      showToast(errMsg, 'error');
    } finally {
      setIsClaiming(false);
    }
  };

  const getRewardIcon = (reward: DailyReward) => {
    switch (reward.rewardType) {
      case 'credits':
        return <Coins className="w-5 h-5 text-amber-500" />;
      case 'tickets':
        return <Ticket className="w-5 h-5 text-emerald-400" />;
      case 'gold_card':
        return <Sparkles className="w-5 h-5 text-yellow-400" />;
    }
  };

  const normalDays = DAILY_REWARDS_CONFIG.filter((reward) => reward.day < 7);
  const milestoneDay = DAILY_REWARDS_CONFIG.find((reward) => reward.day === 7);

  return (
    <section className="bg-slate-950/50 border border-slate-900 rounded-3xl p-5 shadow-2xl flex flex-col gap-5 relative overflow-hidden select-none">
      {/* Visual Ambient Glow */}
      <div className="absolute -top-10 -left-10 w-24 h-24 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Panel Header */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Streak Registry</span>
          <h3 className="text-sm font-black text-white uppercase tracking-tight">Daily Habit Check-in</h3>
        </div>
        <div className="bg-slate-900/60 border border-slate-800 px-2 py-1 rounded-xl text-[9px] font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
          Streak: {streakCount} Days
        </div>
      </div>

      {/* Redesigned Grid: Normal Days (1-6) + Milestone Day (7) */}
      <div className="flex flex-col gap-3 py-1">
        {/* Days 1-6 Grid (3 columns, 2 rows for spacious touch target and aspect ratios) */}
        <div className="grid grid-cols-3 gap-3">
          {normalDays.map((reward) => {
            const isClaimed = streakCount >= reward.day && (!status.canClaim || reward.day !== streakCount);
            const isCurrentClaimable = status.canClaim && reward.day === claimableDay;

            return (
              <div
                key={reward.day}
                onClick={isCurrentClaimable ? handleClaim : undefined}
                onKeyDown={(e) => {
                  if (isCurrentClaimable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    handleClaim();
                  }
                }}
                tabIndex={isCurrentClaimable ? 0 : -1}
                role="button"
                aria-label={`Day ${reward.day}: ${reward.label}. ${isClaimed ? 'Claimed' : isCurrentClaimable ? 'Available to claim' : 'Locked'}`}
                className={`flex flex-col items-center justify-between p-3 rounded-2xl border aspect-[1/1.2] transition-all relative outline-none select-none min-h-[80px] ${
                  isClaimed
                    ? 'bg-slate-950/80 border-slate-900/60 text-slate-500 opacity-65 cursor-default'
                    : isCurrentClaimable
                    ? 'bg-emerald-950/20 border-emerald-500 hover:border-emerald-400 focus-visible:ring-2 focus-visible:ring-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.15)] text-emerald-400 animate-pulse cursor-pointer active:scale-95'
                    : 'bg-slate-900/40 border-slate-900/80 text-slate-400 cursor-not-allowed'
                }`}
              >
                {/* Day indicator */}
                <span className="text-[9px] font-black uppercase tracking-wider">Day {reward.day}</span>
                
                {/* Reward Value Display */}
                <div className="my-1 flex items-center justify-center">
                  {isClaimed ? (
                    <div className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500">
                      <Check className="w-4 h-4" />
                    </div>
                  ) : (
                    getRewardIcon(reward)
                  )}
                </div>

                {/* Amount or short label */}
                <span className="text-[10px] font-black truncate max-w-full font-mono text-center">
                  {`+${reward.rewardAmount}`}
                </span>

                {/* Pulsing ring for active day */}
                {isCurrentClaimable && (
                  <span className="absolute -inset-[1px] rounded-2xl border border-emerald-400/35 animate-ping pointer-events-none" />
                )}
              </div>
            );
          })}
        </div>

        {/* Day 7 Milestone Card (Full-width custom styling) */}
        {milestoneDay && (() => {
          const reward = milestoneDay;
          const isClaimed = streakCount >= reward.day && (!status.canClaim || reward.day !== streakCount);
          const isCurrentClaimable = status.canClaim && reward.day === claimableDay;

          return (
            <div
              onClick={isCurrentClaimable ? handleClaim : undefined}
              onKeyDown={(e) => {
                if (isCurrentClaimable && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  handleClaim();
                }
              }}
              tabIndex={isCurrentClaimable ? 0 : -1}
              role="button"
              aria-label={`Day 7 Milestone: Guaranteed Gold Card. ${isClaimed ? 'Claimed' : isCurrentClaimable ? 'Available to claim' : 'Locked'}`}
              className={`w-full flex items-center justify-between p-4 rounded-2xl border transition-all relative outline-none select-none min-h-[60px] ${
                isClaimed
                  ? 'bg-slate-950/80 border-slate-900/60 text-slate-500 opacity-65 cursor-default'
                  : isCurrentClaimable
                  ? 'bg-gradient-to-r from-amber-950/30 to-yellow-950/20 border-amber-500 hover:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.2)] text-amber-400 animate-pulse cursor-pointer active:scale-98'
                  : 'bg-slate-900/30 border-slate-900/80 text-slate-400 cursor-not-allowed'
              }`}
            >
              <div className="flex items-center gap-3.5">
                {/* Reward icon/checkmark */}
                <div className="flex items-center justify-center">
                  {isClaimed ? (
                    <div className="w-10 h-10 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500">
                      <Check className="w-5 h-5" />
                    </div>
                  ) : (
                    <div className={`p-2.5 rounded-xl border ${
                      isCurrentClaimable 
                        ? 'bg-amber-950/50 border-amber-500/50 text-amber-400 shadow-[0_0_10px_rgba(245,158,11,0.3)]' 
                        : 'bg-slate-800/50 border-slate-700/30 text-slate-400'
                    }`}>
                      <Sparkles className="w-5 h-5" />
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-0.5 text-left">
                  <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest leading-none">
                    Day 7 Milestone
                  </span>
                  <span className={`text-sm font-black uppercase tracking-tight ${isClaimed ? 'text-slate-500' : 'text-white'}`}>
                    Guaranteed Gold Card
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-0.5">
                <span className={`text-[10px] font-black tracking-widest px-2.5 py-1 rounded-full ${
                  isClaimed 
                    ? 'bg-slate-900 text-slate-500 border border-slate-800/40' 
                    : isCurrentClaimable 
                      ? 'bg-amber-500/20 text-amber-350 border border-amber-500/35' 
                      : 'bg-slate-850 text-slate-500 border border-slate-800'
                }`}>
                  {isClaimed ? 'CLAIMED' : 'LOCKED'}
                </span>
              </div>

              {isCurrentClaimable && (
                <span className="absolute -inset-[1px] rounded-2xl border border-amber-400/35 animate-ping pointer-events-none" />
              )}
            </div>
          );
        })()}
      </div>

      {/* Claim Action Button */}
      {status.canClaim ? (
        <button
          onClick={handleClaim}
          disabled={isClaiming}
          className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2 active:scale-95 transition-all duration-200 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 min-h-[48px]"
          aria-label="Claim Daily Streak Reward"
        >
          <Gift className="w-4 h-4" />
          <span>{isClaiming ? 'Claiming...' : 'Claim Daily Streak Reward'}</span>
        </button>
      ) : (
        <div className="w-full h-12 bg-slate-900/50 border border-slate-900 rounded-2xl flex items-center justify-center gap-2 text-slate-500 text-xs font-bold font-mono min-h-[48px]">
          <Clock className="w-4 h-4 text-slate-650" />
          <span>Unlocks tomorrow (Streak Maintained)</span>
        </div>
      )}

      {/* Day 7 Fullscreen Guaranteed Gold Card Flip/Reveal Overlay */}
      {rewardDrawnCard && (
        <div className="absolute inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-slate-950/95 backdrop-blur-md animate-fade-in">
          {/* Ambient Lighting Background */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(234,179,8,0.18)_0%,transparent_70%)] pointer-events-none animate-pulse" />

          <div className="flex flex-col items-center gap-8 z-10 w-full max-w-[380px] animate-scale-up">
            <div className="flex flex-col items-center text-center gap-1">
              <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest leading-none">
                Day 7 Streak Milestone Reached!
              </span>
              <h2 className="text-xl font-black text-white uppercase tracking-tight mt-1">
                Guaranteed Gold Reward
              </h2>
            </div>

            {/* Showcase the Card */}
            <div className="relative group">
              <div className="absolute inset-0 -m-3 blur-xl opacity-80 rounded-2xl bg-yellow-500/20 shadow-[0_0_40px_rgba(234,179,8,0.2)] pointer-events-none" />
              <div className="relative z-10 shadow-2xl">
                <BallCard
                  card={(rewardDrawnCard.card || rewardDrawnCard) as Card}
                  size="lg"
                  fullArt={true}
                />
              </div>
            </div>

            {/* Rarity and name detail */}
            <div className="flex flex-col items-center text-center gap-0.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-yellow-400">
                Gold Tier Reward
              </span>
              <span className="text-lg font-black text-white uppercase tracking-tight">
                {((rewardDrawnCard.card || rewardDrawnCard) as Card).name}
              </span>
            </div>

            {/* Close button */}
            <button
              onClick={() => setRewardDrawnCard(null)}
              className="w-full h-12 bg-yellow-600 hover:bg-yellow-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 cursor-pointer shadow-md shadow-yellow-950/20 min-h-[48px]"
            >
              Add to Collection
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
