/**
 * Type representing the outcome of a validation check
 */
export interface ValidationResult {
  isValid: boolean;
  message?: string;
}

/**
 * List of reserved usernames that cannot be registered
 */
export const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'system',
  'root',
  'moderator',
  'support',
  'a10',
  'a10league',
  'supabase',
  'guest',
  'null',
  'undefined',
  'deleted_user',
]);

/**
 * Normalizes username by converting to lowercase and trimming whitespaces
 */
export const normalizeUsername = (username: string): string => {
  return username.trim().toLowerCase();
};

/**
 * Validates a username based on length, allowed characters, and reserved words
 */
export const validateUsername = (username: string): ValidationResult => {
  if (!username) {
    return { isValid: false, message: 'Username is required' };
  }

  const normalized = normalizeUsername(username);

  if (normalized.length < 3) {
    return { isValid: false, message: 'Username must be at least 3 characters long' };
  }

  if (normalized.length > 15) {
    return { isValid: false, message: 'Username must be at most 15 characters long' };
  }

  // Regex: Allow only lowercase letters, numbers, and underscores
  const usernameRegex = /^[a-z0-9_]+$/;
  if (!usernameRegex.test(normalized)) {
    return { 
      isValid: false, 
      message: 'Username can only contain letters, numbers, and underscores (_)' 
    };
  }

  // Check if reserved word
  if (RESERVED_USERNAMES.has(normalized)) {
    return { isValid: false, message: 'This username is reserved and cannot be used' };
  }

  return { isValid: true };
};

/**
 * Validates username specifically for updating from the profile tab.
 * Requires username to be strictly above 8 characters (length > 8).
 */
export const validateProfileUsername = (username: string): ValidationResult => {
  if (!username) {
    return { isValid: false, message: 'Username is required' };
  }

  const normalized = normalizeUsername(username);

  if (normalized.length <= 8) {
    return { isValid: false, message: 'Username must be above 8 characters long' };
  }

  if (normalized.length > 15) {
    return { isValid: false, message: 'Username must be at most 15 characters long' };
  }

  // Regex: Allow only lowercase letters, numbers, and underscores
  const usernameRegex = /^[a-z0-9_]+$/;
  if (!usernameRegex.test(normalized)) {
    return { 
      isValid: false, 
      message: 'Username can only contain lowercase letters, numbers, and underscores (_)' 
    };
  }

  // Check if reserved word
  if (RESERVED_USERNAMES.has(normalized)) {
    return { isValid: false, message: 'This username is reserved and cannot be used' };
  }

  return { isValid: true };
};


/**
 * Validates email formatting
 */
export const validateEmail = (email: string): ValidationResult => {
  if (!email) {
    return { isValid: false, message: 'Email address is required' };
  }

  const trimmed = email.trim();
  
  // RFC 5322 standard simple email regex
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(trimmed)) {
    return { isValid: false, message: 'Please enter a valid email address' };
  }

  return { isValid: true };
};

/**
 * Validates password strength (minimum 6 characters for Supabase)
 */
export const validatePassword = (password: string): ValidationResult => {
  if (!password) {
    return { isValid: false, message: 'Password is required' };
  }

  if (password.length < 6) {
    return { isValid: false, message: 'Password must contain at least 6 characters' };
  }

  return { isValid: true };
};

/**
 * Validates that confirm password matches password
 */
export const validateConfirmPassword = (password: string, confirm: string): ValidationResult => {
  if (!confirm) {
    return { isValid: false, message: 'Please confirm your password' };
  }

  if (password !== confirm) {
    return { isValid: false, message: 'Passwords do not match' };
  }

  return { isValid: true };
};
