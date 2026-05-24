import { useQuery } from '@tanstack/react-query';
import { cardsService } from '@/services/cards/cardsService';
import type { Card } from '@/types';

export const useCards = () => {
  return useQuery<Card[], Error>({
    queryKey: ['cards'],
    queryFn: async () => {
      const response = await cardsService.fetchCards();
      if (response.error) {
        throw new Error(response.error.message);
      }
      return response.data || [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes cached for master cards
  });
};
