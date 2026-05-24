import { create } from 'zustand';
import { useUserStore } from './useUserStore';
import { useUiStore } from './useUiStore';
import { cardsService } from '@/services/cards/cardsService';
import { profileService } from '@/services/profile/profileService';
import type { UserCard } from '@/types';
import { useStarterSquadStore, TOTAL_STARTER_DRAWS } from './useStarterSquadStore';

export interface Mission {
  id: string;
  title: string;
  description: string;
  target: number;
  current: number;
  completed: boolean;
  claimed: boolean;
  rewardType: 'credits' | 'tickets';
  rewardAmount: number;
  /**
   * Optional: if set, the mission renders a navigation CTA instead of a reward claim button.
   * The panel will show a "Go" button that navigates to this route.
   * Used by the starter_recruitment mission (onboarding entry point, not a reward mission).
   */
  navTarget?: string;
}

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
  saveToLocalStorage: () => void;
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
  const loadInitialState = () => {
    const stored = localStorage.getItem('a10_progression_state');
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        const storedMissions: Mission[] = parsed.missions ?? [];
        
        // Merge DEFAULT_MISSIONS with stored missions based on unique id
        const mergedMissions = DEFAULT_MISSIONS.map((defaultMission) => {
          const storedMission = storedMissions.find((m) => m.id === defaultMission.id);
          if (storedMission) {
            return {
              ...defaultMission,
              ...storedMission,
            };
          }
          return defaultMission;
        });

        // DEV-only logging for hydration diagnostics
        const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
        if (isDev) {
          const storedIds = storedMissions.map((m) => m.id);
          const injectedIds = DEFAULT_MISSIONS
            .filter((m) => !storedIds.includes(m.id))
            .map((m) => m.id);

          console.log('[ProgressionStore] Hydrating progression missions');
          console.log(`[ProgressionStore] Stored missions count: ${storedMissions.length}`);
          console.log(`[ProgressionStore] Merged missions count: ${mergedMissions.length}`);
          if (injectedIds.length > 0) {
            console.log(`[ProgressionStore] Injected new mission ids:`, injectedIds);
          }
        }

        return {
          streakCount: parsed.streakCount ?? 0,
          lastClaimedDate: parsed.lastClaimedDate ?? null,
          missions: mergedMissions,
        };
      } catch (e) {
        // Fallback on parse failure
      }
    }
    return {
      streakCount: 0,
      lastClaimedDate: null,
      missions: DEFAULT_MISSIONS,
    };
  };

  const initialState = loadInitialState();

  return {
    ...initialState,

    saveToLocalStorage: () => {
      const state = get();
      localStorage.setItem(
        'a10_progression_state',
        JSON.stringify({
          streakCount: state.streakCount,
          lastClaimedDate: state.lastClaimedDate,
          missions: state.missions,
        })
      );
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
      const now = new Date();
      const todayStr = now.toDateString();

      const status = state.checkDailyStatus();
      if (!status.canClaim) {
        throw new Error('Already claimed today or cooldown active.');
      }

      let nextStreak = state.streakCount;
      if (status.isMissed || state.streakCount === 0 || state.streakCount >= 7) {
        nextStreak = 1;
      } else {
        nextStreak += 1;
      }

      const reward = DAILY_REWARDS_CONFIG.find((r) => r.day === nextStreak)!;
      let drawnCard: UserCard | null = null;

      // Apply the reward
      if (reward.rewardType === 'credits') {
        addCredits(reward.rewardAmount);
        if (localStorage.getItem('a10-mock-session') !== 'true' && userId !== '00000000-0000-0000-0000-000000000000') {
          const currentCredits = useUserStore.getState().profile?.drawCredits ?? 0;
          await profileService.updateProfile(userId, { drawCredits: currentCredits + reward.rewardAmount });
        }
      } else if (reward.rewardType === 'tickets') {
        addTickets(reward.rewardAmount);
        if (localStorage.getItem('a10-mock-session') !== 'true' && userId !== '00000000-0000-0000-0000-000000000000') {
          const currentTickets = useUserStore.getState().profile?.rewardTickets ?? 0;
          await profileService.updateProfile(userId, { rewardTickets: currentTickets + reward.rewardAmount });
        }
      } else if (reward.rewardType === 'gold_card') {
        const response = await cardsService.addCardOfRarity(userId, 'gold');
        if (response.error || !response.data) {
          throw new Error(response.error?.message || 'Failed to draw guaranteed Gold card.');
        }
        drawnCard = response.data;
      }

      // Save states
      set({
        streakCount: nextStreak,
        lastClaimedDate: todayStr,
      });
      get().saveToLocalStorage();

      // Award XP for claiming daily reward
      useUserStore.getState().addXp(10);

      return { reward, drawnCard };
    },

    incrementMissionProgress: (missionId, amount = 1) => {
      set((state) => {
        let completedMissions: string[] = [];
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
            get().saveToLocalStorage();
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
        const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
        if (isDev) {
          console.log('[ProgressionStore] Starter mission sync triggered', {
            drawsRemaining: totalDraws - nextCurrent,
            drawsUsed: nextCurrent,
            completed: nextCompleted,
            missionProgressUpdated: `${mission.current} -> ${nextCurrent}`
          });
        }

        setTimeout(() => get().saveToLocalStorage(), 0);
        return { missions: updatedMissions };
      });
    },

    claimMissionReward: async (missionId, userId, addCredits, addTickets) => {
      const state = get();
      const mission = state.missions.find((m) => m.id === missionId);
      if (!mission || !mission.completed || mission.claimed) {
        throw new Error('Mission reward is not claimable.');
      }

      // Apply reward
      if (mission.rewardType === 'credits') {
        addCredits(mission.rewardAmount);
        if (localStorage.getItem('a10-mock-session') !== 'true' && userId !== '00000000-0000-0000-0000-000000000000') {
          const currentCredits = useUserStore.getState().profile?.drawCredits ?? 0;
          await profileService.updateProfile(userId, { drawCredits: currentCredits + mission.rewardAmount });
        }
      } else if (mission.rewardType === 'tickets') {
        addTickets(mission.rewardAmount);
        if (localStorage.getItem('a10-mock-session') !== 'true' && userId !== '00000000-0000-0000-0000-000000000000') {
          const currentTickets = useUserStore.getState().profile?.rewardTickets ?? 0;
          await profileService.updateProfile(userId, { rewardTickets: currentTickets + mission.rewardAmount });
        }
      }

      // Set claimed
      set((state) => ({
        missions: state.missions.map((m) => (m.id === missionId ? { ...m, claimed: true } : m)),
      }));
      get().saveToLocalStorage();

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
      get().saveToLocalStorage();
    },
  };
});

// Hydration-safe reactive synchronization between stores.
// Synchronize initial state on load.
const initSync = () => {
  try {
    const starterState = useStarterSquadStore.getState();
    const drawsUsed = starterState.completed ? TOTAL_STARTER_DRAWS : TOTAL_STARTER_DRAWS - starterState.drawsRemaining;
    useProgressionStore.getState().syncStarterRecruitmentMission(drawsUsed, TOTAL_STARTER_DRAWS);
  } catch (e) {
    // Catch any initial store initialization race conditions
  }
};

// Run immediately after stores are hydrated/loaded.
setTimeout(initSync, 0);

// Subscribe to any changes in the starter squad store to keep progression in sync.
useStarterSquadStore.subscribe((state) => {
  const drawsUsed = state.completed ? TOTAL_STARTER_DRAWS : TOTAL_STARTER_DRAWS - state.drawsRemaining;
  useProgressionStore.getState().syncStarterRecruitmentMission(drawsUsed, TOTAL_STARTER_DRAWS);
});
