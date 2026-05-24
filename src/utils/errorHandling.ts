export interface ApiResponse<T> {
  success: boolean;
  data: T | null;
  error: ApiError | null;
}

export interface ApiError {
  message: string;
  code: string;
  details: string | null;
}

/**
 * Standard PostgreSQL and REST API error codes mapping
 */
const POSTGRES_ERROR_MAP: Record<string, string> = {
  '42P01': 'Database table configuration is missing. Please contact system admin.',
  '23505': 'A record matching this unique identity already exists.',
  '23503': 'Referenced relationship record was not found or was deleted.',
  'PGRST116': 'The requested record could not be found.',
  'PT400': 'Invalid query parameters submitted.',
  'PGRST301': 'Database request timed out. Please try again.',
};

/**
 * Parses raw Supabase/Postgrest exceptions to extract clean, standardized shapes
 */
export const parseSupabaseError = (error: any): ApiError => {
  const defaultError: ApiError = {
    message: 'An unexpected system error occurred. Please try again.',
    code: 'SYSTEM_ERROR',
    details: null,
  };

  if (!error) return defaultError;

  // 1. Check client network connectivity
  if (typeof window !== 'undefined' && !window.navigator?.onLine) {
    return {
      message: 'Unable to connect to authentication server',
      code: 'OFFLINE',
      details: 'navigator.onLine is false',
    };
  }

  // 2. String errors
  if (typeof error === 'string') {
    return {
      message: error,
      code: 'RAW_ERROR',
      details: null,
    };
  }

  // 3. TypeError failed to fetch (CORS/Network error)
  if (error instanceof TypeError && error.message?.includes('Failed to fetch')) {
    return {
      message: 'Unable to connect to authentication server',
      code: 'NETWORK_DISCONNECT',
      details: error.message,
    };
  }

  // 4. Supabase error shapes
  const code = error.code || error.statusCode || error.status || 'UNKNOWN';
  const rawDetails = error.details || error.hint || null;
  
  let friendlyMessage = error.message || 'An unknown database error occurred.';
  
  const lowerMsg = friendlyMessage.toLowerCase();
  if (lowerMsg.includes('invalid login credentials') || lowerMsg.includes('invalid email or password') || lowerMsg.includes('credentials do not match') || lowerMsg.includes('invalid credentials')) {
    friendlyMessage = 'Incorrect email or password';
  } else if (lowerMsg.includes('profiles_username_key') || (lowerMsg.includes('unique constraint') && lowerMsg.includes('username'))) {
    friendlyMessage = 'Username already exists';
  } else if (lowerMsg.includes('user already registered') || lowerMsg.includes('email address already exists') || (lowerMsg.includes('unique constraint') && lowerMsg.includes('email'))) {
    friendlyMessage = 'An account with this email address already exists.';
  } else if (lowerMsg.includes('password should be') || lowerMsg.includes('password must be') || lowerMsg.includes('password is too short')) {
    friendlyMessage = 'Password must contain at least 6 characters';
  } else if (lowerMsg.includes('weak') || lowerMsg.includes('too weak')) {
    friendlyMessage = 'Password is too weak';
  } else if (lowerMsg.includes('too many requests') || lowerMsg.includes('rate limit') || String(code) === '429') {
    friendlyMessage = 'Too many attempts, try again later';
  } else if (lowerMsg.includes('failed to fetch') || lowerMsg.includes('network') || lowerMsg.includes('connect')) {
    friendlyMessage = 'Unable to connect to authentication server';
  } else if (POSTGRES_ERROR_MAP[code]) {
    friendlyMessage = POSTGRES_ERROR_MAP[code];
  }

  return {
    message: friendlyMessage,
    code: String(code),
    details: rawDetails,
  };
};

/**
 * Formats results into a unified Api response structure
 */
export const formatApiResponse = <T>(data: T | null, error: any = null): ApiResponse<T> => {
  if (error) {
    return {
      success: false,
      data: null,
      error: parseSupabaseError(error),
    };
  }
  return {
    success: true,
    data,
    error: null,
  };
};

/**
 * Utility wrapper that automatically catches exceptions and formats standardized responses
 */
export const safeServiceCall = async <T>(
  callback: () => Promise<T>
): Promise<ApiResponse<T>> => {
  try {
    const result = await callback();
    return formatApiResponse(result);
  } catch (err) {
    return formatApiResponse<T>(null, err);
  }
};
