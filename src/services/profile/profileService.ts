import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { UserProfile, Mission } from '@/types';
import type { Database } from '@/types/database';

// Mock IDs matching authService.ts
const MOCK_USER_ID = '00000000-0000-0000-0000-000000000000';
const MOCK_USERNAME = 'manager10';

/**
 * Gets the persistent mock profile from localStorage.
 */
export const getMockProfile = (): UserProfile => {
  const stored = localStorage.getItem('a10_mock_profile');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (import.meta.env.DEV) {
        console.log('[DEV-DIAGNOSTIC] Default profile creation prevented');
      }
      // Guarantee role support for stale local mock profile caches
      if (!parsed.role) {
        parsed.role = 'admin';
        localStorage.setItem('a10_mock_profile', JSON.stringify(parsed));
      }
      return parsed;
    } catch {
      // Fallback on parse failure
    }
  }
  const defaultMock: UserProfile = {
    id: MOCK_USER_ID,
    username: MOCK_USERNAME,
    avatarUrl: undefined,
    drawCredits: 500,
    rewardTickets: 0,
    referralCode: 'A10-MOCK10',
    referredById: undefined,
    claimedInviteMilestones: [],
    createdAt: new Date().toISOString(),
    role: 'admin',
    
    displayName: null,
    bio: null,
    favoriteCardId: null,
    avatarType: 'avatar_1',
    bannerType: 'banner_default',
    level: 1,
    xp: 0,
    wins: 0,
    losses: 0,
    collectionCount: 0,
    squadPower: 0,
    lastActiveAt: new Date().toISOString(),

    dailyStreak: 0,
    lastClaimedDate: null,
    missions: [],
    starterClaimed: false,
    starterDrawsRemaining: 15,
    starterCompleted: false,
    starterPackCompleted: false,
    starterDrawsUsed: 0,
    starterPackCompletedAt: null,
    starterShowOnboarding: false,
  };
  localStorage.setItem('a10_mock_profile', JSON.stringify(defaultMock));
  return defaultMock;
};

/**
 * Persists changes to the mock profile in localStorage.
 */
export const saveMockProfile = (profile: UserProfile): void => {
  localStorage.setItem('a10_mock_profile', JSON.stringify(profile));
};

/**
 * Maps a database profiles row onto the UserProfile TS interface.
 */
export const mapProfileRow = (row: Database['public']['Tables']['profiles']['Row']): UserProfile => {
  if (import.meta.env.DEV) {
    if (row.draw_credits === 0) {
      console.log('[DEV-DIAGNOSTIC] Detected valid zero balance');
    }
    if (row.reward_tickets === 0) {
      console.log('[DEV-DIAGNOSTIC] Detected valid zero balance');
    }
    if (row.draw_credits !== null && row.draw_credits !== undefined) {
      console.log('[DEV-DIAGNOSTIC] Fallback initialization blocked');
    }
  }
  return {
    id: row.id,
    username: row.username,
    avatarUrl: row.avatar_url || undefined,
    drawCredits: row.draw_credits ?? 500,
    rewardTickets: row.reward_tickets ?? 0,
    referralCode: row.referral_code,
    referredById: row.referred_by_id || undefined,
    claimedInviteMilestones: row.claimed_invite_milestones ?? [],
    createdAt: row.created_at,
    role: (row.role as 'player' | 'admin') || 'player',
    
    displayName: row.display_name,
    bio: row.bio,
    favoriteCardId: row.favorite_card_id,
    avatarType: row.avatar_type || 'avatar_1',
    bannerType: row.banner_type || 'banner_default',
    level: row.level ?? 1,
    xp: row.xp ?? 0,
    wins: row.wins ?? 0,
    losses: row.losses ?? 0,
    collectionCount: row.collection_count ?? 0,
    squadPower: row.squad_power ?? 0,
    lastActiveAt: row.last_active_at || row.created_at,

    dailyStreak: row.daily_streak ?? 0,
    lastClaimedDate: row.last_claimed_date ?? null,
    missions: (row.missions as unknown as Mission[]) ?? [],
    starterClaimed: row.starter_claimed ?? false,
    starterDrawsRemaining: row.starter_draws_remaining !== undefined && row.starter_draws_remaining !== null
      ? row.starter_draws_remaining
      : ((row.starter_claimed ?? false) ? 0 : 15),
    starterCompleted: row.starter_pack_completed ?? row.starter_completed ?? false,
    starterPackCompleted: row.starter_pack_completed ?? false,
    starterDrawsUsed: row.starter_draws_used ?? 0,
    starterPackCompletedAt: row.starter_pack_completed_at ?? null,
    starterShowOnboarding: row.starter_show_onboarding ?? false,
  };
};

export const profileService = {
  /**
   * Fetches profile by user UUID.
   */
  fetchProfile: (userId: string): Promise<ApiResponse<UserProfile>> => {
    return safeServiceCall(async () => {
      if (localStorage.getItem('a10-mock-session') === 'true' || userId === MOCK_USER_ID) {
        return getMockProfile();
      }
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error) throw error;
      if (!data) throw new Error('Profile not found.');
      return mapProfileRow(data);
    });
  },

  /**
   * Updates profile database record with user options.
   */
  updateProfile: (userId: string, updates: Partial<UserProfile>): Promise<ApiResponse<UserProfile>> => {
    return safeServiceCall(async () => {
      if (localStorage.getItem('a10-mock-session') === 'true' || userId === MOCK_USER_ID) {
        const profile = getMockProfile();
        const updated = {
          ...profile,
          ...updates,
          // Re-force static values
          id: profile.id,
        };
        saveMockProfile(updated);
        return updated;
      }

      // Convert camelCase properties back to snake_case for Supabase
      const dbUpdates: Database['public']['Tables']['profiles']['Update'] = {
        updated_at: new Date().toISOString()
      };
      if (updates.username !== undefined) dbUpdates.username = updates.username;
      if (updates.displayName !== undefined) dbUpdates.display_name = updates.displayName;
      if (updates.drawCredits !== undefined) dbUpdates.draw_credits = updates.drawCredits;
      if (updates.rewardTickets !== undefined) dbUpdates.reward_tickets = updates.rewardTickets;
      if (updates.bio !== undefined) dbUpdates.bio = updates.bio;
      if (updates.avatarType !== undefined) dbUpdates.avatar_type = updates.avatarType;
      if (updates.bannerType !== undefined) dbUpdates.banner_type = updates.bannerType;
      if (updates.favoriteCardId !== undefined) dbUpdates.favorite_card_id = updates.favoriteCardId;
      if (updates.level !== undefined) dbUpdates.level = updates.level;
      if (updates.xp !== undefined) dbUpdates.xp = updates.xp;
      if (updates.wins !== undefined) dbUpdates.wins = updates.wins;
      if (updates.losses !== undefined) dbUpdates.losses = updates.losses;
      if (updates.collectionCount !== undefined) dbUpdates.collection_count = updates.collectionCount;
      if (updates.squadPower !== undefined) dbUpdates.squad_power = updates.squadPower;
      if (updates.lastActiveAt !== undefined) dbUpdates.last_active_at = updates.lastActiveAt;

      if (updates.dailyStreak !== undefined) dbUpdates.daily_streak = updates.dailyStreak;
      if (updates.lastClaimedDate !== undefined) dbUpdates.last_claimed_date = updates.lastClaimedDate;
      if (updates.missions !== undefined) dbUpdates.missions = updates.missions as unknown as Database['public']['Tables']['profiles']['Update']['missions'];
      if (updates.starterClaimed !== undefined) dbUpdates.starter_claimed = updates.starterClaimed;
      if (updates.starterDrawsRemaining !== undefined) dbUpdates.starter_draws_remaining = updates.starterDrawsRemaining;
      if (updates.starterCompleted !== undefined) dbUpdates.starter_completed = updates.starterCompleted;
      if (updates.starterPackCompleted !== undefined) dbUpdates.starter_pack_completed = updates.starterPackCompleted;
      if (updates.starterDrawsUsed !== undefined) dbUpdates.starter_draws_used = updates.starterDrawsUsed;
      if (updates.starterPackCompletedAt !== undefined) dbUpdates.starter_pack_completed_at = updates.starterPackCompletedAt;
      if (updates.starterShowOnboarding !== undefined) dbUpdates.starter_show_onboarding = updates.starterShowOnboarding;

      const { data, error } = await supabase
        .from('profiles')
        .update(dbUpdates)
        .eq('id', userId)
        .select('*')
        .single();

      if (error) throw error;
      return mapProfileRow(data);
    });
  },

  /**
   * Resolves a public user profile using username (case-insensitive).
   */
  fetchPublicProfile: (username: string): Promise<ApiResponse<UserProfile>> => {
    return safeServiceCall(async () => {
      const lowerUsername = username.trim().toLowerCase();
      if (localStorage.getItem('a10-mock-session') === 'true' || lowerUsername === 'manager' || lowerUsername === MOCK_USERNAME) {
        return getMockProfile();
      }
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .ilike('username', lowerUsername)
        .single();

      if (error) throw error;
      if (!data) throw new Error('Manager profile not found.');
      return mapProfileRow(data);
    });
  },

  /**
   * Sets the user's favorite showcase Ball.
   */
  updateFavoriteCard: (userId: string, cardId: string | null): Promise<ApiResponse<UserProfile>> => {
    return profileService.updateProfile(userId, { favoriteCardId: cardId });
  },

  /**
   * Touches the profile activity tracker.
   */
  updateLastActive: (userId: string): Promise<ApiResponse<void>> => {
    return safeServiceCall(async () => {
      const timestamp = new Date().toISOString();
      if (localStorage.getItem('a10-mock-session') === 'true' || userId === MOCK_USER_ID) {
        const profile = getMockProfile();
        profile.lastActiveAt = timestamp;
        saveMockProfile(profile);
        return;
      }
      await supabase
        .from('profiles')
        .update({ last_active_at: timestamp })
        .eq('id', userId);
    });
  },
};
export default profileService;
