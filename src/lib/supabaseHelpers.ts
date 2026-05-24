import { supabase } from './supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';

/**
 * Reusable utility to invoke database RPC database procedures securely
 */
export const invokeRpc = async <T>(
  rpcName: string,
  parameters?: Record<string, any>
): Promise<ApiResponse<T>> => {
  return safeServiceCall(async () => {
    const { data, error } = await (supabase as any).rpc(rpcName, parameters || {});
    if (error) throw error;
    return data as T;
  });
};

/**
 * Validates if a user session is currently active and authenticated
 */
export const checkAuthSession = async (): Promise<boolean> => {
  const { data } = await supabase.auth.getSession();
  return !!data.session;
};
