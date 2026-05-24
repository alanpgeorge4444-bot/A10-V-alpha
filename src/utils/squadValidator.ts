import type { Squad, UserCard } from '@/types';

export interface ValidationResult {
  isValid: boolean;
  error?: string;
  isRecommendationMatch?: boolean;
}

/**
 * Checks if a Ball's identity (card name) is already present in the squad
 * under a DIFFERENT slot than the target slot.
 *
 * This enforces squad fairness: even if a player owns 3 copies of Rajamanikyam,
 * only ONE Rajamanikyam may appear in a single squad lineup.
 *
 * Future-safe: identity is based on card.name so it survives multi-squad presets,
 * tournament snapshots, and async PvP without schema changes.
 *
 * @param squad         Current squad slot assignments
 * @param targetSlot    The slot being evaluated
 * @param candidateCard The UserCard being considered for assignment
 * @param allUserCards  Full collection of user-owned cards
 * @returns true if the same Ball character is already placed in another slot
 */
export const isBallIdentityAlreadyUsed = (
  squad: Partial<Squad> | null,
  targetSlot: keyof Squad,
  candidateCard: UserCard,
  allUserCards: UserCard[]
): boolean => {
  if (!squad || !candidateCard.card) return false;
  const candidateName = candidateCard.card.name.toLowerCase().trim();

  const POSITION_SLOTS: Array<keyof Squad> = [
    'gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf',
  ];

  for (const slot of POSITION_SLOTS) {
    if (slot === targetSlot) continue; // Skip the target slot itself
    const equippedId = squad[slot];
    if (!equippedId) continue;
    const equippedUC = allUserCards.find((uc) => uc.id === equippedId);
    if (equippedUC?.card?.name.toLowerCase().trim() === candidateName) {
      return true; // Same character identity already used
    }
  }
  return false;
};

const SLOT_TO_POSITION_MAP: Record<string, string> = {
  gk: 'gk',
  lb: 'lb',
  cb1: 'cb',
  cb2: 'cb',
  rb: 'rb',
  dmf: 'dmf',
  cmf1: 'cmf',
  cmf2: 'cmf',
  lwf: 'lwf',
  cf: 'cf',
  rwf: 'rwf',
};

/**
 * Validates a proposed squad assignment slot change.
 * Prevents duplicates, checks ownership, and checks recommendation matches.
 */
export const validateSquadAssignment = (
  squad: Partial<Squad> | null,
  userCardId: string,
  slot: keyof Squad,
  userCards: UserCard[]
): ValidationResult => {
  // 1. Ownership Validation
  const userCard = userCards.find((c) => c.id === userCardId);
  if (!userCard) {
    return {
      isValid: false,
      error: 'Card ownership verification failed: this card does not belong to your account.',
    };
  }

  // 2a. Instance-level Duplicate Prevention
  // Block the exact same userCardId (inventory instance) from appearing in two slots
  if (squad) {
    const positions: Array<keyof Squad> = [
      'gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf',
    ];
    for (const pos of positions) {
      if (pos !== slot && squad[pos] === userCardId) {
        return {
          isValid: false,
          error: `"${userCard.card?.name || 'This card'}" is already in slot ${pos.toUpperCase()}. Tap to swap instead.`,
        };
      }
    }
  }

  // 2b. Identity-level Duplicate Prevention
  // Block the same Ball character from appearing twice even if the player owns multiple copies
  if (isBallIdentityAlreadyUsed(squad, slot, userCard, userCards)) {
    return {
      isValid: false,
      error: `"${userCard.card?.name}" is already assigned to this squad. Each character can only appear once.`,
    };
  }

  // 3. Position Recommendation check (informational only)
  const preferredPosition = userCard.card?.position;
  const targetPreferredPosition = SLOT_TO_POSITION_MAP[slot as string];
  const isRecommendationMatch =
    preferredPosition?.toLowerCase() === targetPreferredPosition?.toLowerCase();

  return {
    isValid: true,
    isRecommendationMatch,
  };
};
