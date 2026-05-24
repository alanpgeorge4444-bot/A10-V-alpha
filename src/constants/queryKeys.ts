/**
 * TanStack Query Reusable Key Scopes Configuration
 * Organizes client caching namespaces into structured, future-scalable blocks.
 */

export const QUERY_KEYS = {
  // Authentication scopes
  AUTH: {
    SESSION: ['auth', 'session'] as const,
    USER: ['auth', 'user'] as const,
  },

  // Collectible cards and inventories scopes
  CARDS: {
    LIST: ['cards', 'master_list'] as const,
    DETAIL: (cardId: string) => ['cards', 'detail', cardId] as const,
    INVENTORY: (userId: string) => ['cards', 'inventory', userId] as const,
    MY_ROSTER: ['cards', 'inventory', 'me'] as const,
  },

  // Squad pitch formation scopes
  SQUAD: {
    USER_SQUAD: (userId: string) => ['squad', userId] as const,
    MY_SQUAD: ['squad', 'me'] as const,
  },

  // Invitations and recruits milestone scopes
  REFERRALS: {
    LIST: (userId: string) => ['referrals', 'list', userId] as const,
    MY_LIST: ['referrals', 'list', 'me'] as const,
  },

  // Player managers profiles details scopes
  PROFILES: {
    DETAIL: (userId: string) => ['profile', 'detail', userId] as const,
    MY_PROFILE: ['profile', 'detail', 'me'] as const,
  },
} as const;
