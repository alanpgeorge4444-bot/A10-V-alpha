import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUserStore } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import { useProgressionStore } from '@/stores/useProgressionStore';
import { useStarterSquadStore, TOTAL_STARTER_DRAWS } from '@/stores/useStarterSquadStore';
import type { Mission } from '@/types';
import { Coins, Ticket, Check, ChevronRight } from 'lucide-react';

export const StarterMissionsPanel: React.FC = () => {
  const navigate = useNavigate();
  const profile = useUserStore((state) => state.profile);
  const { addCredits, addTickets } = useUserStore();
  const showToast = useUiStore((state) => state.showToast);

  const { missions, claimMissionReward, syncStarterRecruitmentMission } = useProgressionStore();
  const { drawsRemaining, completed: starterCompleted } = useStarterSquadStore();
  const [claimingId, setClaimingId] = useState<string | null>(null);

  // Sync starter_recruitment mission progress from useStarterSquadStore on every render.
  // Passes values directly (no circular store import). Idempotent — skips if no change.
  React.useEffect(() => {
    const drawsUsed = starterCompleted ? TOTAL_STARTER_DRAWS : TOTAL_STARTER_DRAWS - drawsRemaining;
    syncStarterRecruitmentMission(drawsUsed, TOTAL_STARTER_DRAWS);
  }, [drawsRemaining, starterCompleted, syncStarterRecruitmentMission]);

  if (!profile) return null;

  const activeMissions = missions.filter((mission) => !(mission.completed && mission.claimed));

  if (activeMissions.length === 0) {
    return null;
  }

  const handleClaim = async (mission: Mission) => {
    if (!mission.completed || mission.claimed || claimingId) return;
    setClaimingId(mission.id);

    try {
      await claimMissionReward(mission.id, profile.id, addCredits, addTickets);
      showToast(`Claimed reward for completing "${mission.title}"!`, 'success');
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to claim mission reward.';
      showToast(errMsg, 'error');
    } finally {
      setClaimingId(null);
    }
  };

  const getRewardBadge = (mission: Mission) => {
    // nav-target missions have no reward badge
    if (mission.navTarget) return null;
    if (mission.rewardType === 'credits' && mission.rewardAmount > 0) {
      return (
        <span className="text-[9px] font-black text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-1 rounded-lg flex items-center gap-1 font-mono shrink-0">
          <Coins className="w-3 h-3 text-amber-500" />
          +{mission.rewardAmount}
        </span>
      );
    } else if (mission.rewardType === 'tickets') {
      return (
        <span className="text-[9px] font-black text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded-lg flex items-center gap-1 font-mono shrink-0">
          <Ticket className="w-3 h-3 text-emerald-500" />
          +{mission.rewardAmount} TKT
        </span>
      );
    }
    return null;
  };

  return (
    <section className="bg-slate-950/50 border border-slate-900 rounded-3xl p-5 shadow-2xl flex flex-col gap-3 relative select-none">
      {/* visual orb */}
      <div className="absolute -bottom-10 -right-10 w-24 h-24 bg-amber-500/5 rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col gap-0.5 mb-1">
        <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Tactical Directives</span>
        <h3 className="text-sm font-black text-white uppercase tracking-tight">Starter Onboarding Missions</h3>
      </div>

      {/* Missions List */}
      <div className="flex flex-col gap-2.5">
        {activeMissions.map((mission) => {
          const isCompleted = mission.completed;
          const isClaimed = mission.claimed;
          const isNavMission = !!mission.navTarget;
          const progressPercent = Math.min(100, (mission.current / mission.target) * 100);

          return (
            <div
              key={mission.id}
              className={`p-3.5 rounded-2xl border flex flex-col gap-3 transition-all ${
                isClaimed
                  ? 'bg-slate-950/45 border-slate-950/80 opacity-60 text-slate-500'
                  : isCompleted
                  ? 'bg-slate-900/60 border-slate-800 text-slate-200'
                  : 'bg-slate-900/35 border-slate-900/60 text-slate-400'
              }`}
            >
              {/* Row: Title, Reward, Status */}
              <div className="flex justify-between items-start gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className={`text-xs font-black uppercase tracking-tight ${isClaimed ? 'text-slate-500' : 'text-white'}`}>
                    {mission.title}
                  </span>
                  <span className="text-[9.5px] font-bold text-slate-400 leading-relaxed">
                    {mission.description}
                  </span>
                </div>
                {isClaimed ? (
                  <span className="text-[8px] font-black text-slate-600 border border-slate-900 px-2 py-1 rounded-lg bg-slate-950/30 uppercase tracking-wider shrink-0">
                    Claimed
                  </span>
                ) : (
                  getRewardBadge(mission)
                )}
              </div>

              {/* Progress and CTA */}
              {!isClaimed && (
                <div className="flex items-center gap-4 border-t border-slate-900/35 pt-2.5">
                  {/* Progress bar */}
                  <div className="flex-1 flex flex-col gap-1">
                    <div className="flex justify-between items-center text-[8px] font-bold text-slate-400 font-mono">
                      <span>PROGRESS</span>
                      <span>{mission.current} / {mission.target}</span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-950/60 border border-slate-900/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isCompleted ? 'bg-emerald-500' : 'bg-emerald-600/40'
                        }`}
                        style={{ width: `${progressPercent}%` }}
                      />
                    </div>
                  </div>

                  {/* Nav button (onboarding entry missions) */}
                  {isNavMission && mission.navTarget && (
                    <button
                      onClick={() => navigate(mission.navTarget!)}
                      className="h-8 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[9px] uppercase tracking-wider rounded-xl shadow-md transition-all duration-200 cursor-pointer active:scale-95 flex items-center gap-1 font-sans shrink-0"
                    >
                      <span>Go</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}

                  {/* Claim button (reward missions only) */}
                  {!isNavMission && isCompleted && (
                    <button
                      onClick={() => handleClaim(mission)}
                      disabled={claimingId === mission.id}
                      className="h-8 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[9px] uppercase tracking-wider rounded-xl shadow-md transition-all duration-200 cursor-pointer active:scale-95 flex items-center gap-1 font-sans shrink-0 animate-pulse"
                    >
                      <span>Claim</span>
                      <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}

              {/* Claimed indicator */}
              {isClaimed && (
                <div className="flex items-center gap-1.5 text-[8.5px] font-black uppercase text-slate-500 pt-1 border-t border-slate-900/15">
                  <Check className="w-3.5 h-3.5 text-slate-500" />
                  <span>Directive Finished</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
};
