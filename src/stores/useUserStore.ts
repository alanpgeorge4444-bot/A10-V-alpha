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

let profileUpdateQueue = Promise.resolve<any>(null);

const queueProfileUpdate = (userId: string, updates: Partial<UserProfile>, updatedProfile: UserProfile) => {
  const isMock = (import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') || userId === '00000000-0000-0000-0000-000000000000';
  if (isMock) {
    saveMockProfile(updatedProfile);
    return;
  }
  profileUpdateQueue = profileUpdateQueue.then(async () => {
    try {
      await profileService.updateProfile(userId, updates);
    } catch (err) {
      console.error('[UserStore] Queued profile update failed:', err);
    }
  });
};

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

    queueProfileUpdate(state.profile.id, { drawCredits: newCredits }, updatedProfile);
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

    queueProfileUpdate(state.profile.id, { drawCredits: newCredits }, updatedProfile);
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

    queueProfileUpdate(state.profile.id, { rewardTickets: newTickets }, updatedProfile);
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

    queueProfileUpdate(state.profile.id, { rewardTickets: newTickets }, updatedProfile);
  },
  addXp: async (amount: number) => {
    const initialProfile = get().profile;
    if (!initialProfile) return;

    let currentXp = initialProfile.xp + amount;
    let currentLevel = initialProfile.level;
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
    let newCredits = initialProfile.drawCredits;
    let newTickets = initialProfile.rewardTickets ?? 0;

    for (let lvl = initialProfile.level + 1; lvl <= currentLevel; lvl++) {
      const reward = getLevelUpReward(lvl);
      if (reward) {
        if (reward.rewardType === 'credits') {
          newCredits += reward.amount;
        } else if (reward.rewardType === 'tickets') {
          newTickets += reward.amount;
        } else if (reward.rewardType === 'gold_card') {
          try {
            // Draw a Gold card from database
            const response = await cardsService.addCardOfRarity(initialProfile.id, 'gold');
            if (!response.error && response.data) {
              rewardCard = response.data;
            }
          } catch (e) {
            console.error('Failed to draw gold card level-up reward:', e);
          }
        }
      }
    }

    // Re-read profile at the moment of commit to prevent overwriting parallel updates (e.g. mission progress)
    const currentProfile = get().profile;
    if (!currentProfile) return;

    const updatedProfile = {
      ...currentProfile,
      xp: currentXp,
      level: currentLevel,
      drawCredits: newCredits,
      rewardTickets: newTickets,
    };

    // Update Zustand state
    set({ profile: updatedProfile });

    // Persist profile
    queueProfileUpdate(
      currentProfile.id,
      {
        xp: currentXp,
        level: currentLevel,
        drawCredits: newCredits,
        rewardTickets: newTickets,
      },
      updatedProfile
    );

    // Trigger UI notification toast for XP earned
    useUiStore.getState().showNotification('info', `+${amount} XP Earned`, {
      subtitle: `Level ${currentLevel} progress`,
      duration: 2500,
    });

    // Trigger level up screen overlay
    if (leveledUp) {
      useUiStore.getState().setLevelUpAnimationData({
        oldLevel: initialProfile.level,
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

    if (localStorage.getItem('a10_referral_verified_sent') === 'true' || localStorage.getItem('a10_referral_verification_in_progress') === 'true') {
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
      localStorage.setItem('a10_referral_verification_in_progress', 'true');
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
      } finally {
        localStorage.removeItem('a10_referral_verification_in_progress');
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

    queueProfileUpdate(state.profile.id, updates, updatedProfile);
  },
}));
