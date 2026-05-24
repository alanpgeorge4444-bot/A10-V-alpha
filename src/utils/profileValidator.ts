/**
 * Reusable profile validators for display names and biographies.
 */

const RESERVED_WORDS = ['admin', 'moderator', 'system', 'a10_staff', 'support', 'owner', 'staff', 'official', 'referee'];

export interface ValidationResult {
  isValid: boolean;
  message: string | null;
}

/**
 * Validates a manager's display name.
 * - Length between 3 and 25 characters.
 * - Alphanumeric, spaces, hyphens, and underscores only.
 * - No reserved system keywords.
 */
export const validateDisplayName = (name: string): ValidationResult => {
  const trimmed = name.trim();
  
  if (trimmed.length < 3) {
    return { isValid: false, message: 'Display name must be at least 3 characters long.' };
  }
  
  if (trimmed.length > 25) {
    return { isValid: false, message: 'Display name cannot exceed 25 characters.' };
  }

  // Regex allowing alphanumeric, spaces, hyphens, and underscores
  const allowedCharsRegex = /^[a-zA-Z0-9\s_-]+$/;
  if (!allowedCharsRegex.test(trimmed)) {
    return { isValid: false, message: 'Only letters, numbers, spaces, hyphens, and underscores are allowed.' };
  }

  // Check for reserved words (case insensitive check)
  const lowerName = trimmed.toLowerCase();
  const containsReserved = RESERVED_WORDS.some((word) => lowerName.includes(word));
  if (containsReserved) {
    return { isValid: false, message: 'Display name contains a reserved or restricted term.' };
  }

  return { isValid: true, message: null };
};

/**
 * Validates a manager's bio.
 * - Length cannot exceed 160 characters.
 */
export const validateBio = (bio: string | null | undefined): ValidationResult => {
  if (!bio) {
    return { isValid: true, message: null };
  }

  if (bio.length > 160) {
    return { isValid: false, message: 'Biography cannot exceed 160 characters.' };
  }

  return { isValid: true, message: null };
};
