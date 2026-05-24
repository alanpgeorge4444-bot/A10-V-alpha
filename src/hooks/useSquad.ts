import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { squadsService } from '@/services/squads/squadsService';
import { useProgressionStore } from '@/stores/useProgressionStore';
import type { Squad } from '@/types';
import type { Database } from '@/types/database';

type SquadUpdate = Database['public']['Tables']['squads']['Update'];

export const useSquad = (userId: string | undefined) => {
  const queryClient = useQueryClient();

  const squadQuery = useQuery<Squad | null, Error>({
    queryKey: ['squad', userId],
    queryFn: async () => {
      if (!userId) return null;
      const response = await squadsService.fetchSquad(userId);
      if (response.error) {
        throw new Error(response.error.message);
      }
      return response.data;
    },
    enabled: !!userId,
    staleTime: 30 * 1000, // 30 seconds caching for squads
  });

  const saveSquadMutation = useMutation<Squad, Error, { squadId: string; updates: SquadUpdate }>({
    mutationFn: async ({ squadId, updates }) => {
      const response = await squadsService.saveSquad(squadId, updates);
      if (response.error || !response.data) {
        throw new Error(response.error?.message || 'Failed to save squad');
      }
      return response.data;
    },
    onSuccess: (data) => {
      // Invalidate and update the local query cache
      queryClient.setQueryData(['squad', userId], data);
      queryClient.invalidateQueries({ queryKey: ['squad', userId] });
      // Increment starter mission
      useProgressionStore.getState().incrementMissionProgress('save_squad', 1);
    },
  });

  return {
    squad: squadQuery.data,
    isLoading: squadQuery.isLoading,
    error: squadQuery.error,
    refetch: squadQuery.refetch,
    saveSquad: saveSquadMutation.mutateAsync,
    isSaving: saveSquadMutation.isPending,
    saveError: saveSquadMutation.error,
  };
};
