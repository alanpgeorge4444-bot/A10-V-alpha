import { supabase } from '@/lib/supabase';
import { safeServiceCall, parseSupabaseError } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { Session, User } from '@supabase/supabase-js';
import type { UserProfile } from '@/types';

// Mock values for local developer mode exploration
const MOCK_USER_ID = '00000000-0000-0000-0000-000000000000';
const MOCK_EMAIL = 'manager@a10.com';
const MOCK_USERNAME = 'manager10';

let cachedMockSession: boolean = import.meta.env.DEV && typeof localStorage !== 'undefined' ? localStorage.getItem('a10-mock-session') === 'true' : false;

const authListeners = new Set<(session: Session | null) => void>();


export const authService = {
  /**
   * Returns current active authenticated session metadata
   */
  getSession: (): Promise<ApiResponse<Session | null>> => {
    return safeServiceCall(async () => {
      // Developer bypass check
      if (cachedMockSession) {
        return {
          access_token: 'mock-token-secret-10',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-refresh',
          user: {
            id: MOCK_USER_ID,
            email: MOCK_EMAIL,
            aud: 'authenticated',
            role: 'authenticated',
            created_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: { username: MOCK_USERNAME },
          } as User,
        } as Session;
      }

      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    });
  },

  /**
   * Retrieves the current auth user metadata
   */
  getCurrentUser: (): Promise<ApiResponse<User | null>> => {
    return safeServiceCall(async () => {
      if (cachedMockSession) {
        return {
          id: MOCK_USER_ID,
          email: MOCK_EMAIL,
          aud: 'authenticated',
          role: 'authenticated',
          created_at: new Date().toISOString(),
          app_metadata: {},
          user_metadata: { username: MOCK_USERNAME },
        } as User;
      }

      const { data, error } = await supabase.auth.getUser();
      if (error) throw error;
      return data.user;
    });
  },

  /**
   * Retrieves the public user profile from the database
   * @param userId UUID of the user
   */
  getUserProfile: (userId: string): Promise<ApiResponse<UserProfile | null>> => {
    return safeServiceCall(async () => {
      // Lazy load profile service to avoid circular dependency potential
      const { getMockProfile, mapProfileRow } = await import('@/services/profile/profileService');

      if (userId === MOCK_USER_ID) {
        return getMockProfile();
      }

      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      let attempts = 0;
      let data = null;
      let error = null;

      while (attempts < 3) {
        const response = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle();

        data = response.data;
        error = response.error;

        if (data) {
          if (isDev) {
            console.log('[DEV-DIAGNOSTIC] Profile creation succeeded', data);
          }
          break;
        }

        attempts++;
        if (attempts < 3) {
          if (isDev) {
            console.log(`[DEV-DIAGNOSTIC] Profile creation pending - retrying (${attempts}/3) in 500ms...`);
          }
          await new Promise(r => setTimeout(r, 500));
        }
      }

      if (error && !data) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Profile creation failed:', error.message);
        }
        throw error;
      }

      if (!data) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Profile creation failed: row not found after retries');
        }
        return null;
      }

      if (import.meta.env.DEV) {
        console.log('[DEV-DIAGNOSTIC] Economy values loaded from DB');
        console.log('[DEV-DIAGNOSTIC] Default profile creation prevented');
      }

      return mapProfileRow(data);
    });
  },

  /**
   * Resolves a lowercase username to its associated registration email address.
   * @param username Lowercase manager username
   */
  resolveUsernameToEmail: (username: string): Promise<ApiResponse<string | null>> => {
    return safeServiceCall(async () => {
      const trimmed = username.trim().toLowerCase();
      if (trimmed === 'manager' || trimmed === MOCK_USERNAME) {
        return MOCK_EMAIL;
      }

      const { data, error } = await supabase.rpc('resolve_username_to_email', {
        p_username: trimmed,
      });
      if (error) throw error;
      return data;
    });
  },

  /**
   * Signs up a new manager using email, password, and chosen username.
   */
  signUp: (
    username: string,
    email: string,
    password: string,
    referralCode?: string
  ): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      const normalizedUsername = username.trim().toLowerCase();
      
      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Signup request started', { username: normalizedUsername, email });
      }

      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: normalizedUsername,
            referred_by: referralCode ? referralCode.trim() : null,
          },
        },
      });

      if (error) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Supabase signup failed:', error.message);
        }
        throw error;
      }

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Supabase signup success:', data);
      }
      return data;
    });
  },

  /**
   * Authenticates a user using email OR username + password
   */
  login: async (
    identifier: string,
    password: string
  ): Promise<ApiResponse<any>> => {
    const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                  (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Login request started', { identifier });
    }

    try {
      const trimmedId = identifier.trim().toLowerCase();
      
      // Developer bypass credentials
      if (import.meta.env.DEV && (trimmedId === 'manager' || trimmedId === MOCK_EMAIL) && password === 'password') {
        localStorage.setItem('a10-mock-session', 'true');
        cachedMockSession = true;
        const session = {
          access_token: 'mock-token-secret-10',
          token_type: 'bearer',
          expires_in: 3600,
          refresh_token: 'mock-refresh',
          user: {
            id: MOCK_USER_ID,
            email: MOCK_EMAIL,
            aud: 'authenticated',
            role: 'authenticated',
            created_at: new Date().toISOString(),
            app_metadata: {},
            user_metadata: { username: MOCK_USERNAME },
          } as User,
        } as Session;

        authListeners.forEach((listener) => {
          try {
            listener(session);
          } catch (err) {
            console.error('[DEV-DIAGNOSTIC] Auth listener throw:', err);
          }
        });

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Developer login bypass success', { session });
        }

        return {
          success: true,
          data: { session, user: session.user },
          error: null,
        };
      }

      let email = identifier.trim();
      
      if (!email.includes('@')) {
        const resolvedEmailRes = await authService.resolveUsernameToEmail(email);
        if (!resolvedEmailRes.success || !resolvedEmailRes.data) {
          if (isDev) {
            console.log('[DEV-DIAGNOSTIC] Login failed: Username not found');
          }
          return {
            success: false,
            data: null,
            error: {
              message: 'Username not found. Please verify your username or register a new account.',
              code: 'USERNAME_NOT_FOUND',
              details: null,
            },
          };
        }
        email = resolvedEmailRes.data;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Supabase login failed:', error.message);
        }
        return {
          success: false,
          data: null,
          error: parseSupabaseError(error),
        };
      }

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Supabase login succeeded', data);
      }

      return {
        success: true,
        data,
        error: null,
      };
    } catch (err: any) {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Login exception occurred:', err);
      }
      return {
        success: false,
        data: null,
        error: parseSupabaseError(err),
      };
    }
  },

  /**
   * Signs the user out of the Supabase instance
   */
  signOut: (): Promise<ApiResponse<void>> => {
    return safeServiceCall(async () => {
      localStorage.removeItem('a10-mock-session');
      cachedMockSession = false;
      authListeners.forEach((listener) => {
        try {
          listener(null);
        } catch (err) {
          console.error('[DEV-DIAGNOSTIC] Auth listener throw:', err);
        }
      });
      try {
        await supabase.auth.signOut();
      } catch (e) {
        // Silently catch in mock mode
      }
    });
  },

  subscribeToAuthChanges: (
    callback: (session: Session | null) => void
  ) => {
    authListeners.add(callback);
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!cachedMockSession) {
          callback(session);
        }
      }
    );

    // If mock session is active, notify listener immediately
    if (cachedMockSession) {
      authService.getSession().then((res) => {
        if (res.success && res.data) {
          callback(res.data);
        }
      });
    }

    return {
      unsubscribe: () => {
        subscription.unsubscribe();
        authListeners.delete(callback);
      }
    };
  },

  /**
   * Caches and exposes current mock session status in memory to bypass localStorage disk reads.
   */
  isMockSession: (): boolean => {
    return cachedMockSession;
  },
};

export default authService;
