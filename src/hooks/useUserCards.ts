import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { cardsService } from '@/services/cards/cardsService';
import type { UserCard } from '@/types';

export const useUserCards = (userId: string | undefined) => {
  return useQuery<UserCard[], Error>({
    queryKey: ['user_cards', userId],
    queryFn: async () => {
      if (!userId) return [];
      const response = await cardsService.fetchUserCards(userId);
      if (response.error) {
        throw new Error(response.error.message);
      }
      return response.data || [];
    },
    enabled: !!userId,
    staleTime: 30 * 1000, // 30 seconds caching for user inventory
  });
};

export const useUpdateUserCard = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ userCardId, updates }: { userCardId: string; updates: Partial<UserCard> }) => {
      const response = await cardsService.updateUserCard(userCardId, updates);
      if (response.error || !response.data) {
        throw new Error(response.error?.message || 'Failed to update card.');
      }
      return response.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['user_cards', data.user_id] });
      queryClient.invalidateQueries({ queryKey: ['squad', data.user_id] });
    },
  });
};
