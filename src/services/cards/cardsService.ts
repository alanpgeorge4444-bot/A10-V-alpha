import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { Card, UserCard } from '@/types';

import { MOCK_CARDS, MOCK_USER_CARDS } from './mockCardsData';

export const cardsService = {
  /**
   * Fetches all master cards available in the database
   */
  fetchCards: (): Promise<ApiResponse<Card[]>> => {
    return safeServiceCall(async () => {
      if (localStorage.getItem('a10-mock-session') === 'true') {
        return MOCK_CARDS;
      }
      try {
        const { data, error } = await supabase
          .from('cards')
          .select('*')
          .order('power', { ascending: false });
        if (error) throw error;
        return (data || []) as Card[];
      } catch (err) {
        console.warn('Database error in fetchCards, falling back to mock cards:', err);
        return MOCK_CARDS;
      }
    });
  },

  /**
   * Fetches the user card collections for a specific user ID
   */
  fetchUserCards: (userId: string): Promise<ApiResponse<UserCard[]>> => {
    return safeServiceCall(async () => {
      if (localStorage.getItem('a10-mock-session') === 'true' || userId === '00000000-0000-0000-0000-000000000000') {
        return MOCK_USER_CARDS;
      }
      try {
        const { data, error } = await supabase
          .from('user_cards')
          .select('*, card:cards(*)')
          .eq('user_id', userId);
        if (error) throw error;
        return (data || []) as UserCard[];
      } catch (err) {
        console.warn('Database error in fetchUserCards, falling back to mock user cards:', err);
        return MOCK_USER_CARDS;
      }
    });
  },

  /**
   * Triggers a card gacha pack draw (calls secure database RPC routine)
   */
  drawCard: (userId: string, bannerType: 'standard' | 'legend'): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      if (localStorage.getItem('a10-mock-session') === 'true' || userId === '00000000-0000-0000-0000-000000000000') {
        const roll = Math.random();
        let selectedRarity: 'bronze' | 'silver' | 'gold' | 'black' = 'bronze';
        
        // Probabilities:
        // Bronze: 40% (0.00 <= roll < 0.40)
        // Silver: 40% (0.40 <= roll < 0.80)
        // Gold:   18% (0.80 <= roll < 0.98)
        // Black:  2%  (0.98 <= roll < 1.00)
        if (roll < 0.40) {
          selectedRarity = 'bronze';
        } else if (roll < 0.80) {
          selectedRarity = 'silver';
        } else if (roll < 0.98) {
          selectedRarity = 'gold';
        } else {
          selectedRarity = 'black';
        }

        // DEV-only probability diagnostics logging
        const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
        if (isDev) {
          console.log('[cardsService] Selected rarity:', selectedRarity);
          console.log('[cardsService] Random roll:', roll);
          console.log('[cardsService] Weighted probability result:', selectedRarity === 'bronze' ? '40%' : selectedRarity === 'silver' ? '40%' : selectedRarity === 'gold' ? '18%' : '2%');
        }

        let eligible = MOCK_CARDS.filter(c => c.rarity === selectedRarity);
        if (eligible.length === 0) {
          // If no cards of this rarity are in mocks, fallback to any standard tier (Bronze, Silver, Gold, Black)
          eligible = MOCK_CARDS.filter(c => ['bronze', 'silver', 'gold', 'black'].includes(c.rarity));
          if (eligible.length === 0) {
            eligible = MOCK_CARDS.filter(c => c.rarity !== 'legend');
          }
        }

        const card = eligible[Math.floor(Math.random() * eligible.length)] || MOCK_CARDS[0];
        const newCard: UserCard = {
          id: `mock-drawn-${Math.random().toString(36).substring(2, 11)}`,
          user_id: userId,
          card_id: card.id,
          card,
          obtained_at: new Date().toISOString(),
          equipped: false,
          locked: false,
        };
        MOCK_USER_CARDS.push(newCard);
        return newCard;
      }
      const { data, error } = await supabase.rpc('draw_card_pack', {
        p_user_id: userId,
        p_banner: bannerType,
      });
      if (error) throw error;
      return data;
    });
  },

  /**
   * Updates an owned user card instance (e.g. locks or equips)
   */
  updateUserCard: (userCardId: string, updates: Partial<UserCard>): Promise<ApiResponse<UserCard>> => {
    return safeServiceCall(async () => {
      if (localStorage.getItem('a10-mock-session') === 'true') {
        const index = MOCK_USER_CARDS.findIndex((uc) => uc.id === userCardId);
        if (index !== -1) {
          const updated = { ...MOCK_USER_CARDS[index], ...updates };
          MOCK_USER_CARDS[index] = updated;
          return updated;
        }
        throw new Error('Mock user card not found.');
      }
      const dbUpdates: { equipped?: boolean; locked?: boolean } = {};
      if (updates.equipped !== undefined) dbUpdates.equipped = updates.equipped;
      if (updates.locked !== undefined) dbUpdates.locked = updates.locked;

      const { data, error } = await supabase
        .from('user_cards')
        .update(dbUpdates)
        .eq('id', userCardId)
        .select('*, card:cards(*)')
        .single();
      if (error) throw error;
      return data as UserCard;
    });
  },

  /**
   * Directly adds a card of a specific rarity to the user's inventory (used for daily reward claims)
   */
  addCardOfRarity: (userId: string, rarity: string): Promise<ApiResponse<UserCard>> => {
    return safeServiceCall(async () => {
      // 1. Fetch all cards to filter by rarity
      const cardsResponse = await cardsService.fetchCards();
      if (cardsResponse.error || !cardsResponse.data) {
        throw new Error(cardsResponse.error?.message || 'Failed to fetch cards for rewards.');
      }
      const eligible = cardsResponse.data.filter(c => c.rarity.toLowerCase() === rarity.toLowerCase());
      if (eligible.length === 0) {
        throw new Error(`No eligible cards found for rarity ${rarity}`);
      }
      const card = eligible[Math.floor(Math.random() * eligible.length)];

      if (localStorage.getItem('a10-mock-session') === 'true' || userId === '00000000-0000-0000-0000-000000000000') {
        const newCard: UserCard = {
          id: `mock-reward-${Math.random().toString(36).substring(2, 11)}`,
          user_id: userId,
          card_id: card.id,
          card,
          obtained_at: new Date().toISOString(),
          equipped: false,
          locked: false,
        };
        MOCK_USER_CARDS.push(newCard);
        return newCard;
      }

      // Real Supabase insert
      const { data, error } = await supabase
        .from('user_cards')
        .insert({
          user_id: userId,
          card_id: card.id,
          equipped: false,
          locked: false,
        })
        .select('*, card:cards(*)')
        .single();
      
      if (error) throw error;
      return data as UserCard;
    });
  },
  /**
   * Draws a single card from the White Ball starter pool ONLY.
   * Used exclusively by the Starter Squad Recruitment system (Stage 10G).
   * Scalable: filters from the full card pool by rarity === 'white',
   * so adding more White cards automatically expands the pool.
   */
  drawStarterCard: (userId: string): Promise<ApiResponse<UserCard>> => {
    return safeServiceCall(async () => {
      // 1. Fetch full card pool (cached in mock mode)
      const cardsResponse = await cardsService.fetchCards();
      if (cardsResponse.error || !cardsResponse.data) {
        throw new Error(cardsResponse.error?.message || 'Failed to fetch cards for starter draw.');
      }

      // 2. Filter to White Ball pool only — future-proof for 50+ card expansions
      const whitePool = cardsResponse.data.filter((c) => c.rarity === 'white');
      if (whitePool.length === 0) {
        // Graceful fallback: any non-legend card if White pool is somehow empty
        const fallback = cardsResponse.data.filter((c) => c.rarity !== 'legend');
        if (fallback.length === 0) throw new Error('No eligible cards for starter draw.');
        whitePool.push(...fallback.slice(0, 1));
      }

      // 3. Random selection — duplicates intentional for starter onboarding
      const card = whitePool[Math.floor(Math.random() * whitePool.length)];

      // 4. Mock session path
      if (localStorage.getItem('a10-mock-session') === 'true' || userId === '00000000-0000-0000-0000-000000000000') {
        const newCard: UserCard = {
          id: `starter-${Math.random().toString(36).substring(2, 11)}`,
          user_id: userId,
          card_id: card.id,
          card,
          obtained_at: new Date().toISOString(),
          equipped: false,
          locked: false,
        };
        MOCK_USER_CARDS.push(newCard);
        return newCard;
      }

      // 5. Real Supabase insert
      const { data, error } = await supabase
        .from('user_cards')
        .insert({
          user_id: userId,
          card_id: card.id,
          equipped: false,
          locked: false,
        })
        .select('*, card:cards(*)')
        .single();

      if (error) throw error;
      return data as UserCard;
    });
  },
};
