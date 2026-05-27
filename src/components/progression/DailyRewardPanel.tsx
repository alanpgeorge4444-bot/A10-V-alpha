import React, { useState } from 'react';
import { useUserStore } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import { useProgressionStore, DAILY_REWARDS_CONFIG } from '@/stores/useProgressionStore';
import type { DailyReward } from '@/stores/useProgressionStore';
import { Coins, Ticket, Sparkles, Check, Clock, Gift } from 'lucide-react';
import { BallCard } from '@/components/ball/BallCard';
import { audioManager } from '@/utils/audioManager';
import { getResolvedCardAudio } from '@/services/cards/cardSchemaService';
import type { UserCard, Card } from '@/types';

export const DailyRewardPanel: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const { addCredits, addTickets } = useUserStore();
  const showToast = useUiStore((state) => state.showToast);
  const showNotification = useUiStore((state) => state.showNotification);
  
  const { streakCount, checkDailyStatus, claimDailyReward } = useProgressionStore();
  
  const [isClaiming, setIsClaiming] = useState(false);
  const [rewardDrawnCard, setRewardDrawnCard] = useState<UserCard | null>(null);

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

  return (
    <section className="bg-slate-950/50 border border-slate-900 rounded-3xl p-5 shadow-2xl flex flex-col gap-4 relative overflow-hidden select-none">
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

      {/* Streak Progression Row */}
      <div className="grid grid-cols-7 gap-1.5 py-1">
        {DAILY_REWARDS_CONFIG.map((reward) => {
          const isClaimed = streakCount >= reward.day && (!status.canClaim || reward.day !== streakCount);
          const isCurrentClaimable = status.canClaim && reward.day === claimableDay;

          return (
            <div
              key={reward.day}
              className={`flex flex-col items-center justify-between p-2 rounded-xl border aspect-[1/1.4] transition-all relative ${
                isClaimed
                  ? 'bg-slate-950/80 border-slate-900 text-slate-500 opacity-60'
                  : isCurrentClaimable
                  ? 'bg-emerald-950/20 border-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.15)] text-emerald-400 animate-pulse'
                  : 'bg-slate-900/40 border-slate-900 text-slate-400'
              }`}
            >
              {/* Day indicator */}
              <span className="text-[8px] font-black uppercase tracking-wider">D{reward.day}</span>
              
              {/* Reward Value Display */}
              <div className="my-1 flex items-center justify-center">
                {isClaimed ? (
                  <div className="w-7 h-7 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-500">
                    <Check className="w-3.5 h-3.5" />
                  </div>
                ) : (
                  getRewardIcon(reward)
                )}
              </div>

              {/* Amount or short label */}
              <span className="text-[7.5px] font-black truncate max-w-full font-mono text-center">
                {reward.rewardType === 'gold_card' ? 'GOLD' : `+${reward.rewardAmount}`}
              </span>

              {/* Pulsing ring for active day */}
              {isCurrentClaimable && (
                <span className="absolute -inset-[1px] rounded-xl border border-emerald-400/35 animate-ping pointer-events-none" />
              )}
            </div>
          );
        })}
      </div>

      {/* Claim Action Button */}
      {status.canClaim ? (
        <button
          onClick={handleClaim}
          disabled={isClaiming}
          className="w-full h-12 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-widest rounded-2xl shadow-lg shadow-emerald-900/20 flex items-center justify-center gap-2 active:scale-95 transition-all duration-200 cursor-pointer"
        >
          <Gift className="w-4 h-4" />
          <span>{isClaiming ? 'Claiming...' : 'Claim Daily Streak Reward'}</span>
        </button>
      ) : (
        <div className="w-full h-12 bg-slate-900/50 border border-slate-900 rounded-2xl flex items-center justify-center gap-2 text-slate-500 text-xs font-bold font-mono">
          <Clock className="w-4 h-4 text-slate-650" />
          <span>Unlocks tomorrow (Streak Maintained)</span>
        </div>
      )}

      {/* Day 7 Fullscreen Guaranteed Gold Card Flip/Reveal Overlay */}
      {rewardDrawnCard && (
        <div className="fixed inset-0 z-[100] flex flex-col items-center justify-center p-6 bg-slate-950/95 backdrop-blur-md animate-fade-in">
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
              className="w-full h-12 bg-yellow-600 hover:bg-yellow-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all active:scale-95 cursor-pointer shadow-md shadow-yellow-950/20"
            >
              Add to Collection
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
