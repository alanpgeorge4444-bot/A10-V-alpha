/**
 * TanStack Query Reusable Key Scopes Configuration
 * Organizes client caching namespaces into structured, future-scalable blocks.
 */

export const QUERY_KEYS = {
  // Collectible cards and inventories scopes
  CARDS: {
    LIST: ['cards'] as const,
    INVENTORY: (userId: string) => ['inventory', userId] as const,
  },

  // Squad pitch formation scopes
  SQUAD: {
    USER_SQUAD: (userId: string) => ['squad', userId] as const,
  },

  // Invitations and recruits milestone scopes
  REFERRALS: {
    LIST: (userId: string) => ['referrals', userId] as const,
  },

  // Player managers profiles details scopes
  PROFILES: {
    DETAIL: (userId: string) => ['profile', userId] as const,
    PUBLIC: (username: string) => ['public-profile', username] as const,
  },
} as const;
