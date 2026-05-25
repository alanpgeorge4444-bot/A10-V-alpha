import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { profileService } from '@/services/profile/profileService';
import { useUserStore } from '@/stores/useUserStore';
import { useUiStore } from '@/stores/useUiStore';
import type { UserProfile } from '@/types';

const PROFILE_QUERY_KEY = 'profile';
const PUBLIC_PROFILE_QUERY_KEY = 'public_profile';

/**
 * Hook to retrieve user profile data by ID.
 */
export const useProfile = (userId: string | null) => {
  return useQuery({
    queryKey: [PROFILE_QUERY_KEY, userId],
    queryFn: async () => {
      if (!userId) throw new Error('No user ID provided.');
      const response = await profileService.fetchProfile(userId);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch profile.');
      }
      return response.data;
    },
    enabled: !!userId,
    staleTime: 60 * 1000, // 1 minute
  });
};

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

/**
 * Hook to update the user's own profile.
 * Implements optimistic UI updates and cache invalidation.
 */
export const useUpdateProfile = () => {
  const queryClient = useQueryClient();
  const setProfile = useUserStore((state) => state.setProfile);
  const showToast = useUiStore((state) => state.showToast);

  return useMutation({
    mutationFn: async ({ userId, updates }: { userId: string; updates: Partial<UserProfile> }) => {
      const response = await profileService.updateProfile(userId, updates);
      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to update profile.');
      }
      return response.data;
    },
    onMutate: async ({ userId, updates }) => {
      if (import.meta.env.DEV) {
        console.log('[DEV-DIAGNOSTIC] Local cache synchronization started');
      }

      // Cancel outgoing queries
      await queryClient.cancelQueries({ queryKey: [PROFILE_QUERY_KEY, userId] });

      if (import.meta.env.DEV) {
        console.log('[DEV-DIAGNOSTIC] Hydration race condition prevented');
      }

      // Snapshot current value
      const previousProfile = queryClient.getQueryData<UserProfile>([PROFILE_QUERY_KEY, userId]);

      // Optimistically update cache
      if (previousProfile) {
        const optimisticProfile = { ...previousProfile, ...updates };
        queryClient.setQueryData([PROFILE_QUERY_KEY, userId], optimisticProfile);
        
        // Optimistically sync Zustand store
        setProfile(optimisticProfile);
      }

      return { previousProfile };
    },
    onError: (err, { userId }, context) => {
      // Rollback to previous profile
      if (context?.previousProfile) {
        queryClient.setQueryData([PROFILE_QUERY_KEY, userId], context.previousProfile);
        setProfile(context.previousProfile);
      }
      showToast(err.message || 'Error updating profile settings.', 'error');
    },
    onSuccess: (data, { userId }) => {
      // Explicitly set verified returned values in both cache and Zustand
      queryClient.setQueryData([PROFILE_QUERY_KEY, userId], data);
      setProfile(data);
      
      // Also invalidate potential public profile queries
      queryClient.invalidateQueries({ queryKey: [PUBLIC_PROFILE_QUERY_KEY, data.username] });
      
      showToast('Manager profile updated successfully!', 'success');
    },
  });
};
