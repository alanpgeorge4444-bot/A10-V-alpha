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
 *   - Persisted in localStorage under 'a10_starter_squad_state'
 *   - Consumed by StarterSquadBanner (EventDraws) and StarterOnboardingPopup
 *   - Prepared for Stage 10H (White Ball economy split)
 */
import { create } from 'zustand';

const STORAGE_KEY = 'a10_starter_squad_state';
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
  /** Called on first claim — activates the entitlement and shows popup */
  claimStarterPack: () => void;
  /** Decrements one draw — call after each successful starter draw */
  consumeStarterDraw: () => void;
  /** Dismiss the onboarding popup */
  dismissOnboardingPopup: () => void;
  /**
   * DEV ONLY — Resets starter recruitment state to a fresh claimed state (15 draws).
   * Blocked if any draws are still remaining (prevents invalid stacking).
   * Never call this from production code paths.
   */
  resetForTesting: () => 'ok' | 'blocked';
}

const loadState = (): Pick<StarterSquadState, 'claimed' | 'drawsRemaining' | 'completed' | 'showOnboardingPopup'> => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        claimed: parsed.claimed ?? false,
        drawsRemaining: parsed.drawsRemaining ?? TOTAL_STARTER_DRAWS,
        completed: parsed.completed ?? false,
        showOnboardingPopup: parsed.showOnboardingPopup ?? false,
      };
    }
  } catch {
    // Fallback on corrupted data
  }
  return {
    claimed: false,
    drawsRemaining: TOTAL_STARTER_DRAWS,
    completed: false,
    showOnboardingPopup: false,
  };
};

const persist = (state: Pick<StarterSquadState, 'claimed' | 'drawsRemaining' | 'completed' | 'showOnboardingPopup'>) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage write failure — non-fatal
  }
};

export const useStarterSquadStore = create<StarterSquadState>((set, get) => {
  const initial = loadState();

  return {
    ...initial,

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
      persist(next);
    },

    consumeStarterDraw: () => {
      const state = get();
      if (!state.claimed || state.completed) return;

      const nextRemaining = Math.max(0, state.drawsRemaining - 1);
      const nextCompleted = nextRemaining === 0;

      const next = {
        claimed: state.claimed,
        drawsRemaining: nextRemaining,
        completed: nextCompleted,
        showOnboardingPopup: state.showOnboardingPopup,
      };
      set(next);
      persist(next);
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
      persist(next);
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
      persist(next);
      return 'ok';
    },
  };
});

export { TOTAL_STARTER_DRAWS };
