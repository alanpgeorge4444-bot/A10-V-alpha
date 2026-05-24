/**
 * A10 Media Assets Validation Rules & Helper Utilities
 * Governs strict criteria for upload structures, naming schemas, and format checks.
 */

import { APP_CONFIG } from '@/constants';

export interface AssetValidationResult {
  valid: boolean;
  error: string | null;
}

const WEBP_REGEX = /^[a-z0-9_-]+\.webp$/;
const MP3_REGEX = /^[a-z0-9_-]+\.mp3$/;

/**
 * Validates a card graphics file against file format, size boundaries, and lowercase naming rules.
 */
export const validateImageAsset = (
  fileName: string,
  fileSizeBytes: number
): AssetValidationResult => {
  const fileExtension = fileName.split('.').pop()?.toLowerCase();

  // 1. Strict format check (Must be webp for mobile loading performance)
  if (fileExtension !== 'webp') {
    return {
      valid: false,
      error: 'Unapproved image format. Collectible card graphics must strictly be `.webp` assets.',
    };
  }

  // 2. Strict file name checking (alphanumeric lowercase plus hyphens/underscores)
  if (!WEBP_REGEX.test(fileName)) {
    return {
      valid: false,
      error: 'Naming convention violation. File name must be lowercase alphanumeric only (e.g., `card_profile_01.webp`).',
    };
  }

  // 3. Size boundary check
  if (fileSizeBytes > APP_CONFIG.ASSETS_MAX_FILE_SIZE_BYTES) {
    const maxSizeMb = APP_CONFIG.ASSETS_MAX_FILE_SIZE_BYTES / (1024 * 1024);
    return {
      valid: false,
      error: `File is too large. Image assets must not exceed ${maxSizeMb}MB bounds.`,
    };
  }

  return { valid: true, error: null };
};

/**
 * Validates player voice trigger assets.
 */
export const validateAudioAsset = (
  fileName: string,
  fileSizeBytes: number
): AssetValidationResult => {
  const fileExtension = fileName.split('.').pop()?.toLowerCase();

  // 1. Strict format check (Must be mp3)
  if (fileExtension !== 'mp3') {
    return {
      valid: false,
      error: 'Unapproved audio format. Player voice clips must strictly be `.mp3` assets.',
    };
  }

  // 2. Strict naming checks
  if (!MP3_REGEX.test(fileName)) {
    return {
      valid: false,
      error: 'Naming convention violation. Audio name must be lowercase alphanumeric only (e.g., `voice_legend_01.mp3`).',
    };
  }

  // 3. Size checks
  if (fileSizeBytes > APP_CONFIG.ASSETS_MAX_FILE_SIZE_BYTES) {
    const maxSizeMb = APP_CONFIG.ASSETS_MAX_FILE_SIZE_BYTES / (1024 * 1024);
    return {
      valid: false,
      error: `File is too large. Audio voice assets must not exceed ${maxSizeMb}MB bounds.`,
    };
  }

  return { valid: true, error: null };
};
