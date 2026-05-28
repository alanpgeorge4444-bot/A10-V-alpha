// A10 Core TypeScript Definitions

export type CardRarity = 'white' | 'bronze' | 'silver' | 'gold' | 'black' | 'legend';
export type CardPosition = 'gk' | 'lb' | 'cb' | 'rb' | 'dmf' | 'cmf' | 'lwf' | 'cf' | 'rwf';
export type ReleaseType = 'standard' | 'promo' | 'seasonal' | 'limited';

export interface Card {
  id: string;
  slug: string;
  name: string;
  rarity: CardRarity;
  power: number;
  position: CardPosition;
  image_path: string;
  sound_path: string;
  collection: string;
  limited: boolean;
  release_type: ReleaseType;
  created_at: string;
  updated_at: string;
  attackingPower: number;
  defendingPower: number;

  // Unified properties for dynamic database compatibility
  overall?: number;
  image_url?: string;
  audio_url?: string | null;
  details?: string | null;
  is_active?: boolean;

  // Static/dynamic compatible properties for unified asset strategy
  image?: string;
  audio?: string | null;

  // Recruit visibility & pool control fields
  available_in_standard_pool?: boolean;
  available_in_starter_pool?: boolean;
  hidden_from_recruit?: boolean;
  event_only?: boolean;

  // future optional economy metadata (e.g. catalogValue for transfer markets / auctions)
}

export interface UserCard {
  id: string;
  user_id: string;
  card_id: string;
  card?: Card; // Joined master card metadata
  obtained_at: string;
  equipped: boolean;
  locked: boolean;
}

export interface Squad {
  id: string;
  user_id: string;
  formation: string;
  gk: string | null;  // user_card_id references
  lb: string | null;
  cb1: string | null;
  cb2: string | null;
  rb: string | null;
  dmf: string | null;
  cmf1: string | null;
  cmf2: string | null;
  lwf: string | null;
  cf: string | null;
  rwf: string | null;
  total_power: number;
  updated_at: string;
}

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
  navTarget?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  avatarUrl?: string;
  drawCredits: number;
  rewardTickets: number; // Reward Recruit Ticket currency
  referralCode: string;
  referredById?: string;
  claimedInviteMilestones?: number[];
  createdAt: string;
  role: 'player' | 'admin';

  // Expanded fields for Stage 6 User Identity
  displayName?: string | null;
  bio?: string | null;
  favoriteCardId?: string | null;
  avatarType: string;
  bannerType: string;
  level: number;
  xp: number;
  wins: number;
  losses: number;
  collectionCount: number;
  squadPower: number;
  lastActiveAt: string;

  // Sync progression columns
  dailyStreak: number;
  lastClaimedDate: string | null;
  missions: Mission[];
  starterClaimed: boolean;
  starterDrawsRemaining: number;
  starterCompleted: boolean;
  starterShowOnboarding: boolean;
  starterPackCompleted?: boolean;
  starterDrawsUsed?: number;
  starterPackCompletedAt?: string | null;
}

export interface Referral {
  id: string;
  inviter_id: string;
  invited_id: string;
  verified: boolean;
  reward_claimed: boolean;
  created_at: string;
}

export interface ReferralWithInvited extends Referral {
  invited: {
    id: string;
    username: string;
    draw_credits: number;
  };
}

export interface BattleEvent {
  time: string;
  player?: string;
  eventType: 'goal' | 'save' | 'foul' | 'tackle' | 'kickoff' | 'fulltime';
  description: string;
}

export interface Battle {
  id: string;
  home_user_id: string;
  away_user_id: string;
  home_score?: number;
  away_score?: number;
  winner_id?: string;
  match_events: BattleEvent[];
  status: 'scheduled' | 'playing' | 'completed';
  created_at: string;
}

export interface SquadPreset {
  id: string;
  name: string;
  description: string;
  slots: {
    gk: string | null;
    lb: string | null;
    cb1: string | null;
    cb2: string | null;
    rb: string | null;
    dmf: string | null;
    cmf1: string | null;
    cmf2: string | null;
    lwf: string | null;
    cf: string | null;
    rwf: string | null;
  } | null;
  total_power: number;
}

// ─── Stage 8B: Event Banner Architecture ────────────────────────────────────

export type EventBannerStatus = 'active' | 'upcoming' | 'ended' | 'teaser';
export type EventBannerPool = 'legend_spotlight' | 'boosted_gold' | 'seasonal' | 'limited';

/**
 * EventBanner: Scalable event draw definition.
 * Supports: limited banners, seasonal events, boosted rarity pools,
 * countdown timers, and multi-squad tournament draws.
 *
 * Future compatibility:
 *   - daily_rewards
 *   - referral_rewards
 *   - level_rewards
 *   - battle_rewards
 *   - ranked_season rewards
 */
export interface EventBanner {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  status: EventBannerStatus;
  pool: EventBannerPool;
  costCredits: number;
  /** Featured rarity tier that gets a boost in this banner */
  featuredRarity?: CardRarity;
  /** Boosted pull probability override (0–1) for featuredRarity */
  boostedProbability?: number;
  startsAt?: string;   // ISO timestamp
  endsAt?: string;     // ISO timestamp
  /** Teaser image path (blurred until event starts) */
  teaser_image_path?: string;
  isLegendGuarantee?: boolean;
  guaranteeAfterPulls?: number;
  limitedPerUser?: number;
}

// ─── Stage 8B: Reward Notification Queue ────────────────────────────────────

export type RewardNotificationType = 'ball_obtained' | 'credits_earned' | 'reward_claimed' | 'level_up' | 'info' | 'online_attack';

/**
 * RewardNotification: A single item in the queued notification stack.
 * Rarity-aware glow, compact layout, auto-dismiss.
 *
 * Future compatibility:
 *   - battle_rewards
 *   - event_rewards
 *   - referral_rewards
 *   - daily_rewards
 */
export interface RewardNotification {
  id: string;
  type: RewardNotificationType;
  title: string;
  subtitle?: string;
  /** For ball_obtained: drives rarity-specific ambient glow */
  rarity?: CardRarity;
  /** For credits_earned: amount to display */
  amount?: number;
  /** Auto-dismiss duration in ms (default 3500) */
  duration?: number;
  createdAt: number; // Date.now()
}

// ─── Stage 8B: Reward Inbox Foundation ──────────────────────────────────────

export type RewardInboxItemType = 'ball' | 'credits' | 'event_reward' | 'referral_bonus' | 'daily_bonus' | 'battle_reward' | 'level_reward';

/**
 * RewardInboxItem: Architecture foundation for the future Reward Inbox / Claim Center.
 * Items accumulate here and the user can claim them on demand.
 *
 * NOT implemented yet — architecture prep only for Stage 9+.
 */
export interface RewardInboxItem {
  id: string;
  type: RewardInboxItemType;
  title: string;
  description: string;
  claimed: boolean;
  claimedAt?: string;
  expiresAt?: string;
  createdAt: string;
  /** Payload: card id for ball rewards, amount for credit rewards */
  payload?: {
    cardId?: string;
    credits?: number;
    rarity?: CardRarity;
  };
}

// ─── Stage 11A: Async PvP Battle System ─────────────────────────────────────

export type MatchmakingState = 'idle' | 'searching' | 'matched' | 'resolving' | 'completed';

export interface MatchmakingSnapshot {
  user_id: string;
  username: string;
  avatar_type: string;
  level: number;
  squad_power: number;
  lineup: {
    gk: Card | null;
    lb: Card | null;
    cb1: Card | null;
    cb2: Card | null;
    rb: Card | null;
    dmf: Card | null;
    cmf1: Card | null;
    cmf2: Card | null;
    lwf: Card | null;
    cf: Card | null;
    rwf: Card | null;
  };
}

export interface BattleSlotResult {
  slot: string; // gk, lb, cb1, cb2, etc.
  attacker_card: Card | null;
  defender_card: Card | null;
  attacker_score: number; // card power
  defender_score: number; // card power
  outcome: 'attacker_win' | 'defender_win' | 'draw';
}

export interface BattleRecord {
  id: string;
  attacker_id: string;
  defender_id: string;
  attacker_username: string;
  defender_username: string;
  attacker_snapshot: MatchmakingSnapshot;
  defender_snapshot: MatchmakingSnapshot;
  attacker_score: number; // total wins
  defender_score: number; // total wins
  status: 'searching' | 'matched' | 'resolving' | 'completed';
  result: 'attacker_win' | 'defender_win' | 'draw';
  slots: BattleSlotResult[];
  created_at: string;
}

export interface BattleShield {
  user_id: string;
  expires_at: string; // ISO date string
}


