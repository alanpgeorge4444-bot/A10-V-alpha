import { useQuery } from '@tanstack/react-query';
import { profileService } from '@/services/profile/profileService';

const PUBLIC_PROFILE_QUERY_KEY = 'public_profile';

/**
 * Hook to retrieve a public user profile by username.
 */
export const usePublicProfile = (username: string | undefined) => {
  return useQuery({
    queryKey: [PUBLIC_PROFILE_QUERY_KEY, username],
    queryFn: async () => {
      if (!username) throw new Error('No username provided.');
      const response = await profileService.fetchPublicProfile(username);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Manager not found.');
      }
      return response.data;
    },
    enabled: !!username,
    staleTime: 2 * 60 * 1000, // 2 minutes
  });
};
