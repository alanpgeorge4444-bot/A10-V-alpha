/**
 * useStarterSquadStore
 * ---------------------
 * Manages the one-time Starter Squad Recruitment entitlement.
 *
 * Lifecycle:
 *   unclaimed  → player has not yet claimed their starter pack
 *   active     → player has claimed and has remaining draws
 *   completed  → all 15 draws used — banner permanently hidden
 *
 * Architecture:
 *   - Synced with the Supabase profiles database table
 *   - Consumed by StarterSquadBanner (EventDraws) and StarterOnboardingPopup
 *   - Prepared for Stage 10H (White Ball economy split)
 */
import { create } from 'zustand';
import { useUserStore } from './useUserStore';
import type { UserProfile } from '@/types';

const TOTAL_STARTER_DRAWS = 15;

interface StarterSquadState {
  /** Has the player triggered the claim action? */
  claimed: boolean;
  /** Number of starter draws remaining (starts at 15, counts down to 0) */
  drawsRemaining: number;
  /** True when all 15 draws are done — banner disappears permanently */
  completed: boolean;
  /** Whether the onboarding popup should be shown after claiming */
  showOnboardingPopup: boolean;

  // ── Actions ──────────────────────────────────────────────────────────────────
  syncFromProfile: (profile: UserProfile | null) => void;
  resetStarterSquad: () => void;
  /** Called on first claim — activates the entitlement and shows popup */
  claimStarterPack: () => void;
  /** Decrements one draw — call after each successful starter draw */
  consumeStarterDraw: (nextRemaining: number, nextCompleted: boolean) => void;
  /** Dismiss the onboarding popup */
  dismissOnboardingPopup: () => void;
  /**
   * DEV ONLY — Resets starter recruitment state to a fresh claimed state (15 draws).
   * Blocked if any draws are still remaining (prevents invalid stacking).
   * Never call this from production code paths.
   */
  resetForTesting: () => 'ok' | 'blocked';
}

export const useStarterSquadStore = create<StarterSquadState>((set, get) => {
  return {
    claimed: false,
    drawsRemaining: TOTAL_STARTER_DRAWS,
    completed: false,
    showOnboardingPopup: false,

    syncFromProfile: (profile) => {
      if (!profile) return;
      const current = get();
      const nextClaimed = profile.starterClaimed ?? false;
      const nextDraws = (profile.starterDrawsRemaining !== undefined && profile.starterDrawsRemaining !== null)
        ? profile.starterDrawsRemaining
        : (nextClaimed ? 0 : TOTAL_STARTER_DRAWS);
      const nextCompleted = profile.starterPackCompleted ?? profile.starterCompleted ?? false;
      const nextShow = profile.starterShowOnboarding ?? false;

      if (
        current.claimed !== nextClaimed ||
        current.drawsRemaining !== nextDraws ||
        current.completed !== nextCompleted ||
        current.showOnboardingPopup !== nextShow
      ) {
        set({
          claimed: nextClaimed,
          drawsRemaining: nextDraws,
          completed: nextCompleted,
          showOnboardingPopup: nextShow,
        });
      }
    },

    resetStarterSquad: () => {
      set({
        claimed: false,
        drawsRemaining: TOTAL_STARTER_DRAWS,
        completed: false,
        showOnboardingPopup: false,
      });
    },

    claimStarterPack: () => {
      const state = get();
      if (state.claimed) return; // Already claimed — idempotent

      const next = {
        claimed: true,
        drawsRemaining: TOTAL_STARTER_DRAWS,
        completed: false,
        showOnboardingPopup: true,
      };
      set(next);

      // Save to Supabase/Zustand profile
      useUserStore.getState().updateProfile({
        starterClaimed: true,
        starterDrawsRemaining: TOTAL_STARTER_DRAWS,
        starterCompleted: false,
        starterPackCompleted: false,
        starterDrawsUsed: 0,
        starterPackCompletedAt: null,
        starterShowOnboarding: true,
      });
    },

    consumeStarterDraw: (nextRemaining: number, nextCompleted: boolean) => {
      const state = get();
      if (!state.claimed || state.completed) return;

      const next = {
        claimed: state.claimed,
        drawsRemaining: nextRemaining,
        completed: nextCompleted,
        showOnboardingPopup: state.showOnboardingPopup,
      };
      set(next);

      // Update local profile store only (avoiding database write back)
      const userStore = useUserStore.getState();
      if (userStore.profile) {
        userStore.setProfile({
          ...userStore.profile,
          starterDrawsRemaining: nextRemaining,
          starterCompleted: nextCompleted,
          starterPackCompleted: nextCompleted,
          starterDrawsUsed: TOTAL_STARTER_DRAWS - nextRemaining,
          starterPackCompletedAt: nextCompleted ? new Date().toISOString() : null,
        });
      }
    },

    dismissOnboardingPopup: () => {
      const state = get();
      const next = {
        claimed: state.claimed,
        drawsRemaining: state.drawsRemaining,
        completed: state.completed,
        showOnboardingPopup: false,
      };
      set(next);

      // Save to Supabase/Zustand profile
      useUserStore.getState().updateProfile({
        starterShowOnboarding: false,
      });
    },

    resetForTesting: () => {
      const state = get();
      // Block if a starter pack is already active (draws still remaining)
      if (state.claimed && !state.completed && state.drawsRemaining > 0) {
        return 'blocked';
      }
      const next = {
        claimed: true,
        drawsRemaining: TOTAL_STARTER_DRAWS,
        completed: false,
        showOnboardingPopup: true,
      };
      set(next);

      // Save to Supabase/Zustand profile
      useUserStore.getState().updateProfile({
        starterClaimed: true,
        starterDrawsRemaining: TOTAL_STARTER_DRAWS,
        starterCompleted: false,
        starterPackCompleted: false,
        starterDrawsUsed: 0,
        starterPackCompletedAt: null,
        starterShowOnboarding: true,
      });
      return 'ok';
    },
  };
});

// Subscribe to user store to sync starter squad state from profile
useUserStore.subscribe((state) => {
  const profile = state.profile;
  if (profile) {
    try {
      useStarterSquadStore.getState().syncFromProfile(profile);
    } catch {
      // Catch any initial store race conditions
    }
  }
});

export { TOTAL_STARTER_DRAWS };
