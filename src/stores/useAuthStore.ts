import { create } from 'zustand';
import { authService } from '@/services/auth/authService';
import { useUserStore } from './useUserStore';
import { useUiStore } from './useUiStore';
import { logger } from '@/utils/logger';
import { queryClient } from '@/lib/queryClient';
import { useProgressionStore } from './useProgressionStore';
import { useStarterSquadStore } from './useStarterSquadStore';
import { useBattleStore } from './useBattleStore';

interface AuthState {
  isAuthenticated: boolean;
  userId: string | null;
  sessionToken: string | null;
  isLoading: boolean;
  isHydrated: boolean;
  login: (token: string, userId: string) => void;
  logout: () => Promise<void>;
  setLoading: (isLoading: boolean) => void;
  initializeAuth: () => () => void;
}

let inFlightProfileFetchUserId: string | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  isAuthenticated: false, // Default to false until verification is complete
  userId: null,
  sessionToken: null,
  isLoading: true, // Start in loading state during hydration
  isHydrated: false,

  login: (token, userId) => {
    set({ isAuthenticated: true, sessionToken: token, userId });
  },

  logout: async () => {
    set({ isLoading: true });
    try {
      await authService.signOut();
      useUserStore.getState().setProfile(null);
      
      // Reset progression, starter squad, and battle states
      useProgressionStore.getState().resetProgression();
      useStarterSquadStore.getState().resetStarterSquad();
      useBattleStore.getState().resetBattleState();

      // Clear React Query cache completely
      queryClient.clear();

      set({
        isAuthenticated: false,
        sessionToken: null,
        userId: null,
      });
    } catch (err) {
      logger.error('AUTH', 'Error during sign out procedure:', err);
    } finally {
      set({ isLoading: false });
    }
  },

  setLoading: (isLoading) => set({ isLoading }),

  /**
   * Orchestrates Supabase authentication state and profile synchronization.
   * Runs on application load and returns an unsubscribe function.
   */
  initializeAuth: () => {
    logger.debug('AUTH', 'Initializing Supabase Auth listeners...');

    // 1. Fetch initial active session from Supabase storage
    authService.getSession().then(async (response) => {
      try {
        if (response.success && response.data) {
          const session = response.data;
          const userId = session.user.id;
          const token = session.access_token;
          
          logger.info('AUTH', `Session recovered on start. User: ${userId}`);

          if (inFlightProfileFetchUserId === userId) {
            logger.info('AUTH', `Profile fetch already in progress for user ${userId}. Skipping duplicate.`);
            return;
          }
          inFlightProfileFetchUserId = userId;

          // Sync database profile
          if (import.meta.env.DEV) {
            console.log('[DEV-DIAGNOSTIC] Profile hydration started');
          }
          useUserStore.getState().setLoading(true);
          const profileRes = await authService.getUserProfile(userId);
          useUserStore.getState().setLoading(false);
          inFlightProfileFetchUserId = null;

          if (profileRes.success && profileRes.data) {
            useUserStore.getState().setProfile(profileRes.data);
            set({
              isAuthenticated: true,
              userId,
              sessionToken: token,
              isLoading: false,
              isHydrated: true,
            });
            return;
          } else {
            logger.warn('AUTH', `Profile missing for user ${userId} on initialization.`);
            useUiStore.getState().showToast(
              'Profile not found in database. Please register a new club or verify your schema.',
              'error'
            );
          }
        }
      } catch (err) {
        inFlightProfileFetchUserId = null;
        logger.error('AUTH', 'Initial session restoration check failed:', err);
      }

      // Default state if no session or profile fetch fails
      set({
        isAuthenticated: false,
        userId: null,
        sessionToken: null,
        isLoading: false,
        isHydrated: true,
      });
    });

    // 2. Subscribe to Supabase auth updates (re-auth, sign out, token refresh)
    const subscription = authService.subscribeToAuthChanges(async (session) => {
      const currentState = get();

      if (session) {
        const userId = session.user.id;
        const token = session.access_token;

        // Skip fetching profile again if already verified and matching
        if (currentState.isAuthenticated && currentState.userId === userId) {
          set({ sessionToken: token }); // Just update access token
          if (import.meta.env.DEV) {
            console.log('[DEV-DIAGNOSTIC] Hydration race condition prevented');
          }
          return;
        }

        if (inFlightProfileFetchUserId === userId) {
          logger.info('AUTH', `Profile fetch already in-flight for user ${userId}. Skipping duplicate subscription call.`);
          return;
        }
        inFlightProfileFetchUserId = userId;

        logger.info('AUTH', `Auth subscription triggered sign-in. User: ${userId}`);
        
        if (import.meta.env.DEV) {
          console.log('[DEV-DIAGNOSTIC] Profile hydration started');
        }
        useUserStore.getState().setLoading(true);
        const profileRes = await authService.getUserProfile(userId);
        useUserStore.getState().setLoading(false);
        inFlightProfileFetchUserId = null;

        if (profileRes.success && profileRes.data) {
          useUserStore.getState().setProfile(profileRes.data);
          set({
            isAuthenticated: true,
            userId,
            sessionToken: token,
            isLoading: false,
            isHydrated: true,
          });
        } else {
          // If profile could not be found, sign out to prevent broken state
          logger.warn('AUTH', `Profile missing for user ${userId}. Logging out.`);
          useUiStore.getState().showToast(
            'Profile not found in database. Please register a new club or verify your schema.',
            'error'
          );
          authService.signOut();
        }
      } else {
        inFlightProfileFetchUserId = null;
        if (currentState.isAuthenticated) {
          logger.info('AUTH', 'Auth subscription triggered sign-out.');
          useUserStore.getState().setProfile(null);
          set({
            isAuthenticated: false,
            userId: null,
            sessionToken: null,
            isLoading: false,
            isHydrated: true,
          });
        }
      }
    });

    return () => {
      logger.debug('AUTH', 'Tearing down Supabase Auth subscription.');
      subscription.unsubscribe();
    };
  },
}));
