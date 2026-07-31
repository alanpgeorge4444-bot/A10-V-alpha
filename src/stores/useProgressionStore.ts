import { create } from 'zustand';
import { useUserStore } from './useUserStore';
import { useUiStore } from './useUiStore';
import { cardsService } from '@/services/cards/cardsService';
import type { UserCard, UserProfile, Mission } from '@/types';
import { useStarterSquadStore, TOTAL_STARTER_DRAWS } from './useStarterSquadStore';

export interface DailyReward {
  day: number;
  rewardType: 'credits' | 'tickets' | 'gold_card';
  rewardAmount: number;
  label: string;
}

export const DAILY_REWARDS_CONFIG: DailyReward[] = [
  { day: 1, rewardType: 'credits', rewardAmount: 100, label: '100 Credits' },
  { day: 2, rewardType: 'credits', rewardAmount: 150, label: '150 Credits' },
  { day: 3, rewardType: 'tickets', rewardAmount: 1, label: '1 Recruit Ticket' },
  { day: 4, rewardType: 'credits', rewardAmount: 200, label: '200 Credits' },
  { day: 5, rewardType: 'tickets', rewardAmount: 1, label: '1 Recruit Ticket' },
  { day: 6, rewardType: 'credits', rewardAmount: 250, label: '250 Credits' },
  { day: 7, rewardType: 'gold_card', rewardAmount: 1, label: 'Guaranteed Gold' },
];

const DEFAULT_MISSIONS: Mission[] = [
  {
    // Onboarding entry point — tracks 15 starter draws.
    // Uses navTarget so the panel shows "Go to Event Draws" instead of a reward claim.
    // Progress is synced live from useStarterSquadStore via syncStarterRecruitmentMission().
    id: 'starter_recruitment',
    title: 'Open Starter Pack',
    description: 'Head to Event Draws and open your 15 complimentary starter recruitment draws to build your first squad.',
    target: 15,
    current: 0,
    completed: false,
    claimed: false,
    rewardType: 'credits',
    rewardAmount: 0,
    navTarget: '/draw/events',
  },
  {
    id: 'recruit_1',
    title: 'Recruit 1 Ball',
    description: 'Draft your first Kerala cinema collectible Ball.',
    target: 1,
    current: 0,
    completed: false,
    claimed: false,
    rewardType: 'credits',
    rewardAmount: 100,
  },
  {
    id: 'open_collection',
    title: 'Open Collection',
    description: 'Visit your Roster Vault page to inspect your collectibles.',
    target: 1,
    current: 0,
    completed: false,
    claimed: false,
    rewardType: 'credits',
    rewardAmount: 50,
  },
  {
    id: 'save_squad',
    title: 'Save Squad',
    description: 'Assign/equip cards in your tactical squad lineup.',
    target: 1,
    current: 0,
    completed: false,
    claimed: false,
    rewardType: 'credits',
    rewardAmount: 100,
  },
  {
    id: 'recruit_3',
    title: 'Recruit 3 Balls',
    description: 'Draft 3 Balls in total to expand your collection.',
    target: 3,
    current: 0,
    completed: false,
    claimed: false,
    rewardType: 'tickets',
    rewardAmount: 1,
  },
];

interface ProgressionState {
  streakCount: number;
  lastClaimedDate: string | null;
  missions: Mission[];
  isClaimingDailyReward: boolean;
  syncFromProfile: (profile: UserProfile | null) => void;
  resetProgression: () => void;
  checkDailyStatus: () => { canClaim: boolean; nextDayToClaim: number; isMissed: boolean };
  claimDailyReward: (
    userId: string,
    addCredits: (amt: number) => void,
    addTickets: (amt: number) => void
  ) => Promise<{ reward: DailyReward; drawnCard: UserCard | null }>;
  incrementMissionProgress: (missionId: string, amount?: number) => void;
  /**
   * Syncs starter_recruitment mission progress directly from drawsRemaining.
   * Call this after each starter draw and on app init.
   * Avoids circular store imports by accepting the value directly.
   */
  syncStarterRecruitmentMission: (drawsUsed: number, totalDraws: number) => void;
  claimMissionReward: (
    missionId: string,
    userId: string,
    addCredits: (amt: number) => void,
    addTickets: (amt: number) => void
  ) => Promise<void>;
  resetMissions: () => void;
}

export const useProgressionStore = create<ProgressionState>((set, get) => {
  return {
    streakCount: 0,
    lastClaimedDate: null,
    missions: DEFAULT_MISSIONS,
    isClaimingDailyReward: false,

    syncFromProfile: (profile) => {
      if (!profile) return;
      const current = get();
      const nextStreak = profile.dailyStreak ?? 0;
      const nextLastClaimed = profile.lastClaimedDate ?? null;

      const profileMissions = profile.missions ?? [];
      const mergedMissions = DEFAULT_MISSIONS.map((defaultMission) => {
        const profileMission = profileMissions.find((m) => m.id === defaultMission.id);
        if (profileMission) {
          return {
            ...defaultMission,
            ...profileMission,
          };
        }
        return defaultMission;
      });

      if (
        current.streakCount !== nextStreak ||
        current.lastClaimedDate !== nextLastClaimed ||
        JSON.stringify(current.missions) !== JSON.stringify(mergedMissions)
      ) {
        set({
          streakCount: nextStreak,
          lastClaimedDate: nextLastClaimed,
          missions: mergedMissions,
        });
      }
    },

    resetProgression: () => {
      set({
        streakCount: 0,
        lastClaimedDate: null,
        missions: DEFAULT_MISSIONS,
      });
    },

    checkDailyStatus: () => {
      const state = get();
      if (!state.lastClaimedDate) {
        return { canClaim: true, nextDayToClaim: 1, isMissed: false };
      }

      const now = new Date();
      const todayStr = now.toDateString();

      if (state.lastClaimedDate === todayStr) {
        return { canClaim: false, nextDayToClaim: state.streakCount, isMissed: false };
      }

      // Check if consecutive or missed
      const d1 = new Date(state.lastClaimedDate);
      const d2 = now;
      d1.setHours(0, 0, 0, 0);
      d2.setHours(0, 0, 0, 0);
      const diffTime = Math.abs(d2.getTime() - d1.getTime());
      const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

      if (diffDays > 1) {
        // Missed a day! Next day will reset to Day 1
        return { canClaim: true, nextDayToClaim: 1, isMissed: true };
      } else {
        // Consecutive day! Next day will be current streak + 1 (caps at 7, then loops back to 1)
        const nextDay = state.streakCount >= 7 ? 1 : state.streakCount + 1;
        return { canClaim: true, nextDayToClaim: nextDay, isMissed: false };
      }
    },

    claimDailyReward: async (userId, addCredits, addTickets) => {
      const state = get();
      if (state.isClaimingDailyReward) {
        throw new Error('Claim daily reward is already in progress.');
      }

      const status = state.checkDailyStatus();
      if (!status.canClaim) {
        throw new Error('Already claimed today or cooldown active.');
      }

      set({ isClaimingDailyReward: true });

      try {
        // ─── Real (Supabase) session path ─────────────────────────────────────
        // Delegate the entire transaction to the server-side SECURITY DEFINER RPC.
        // This prevents any client-side manipulation of credits, streak, or card rewards.
        const isMockUser = import.meta.env.DEV && userId === '00000000-0000-0000-0000-000000000000';
        if (!isMockUser) {
          const { supabase } = await import('@/lib/supabase');
          const { data: rawRpcData, error: rpcError } = await supabase.rpc('claim_daily_reward_transaction');

          if (rpcError) {
            // Surface server validation errors (e.g. "Already claimed today.") clearly
            throw new Error(rpcError.message || 'Daily reward claim failed.');
          }

          // Cast from the supabase-js Json union type to the known RPC response shape
          interface DailyRewardRpcResult {
            success: boolean;
            streak: number;
            last_claimed_date: string;
            reward_type: 'credits' | 'tickets' | 'gold_card';
            reward_amount: number;
            draw_credits: number;
            reward_tickets: number;
            user_card: UserCard | null;
            xp_result: {
              leveled_up: boolean;
              level: number;
              xp: number;
              rewards: string[];
              reward_card: UserCard | null;
            } | null;
          }
          const rpcData = rawRpcData as DailyRewardRpcResult | null;

          if (!rpcData || !rpcData.success) {
            throw new Error('Daily reward claim returned an unexpected response.');
          }

          // Sync local store from the authoritative server response
          set({
            streakCount: rpcData.streak ?? state.streakCount,
            lastClaimedDate: new Date().toDateString(),
          });

          // Reflect new balances in the user store (server values are the source of truth)
          const profile = useUserStore.getState().profile;
          if (profile) {
            const nextXp = rpcData.xp_result?.xp ?? profile.xp;
            const nextLevel = rpcData.xp_result?.level ?? profile.level;

            useUserStore.getState().setProfile({
              ...profile,
              drawCredits: rpcData.draw_credits ?? profile.drawCredits,
              rewardTickets: rpcData.reward_tickets ?? profile.rewardTickets,
              dailyStreak: rpcData.streak ?? profile.dailyStreak,
              lastClaimedDate: new Date().toDateString(),
              xp: nextXp,
              level: nextLevel,
            });

            // Trigger level up animation if applicable
            if (rpcData.xp_result?.leveled_up) {
              useUiStore.getState().setLevelUpAnimationData({
                oldLevel: profile.level,
                newLevel: rpcData.xp_result.level,
                rewards: rpcData.xp_result.rewards || [],
                rewardCard: rpcData.xp_result.reward_card ? (rpcData.xp_result.reward_card.card || rpcData.xp_result.reward_card) : null,
              });
            }
          }

          // Resolve reward config from the server-returned streak day for the return value
          const serverStreak = rpcData.streak;
          const reward = DAILY_REWARDS_CONFIG.find((r) => r.day === serverStreak) ?? DAILY_REWARDS_CONFIG[0];
          const drawnCard = rpcData.user_card ?? null;

          return { reward, drawnCard };
        }

        // ─── Mock / developer session path ────────────────────────────────────
        const now = new Date();
        const todayStr = now.toDateString();

        let nextStreak = state.streakCount;
        if (status.isMissed || state.streakCount === 0 || state.streakCount >= 7) {
          nextStreak = 1;
        } else {
          nextStreak += 1;
        }

        const reward = DAILY_REWARDS_CONFIG.find((r) => r.day === nextStreak)!;
        let drawnCard: UserCard | null = null;

        const profileUpdates: Partial<UserProfile> = {
          dailyStreak: nextStreak,
          lastClaimedDate: todayStr,
        };

        // Apply the reward
        if (reward.rewardType === 'credits') {
          addCredits(reward.rewardAmount);
          profileUpdates.drawCredits = (useUserStore.getState().profile?.drawCredits ?? 0) + reward.rewardAmount;
        } else if (reward.rewardType === 'tickets') {
          addTickets(reward.rewardAmount);
          profileUpdates.rewardTickets = (useUserStore.getState().profile?.rewardTickets ?? 0) + reward.rewardAmount;
        } else if (reward.rewardType === 'gold_card') {
          const response = await cardsService.addCardOfRarity(userId, 'gold');
          if (response.error || !response.data) {
            throw new Error(response.error?.message || 'Failed to draw guaranteed Gold card.');
          }
          drawnCard = response.data;
        }

        // Save updates to mock profile store
        await useUserStore.getState().updateProfile(profileUpdates);

        // Award XP for claiming daily reward
        await useUserStore.getState().addXp(10);

        set({
          streakCount: nextStreak,
          lastClaimedDate: todayStr,
        });

        return { reward, drawnCard };
      } finally {
        set({ isClaimingDailyReward: false });
      }
    },

    incrementMissionProgress: (missionId, amount = 1) => {
      set((state) => {
        const completedMissions: string[] = [];
        const updatedMissions = state.missions.map((m) => {
          if (m.id !== missionId || m.completed) return m;

          const nextCurrent = Math.min(m.target, m.current + amount);
          const completed = nextCurrent >= m.target;
          if (completed) {
            completedMissions.push(m.title);
          }

          return {
            ...m,
            current: nextCurrent,
            completed,
          };
        });

        // We only save if there was actually a change
        const hasChanged = JSON.stringify(state.missions) !== JSON.stringify(updatedMissions);
        if (hasChanged) {
          setTimeout(() => {
            // Save updates to Supabase/Zustand profile
            useUserStore.getState().updateProfile({
              missions: updatedMissions,
            });

            // Show reward notification for completed missions
            completedMissions.forEach((title) => {
              useUiStore.getState().showNotification('info', 'Mission Completed!', {
                subtitle: title,
              });
            });
          }, 0);
          return { missions: updatedMissions };
        }
        return {};
      });
    },

    syncStarterRecruitmentMission: (drawsUsed, totalDraws) => {
      set((state) => {
        const mission = state.missions.find((m) => m.id === 'starter_recruitment');
        if (!mission) return {};

        const nextCurrent = Math.min(totalDraws, drawsUsed);
        const nextCompleted = nextCurrent >= totalDraws;
        // Auto-mark claimed when completed — no reward to claim, just self-clean
        const nextClaimed = nextCompleted;

        if (
          mission.current === nextCurrent &&
          mission.completed === nextCompleted &&
          mission.claimed === nextClaimed
        ) {
          return {}; // No change
        }

        const updatedMissions = state.missions.map((m) =>
          m.id === 'starter_recruitment'
            ? { ...m, current: nextCurrent, completed: nextCompleted, claimed: nextClaimed }
            : m
        );

        // DEV-only logging for synchronization diagnostics
        const isDev = (typeof (globalThis as unknown as { process?: { env?: { NODE_ENV?: string } } }).process !== 'undefined' && (globalThis as unknown as { process?: { env?: { NODE_ENV?: string } } }).process?.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
        if (isDev) {
          console.log('[ProgressionStore] Starter mission sync triggered', {
            drawsRemaining: totalDraws - nextCurrent,
            drawsUsed: nextCurrent,
            completed: nextCompleted,
            missionProgressUpdated: `${mission.current} -> ${nextCurrent}`
          });
        }

        // Note: Do not persist missions update to DB here to avoid a race condition where
        // default/uncompleted missions are saved before profile missions finish loading on app startup.
        // The starter pack progress is already backed up by profiles.starter_draws_remaining in the DB.
        /*
        setTimeout(() => {
          useUserStore.getState().updateProfile({
            missions: updatedMissions,
          });
        }, 0);
        */

        return { missions: updatedMissions };
      });
    },

    claimMissionReward: async (missionId, userId, addCredits, addTickets) => {
      if (userId !== useUserStore.getState().profile?.id) {
        console.warn('[ProgressionStore] Warning: userId mismatch in claimMissionReward');
      }
      const state = get();
      const mission = state.missions.find((m) => m.id === missionId);
      if (!mission || !mission.completed || mission.claimed) {
        throw new Error('Mission reward is not claimable.');
      }

      const isMockUser = (import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') || userId === '00000000-0000-0000-0000-000000000000';

      if (!isMockUser) {
        // Real Supabase RPC transaction path
        const { supabase } = await import('@/lib/supabase');
        const { data: rawRpcData, error: rpcError } = await supabase.rpc('claim_mission_reward_transaction', {
          p_mission_id: missionId,
        });

        if (rpcError) {
          throw new Error(rpcError.message || 'Mission reward claim failed.');
        }

        interface MissionRewardRpcResult {
          success: boolean;
          mission_id: string;
          draw_credits: number;
          reward_tickets: number;
          missions: Mission[];
          xp_result: {
            leveled_up: boolean;
            level: number;
            xp: number;
            rewards: string[];
            reward_card: UserCard | null;
          } | null;
        }
        const rpcData = rawRpcData as MissionRewardRpcResult | null;

        if (!rpcData || !rpcData.success) {
          throw new Error('Mission reward claim returned an unexpected response.');
        }

        const profile = useUserStore.getState().profile;
        if (profile) {
          useUserStore.getState().setProfile({
            ...profile,
            missions: rpcData.missions,
            drawCredits: rpcData.draw_credits,
            rewardTickets: rpcData.reward_tickets,
            xp: rpcData.xp_result?.xp ?? profile.xp,
            level: rpcData.xp_result?.level ?? profile.level,
          });

          // Trigger level up animation if applicable
          if (rpcData.xp_result?.leveled_up) {
            useUiStore.getState().setLevelUpAnimationData({
              oldLevel: profile.level,
              newLevel: rpcData.xp_result.level,
              rewards: rpcData.xp_result.rewards || [],
              rewardCard: rpcData.xp_result.reward_card ? (rpcData.xp_result.reward_card.card || rpcData.xp_result.reward_card) : null,
            });
          }
        }

        // Award XP toast/notification
        useUiStore.getState().showNotification('info', `+25 XP Earned`, {
          subtitle: `Mission Completed!`,
          duration: 2500,
        });

        if (mission.rewardType === 'credits') {
          useUiStore.getState().showNotification('credits_earned', 'Mission Reward Claimed', {
            subtitle: `Earned for: ${mission.title}`,
            amount: mission.rewardAmount,
          });
        } else {
          useUiStore.getState().showNotification('reward_claimed', 'Mission Reward Claimed', {
            subtitle: `Earned 1 Recruit Ticket for: ${mission.title}`,
          });
        }

        // Sync local store state
        set({ missions: rpcData.missions });
        return;
      }

      // Mock/developer path
      const updatedMissions = state.missions.map((m) => (m.id === missionId ? { ...m, claimed: true } : m));
      const profileUpdates: Partial<UserProfile> = {
        missions: updatedMissions,
      };

      // Apply reward
      if (mission.rewardType === 'credits') {
        addCredits(mission.rewardAmount);
        profileUpdates.drawCredits = (useUserStore.getState().profile?.drawCredits ?? 0) + mission.rewardAmount;
      } else if (mission.rewardType === 'tickets') {
        addTickets(mission.rewardAmount);
        profileUpdates.rewardTickets = (useUserStore.getState().profile?.rewardTickets ?? 0) + mission.rewardAmount;
      }

      // Update state
      set({ missions: updatedMissions });

      // Save updates to Supabase/Zustand profile
      await useUserStore.getState().updateProfile(profileUpdates);

      // Award XP for claiming mission reward
      useUserStore.getState().addXp(25);

      // Show reward notification
      if (mission.rewardType === 'credits') {
        useUiStore.getState().showNotification('credits_earned', 'Mission Reward Claimed', {
          subtitle: `Earned for: ${mission.title}`,
          amount: mission.rewardAmount,
        });
      } else {
        useUiStore.getState().showNotification('reward_claimed', 'Mission Reward Claimed', {
          subtitle: `Earned 1 Recruit Ticket for: ${mission.title}`,
        });
      }
    },

    resetMissions: () => {
      set({
        missions: DEFAULT_MISSIONS,
      });
      useUserStore.getState().updateProfile({
        missions: DEFAULT_MISSIONS,
      });
    },
  };
});

// Subscribe to user store to sync progression from profile
useUserStore.subscribe((state) => {
  const profile = state.profile;
  if (profile) {
    try {
      useProgressionStore.getState().syncFromProfile(profile);
    } catch {
      // Catch any initial store race conditions
    }
  }
});

// Hydration-safe reactive synchronization between stores.
// Synchronize initial state on load.
const initSync = () => {
  try {
    const starterState = useStarterSquadStore.getState();
    const drawsUsed = starterState.completed ? TOTAL_STARTER_DRAWS : TOTAL_STARTER_DRAWS - starterState.drawsRemaining;
    useProgressionStore.getState().syncStarterRecruitmentMission(drawsUsed, TOTAL_STARTER_DRAWS);
  } catch {
    // Catch any initial store race conditions
  }
};

// Run immediately after stores are hydrated/loaded.
setTimeout(initSync, 0);

// Subscribe to any changes in the starter squad store to keep progression in sync.
useStarterSquadStore.subscribe((state) => {
  const drawsUsed = state.completed ? TOTAL_STARTER_DRAWS : TOTAL_STARTER_DRAWS - state.drawsRemaining;
  useProgressionStore.getState().syncStarterRecruitmentMission(drawsUsed, TOTAL_STARTER_DRAWS);
});
