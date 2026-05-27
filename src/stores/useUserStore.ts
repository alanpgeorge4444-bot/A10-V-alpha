import { create } from 'zustand';
import type { UserProfile, UserCard } from '../types';
import { cardsService } from '@/services/cards/cardsService';
import { profileService, saveMockProfile } from '@/services/profile/profileService';
import { useUiStore } from './useUiStore';

// Level Up Threshold Curve calculation helper
export const getXpNeededForLevel = (level: number): number => {
  if (level === 1) return 50;
  if (level === 2) return 100;
  if (level === 3) return 150;
  if (level === 4) return 250;
  // Dynamic scaling for level 5 and beyond
  return 250 + (level - 4) * 150;
};

export interface LevelUpReward {
  level: number;
  rewardType: 'credits' | 'tickets' | 'gold_card';
  amount: number;
  label: string;
}

// Starter level rewards configurations
export const getLevelUpReward = (level: number): LevelUpReward | null => {
  if (level === 2) {
    return { level, rewardType: 'credits', amount: 100, label: '+100 Credits' };
  }
  if (level === 3) {
    return { level, rewardType: 'tickets', amount: 1, label: '1 Recruit Ticket' };
  }
  if (level === 5) {
    return { level, rewardType: 'gold_card', amount: 1, label: 'Guaranteed Gold Ball' };
  }
  return null;
};

interface UserState {
  profile: UserProfile | null;
  isLoading: boolean;
  setProfile: (profile: UserProfile | null) => void;
  deductCredits: (amount: number) => boolean;
  addCredits: (amount: number) => void;
  deductTickets: (amount: number) => boolean;
  addTickets: (amount: number) => void;
  /**
   * ANTI-ABUSE RULE: Any repeatable low-friction interaction must never grant XP.
   * XP must only reward meaningful progression actions (e.g., recruitment, daily check-ins, mission completions).
   */
  addXp: (amount: number) => Promise<void>;
  checkReferralVerification: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
}

export const useUserStore = create<UserState>((set, get) => ({
  profile: null, // Start with no active profile (loaded dynamically upon sign-in/hydration)
  isLoading: false,
  setProfile: (profile) => {
    if (profile && import.meta.env.DEV) {
      if (profile.drawCredits === 0) {
        console.log('[DEV-DIAGNOSTIC] Detected valid zero balance');
      }
      if (profile.rewardTickets === 0) {
        console.log('[DEV-DIAGNOSTIC] Detected valid zero balance');
      }
    }
    set({ profile });
  },
  deductCredits: (amount) => {
    const state = get();
    if (!state.profile || state.profile.drawCredits < amount) {
      return false;
    }
    const newCredits = state.profile.drawCredits - amount;
    const updatedProfile = {
      ...state.profile,
      drawCredits: newCredits,
    };
    set({ profile: updatedProfile });

    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Local cache synchronization started');
    }

    if (localStorage.getItem('a10-mock-session') === 'true' || state.profile.id === '00000000-0000-0000-0000-000000000000') {
      saveMockProfile(updatedProfile);
    } else {
      profileService.updateProfile(state.profile.id, { drawCredits: newCredits });
    }
    return true;
  },
  addCredits: (amount) => {
    const state = get();
    if (!state.profile) return;
    const newCredits = state.profile.drawCredits + amount;
    const updatedProfile = {
      ...state.profile,
      drawCredits: newCredits,
    };
    set({ profile: updatedProfile });

    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Local cache synchronization started');
    }

    if (localStorage.getItem('a10-mock-session') === 'true' || state.profile.id === '00000000-0000-0000-0000-000000000000') {
      saveMockProfile(updatedProfile);
    } else {
      profileService.updateProfile(state.profile.id, { drawCredits: newCredits });
    }
  },
  deductTickets: (amount) => {
    const state = get();
    if (!state.profile || (state.profile.rewardTickets ?? 0) < amount) {
      return false;
    }
    const newTickets = (state.profile.rewardTickets ?? 0) - amount;
    const updatedProfile = {
      ...state.profile,
      rewardTickets: newTickets,
    };
    set({ profile: updatedProfile });

    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Local cache synchronization started');
    }

    if (localStorage.getItem('a10-mock-session') === 'true' || state.profile.id === '00000000-0000-0000-0000-000000000000') {
      saveMockProfile(updatedProfile);
    } else {
      profileService.updateProfile(state.profile.id, { rewardTickets: newTickets });
    }
    return true;
  },
  addTickets: (amount) => {
    const state = get();
    if (!state.profile) return;
    const newTickets = (state.profile.rewardTickets ?? 0) + amount;
    const updatedProfile = {
      ...state.profile,
      rewardTickets: newTickets,
    };
    set({ profile: updatedProfile });

    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Local cache synchronization started');
    }

    if (localStorage.getItem('a10-mock-session') === 'true' || state.profile.id === '00000000-0000-0000-0000-000000000000') {
      saveMockProfile(updatedProfile);
    } else {
      profileService.updateProfile(state.profile.id, { rewardTickets: newTickets });
    }
  },
  addXp: async (amount: number) => {
    const state = get();
    if (!state.profile) return;

    let currentXp = state.profile.xp + amount;
    let currentLevel = state.profile.level;
    let leveledUp = false;
    const rewardLabels: string[] = [];
    let rewardCard: UserCard | null = null;

    // Check level ups
    while (currentXp >= getXpNeededForLevel(currentLevel)) {
      currentXp -= getXpNeededForLevel(currentLevel);
      currentLevel += 1;
      leveledUp = true;

      // Handle rewards labeling
      const reward = getLevelUpReward(currentLevel);
      if (reward) {
        rewardLabels.push(reward.label);
      }
    }

    // Calculate new draw credits and tickets based on rewards
    let newCredits = state.profile.drawCredits;
    let newTickets = state.profile.rewardTickets ?? 0;

    for (let lvl = state.profile.level + 1; lvl <= currentLevel; lvl++) {
      const reward = getLevelUpReward(lvl);
      if (reward) {
        if (reward.rewardType === 'credits') {
          newCredits += reward.amount;
        } else if (reward.rewardType === 'tickets') {
          newTickets += reward.amount;
        } else if (reward.rewardType === 'gold_card') {
          try {
            // Draw a Gold card from database
            const response = await cardsService.addCardOfRarity(state.profile.id, 'gold');
            if (!response.error && response.data) {
              rewardCard = response.data;
            }
          } catch (e) {
            console.error('Failed to draw gold card level-up reward:', e);
          }
        }
      }
    }

    const updatedProfile = {
      ...state.profile,
      xp: currentXp,
      level: currentLevel,
      drawCredits: newCredits,
      rewardTickets: newTickets,
    };

    // Update Zustand state
    set({ profile: updatedProfile });

    // Persist profile
    if (localStorage.getItem('a10-mock-session') === 'true' || state.profile.id === '00000000-0000-0000-0000-000000000000') {
      saveMockProfile(updatedProfile);
    } else {
      // Supabase update
      await profileService.updateProfile(state.profile.id, {
        xp: currentXp,
        level: currentLevel,
        drawCredits: newCredits,
        rewardTickets: newTickets,
      });
    }

    // Trigger UI notification toast for XP earned
    useUiStore.getState().showNotification('info', `+${amount} XP Earned`, {
      subtitle: `Level ${currentLevel} progress`,
      duration: 2500,
    });

    // Trigger level up screen overlay
    if (leveledUp) {
      useUiStore.getState().setLevelUpAnimationData({
        oldLevel: state.profile.level,
        newLevel: currentLevel,
        rewards: rewardLabels,
        rewardCard: rewardCard ? (rewardCard.card || rewardCard) : null,
      });
    }

    // Check referral verification triggers
    await get().checkReferralVerification();
  },

  checkReferralVerification: async () => {
    const state = get();
    if (!state.profile || !state.profile.referredById) return;

    if (localStorage.getItem('a10_referral_verified_sent') === 'true') {
      return;
    }

    const { level, collectionCount } = state.profile;
    
    // Dynamic import to prevent Zustand circular dependencies
    const { useProgressionStore } = await import('./useProgressionStore');
    const missions = useProgressionStore.getState().missions;
    
    const starterMissionsCompleted = missions
      .filter((m) => ['recruit_1', 'open_collection', 'save_squad'].includes(m.id))
      .every((m) => m.completed);

    if (level >= 2 && collectionCount >= 3 && starterMissionsCompleted) {
      try {
        const { referralsService } = await import('@/services/referrals/referralsService');
        const response = await referralsService.verifyReferral(state.profile.id);
        if (response.success) {
          localStorage.setItem('a10_referral_verified_sent', 'true');
          useUiStore.getState().showNotification('info', 'Club Account Verified!', {
            subtitle: 'Verification objectives complete. Inviter milestone progress updated!',
            duration: 4500,
          });
        }
      } catch (e) {
        console.error('Failed to verify referral:', e);
      }
    }
  },
  setLoading: (isLoading) => set({ isLoading }),
  updateProfile: async (updates) => {
    const state = get();
    if (!state.profile) return;
    const updatedProfile = {
      ...state.profile,
      ...updates,
    };
    set({ profile: updatedProfile });
    
    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Local cache synchronization started');
    }

    if (localStorage.getItem('a10-mock-session') === 'true' || state.profile.id === '00000000-0000-0000-0000-000000000000') {
      saveMockProfile(updatedProfile);
    } else {
      await profileService.updateProfile(state.profile.id, updates);
    }
  },
}));
