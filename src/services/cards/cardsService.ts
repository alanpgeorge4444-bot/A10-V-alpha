import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { Card, UserCard } from '@/types';
import { authService } from '../auth/authService';

import { MOCK_CARDS, MOCK_USER_CARDS } from './mockCardsData';
import { normalizeCard } from './cardSchemaService';

const getMockCardsPool = (): Card[] => {
  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
  try {
    const overridesStr = localStorage.getItem('a10-mock-cards-override');
    if (overridesStr) {
      const overrides = JSON.parse(overridesStr) as Card[];
      const map = new Map<string, Card>();
      MOCK_CARDS.forEach((c) => map.set(c.slug, c));
      overrides.forEach((c) => map.set(c.slug, c));
      const merged = Array.from(map.values());
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] getMockCardsPool loaded overrides from localStorage', { count: overrides.length });
        overrides.forEach((c) => {
          console.log(`[DEV-DIAGNOSTIC] Database override row detected: ${c.slug}`);
        });
      }
      return merged;
    }
  } catch (err) {
    console.error('Failed to load mock cards overrides from localStorage', err);
  }
  return MOCK_CARDS;
};

export const cardsService = {
  /**
   * Fetches all master cards available in the database
   */
  fetchCards: (): Promise<ApiResponse<Card[]>> => {
    return safeServiceCall(async () => {
      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      const isMockSession = authService.isMockSession();
      const mockCards = isMockSession ? getMockCardsPool() : MOCK_CARDS;
      const staticCardsNormalized = mockCards.map(normalizeCard);
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Static fallback cards loaded', { count: staticCardsNormalized.length });
      }

      let dbCardsNormalized: Card[] = [];

      if (!isMockSession) {
        try {
          const { data, error } = await supabase
            .from('cards')
            .select('*');
          if (error) throw error;

          if (data && data.length > 0) {
            dbCardsNormalized = data.map(normalizeCard);
            if (isDev) {
              console.log('[DEV-DIAGNOSTIC] Database cards loaded', { count: dbCardsNormalized.length });
            }
          }
        } catch (err) {
          if (isDev) {
            console.log('[DEV-DIAGNOSTIC] Fallback mode activated: DB fetch failed, using static fallbacks', err);
          }
          console.warn('Database error in fetchCards, falling back to static cards:', err);
        }
      } else {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Fallback mode activated: Developer mock bypass enabled');
        }
      }

      // Merge and deduplicate by slug with DB-first priority
      const cardMap = new Map<string, Card>();

      // 1. Load static fallbacks
      staticCardsNormalized.forEach((card) => {
        cardMap.set(card.slug, card);
      });

      // 2. Load DB cards (DB card overrides static fallback card)
      dbCardsNormalized.forEach((card) => {
        if (isDev) {
          console.log(`[DEV-DIAGNOSTIC] Database override row detected: ${card.slug}`);
        }
        if (cardMap.has(card.slug)) {
          if (isDev) {
            console.log(`[DEV-DIAGNOSTIC] Hybrid merge applied DB override: ${card.slug}`);
          }
        }
        cardMap.set(card.slug, card);
      });

      const combinedPool = Array.from(cardMap.values());

      // Sort by overall power descending to keep the listings clean
      combinedPool.sort((a, b) => b.power - a.power);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Hybrid merge completed', { total: combinedPool.length });
        console.log('[DEV-DIAGNOSTIC] Hybrid asset hydration completed');
      }

      return combinedPool;
    });
  },

  /**
   * Fetches the user card collections for a specific user ID
   */
  fetchUserCards: (userId: string): Promise<ApiResponse<UserCard[]>> => {
    return safeServiceCall(async () => {
      if (authService.isMockSession() || userId === '00000000-0000-0000-0000-000000000000') {
        return MOCK_USER_CARDS.map((uc) => ({
          ...uc,
          card: uc.card ? normalizeCard(uc.card) : undefined,
        }));
      }
      try {
        const { data, error } = await supabase
          .from('user_cards')
          .select('*, card:cards(*)')
          .eq('user_id', userId);
        if (error) throw error;
        return ((data || []) as any[]).map((uc) => ({
          ...uc,
          card: uc.card ? normalizeCard(uc.card) : undefined,
        })) as UserCard[];
      } catch (err) {
        console.warn('Database error in fetchUserCards, falling back to mock user cards:', err);
        return MOCK_USER_CARDS.map((uc) => ({
          ...uc,
          card: uc.card ? normalizeCard(uc.card) : undefined,
        }));
      }
    });
  },

  /**
   * Triggers a card gacha pack draw (calls secure database RPC routine)
   */
  drawCard: (userId: string, bannerType: 'standard' | 'legend' | 'gold_rush'): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      if (authService.isMockSession() || userId === '00000000-0000-0000-0000-000000000000') {
        const roll = Math.random();
        let selectedRarity: 'bronze' | 'silver' | 'gold' | 'black' | 'legend' = 'bronze';
        
        if (bannerType === 'gold_rush') {
          // Gold and higher cards only: Gold (70%), Black (25%), Legend (5%)
          if (roll < 0.70) {
            selectedRarity = 'gold';
          } else if (roll < 0.95) {
            selectedRarity = 'black';
          } else {
            selectedRarity = 'legend';
          }
        } else {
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
        }

        // DEV-only probability diagnostics logging
        const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
        if (isDev) {
          console.log('[cardsService] Selected rarity:', selectedRarity);
          console.log('[cardsService] Random roll:', roll);
          console.log('[cardsService] Banner:', bannerType);
        }

        // Fetch hybrid pool
        const cardsResponse = await cardsService.fetchCards();
        if (cardsResponse.error || !cardsResponse.data) {
          throw new Error(cardsResponse.error?.message || 'Failed to fetch cards for draws.');
        }

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Recruit eligibility filtering applied');
        }

        // Filter out inactive, hidden, standard-restricted, or event-only cards
        // For gold_rush, allow event-only or standard cards, but filter out lower rarities
        const eligiblePool = cardsResponse.data.filter(c => 
          c.is_active !== false &&
          c.hidden_from_recruit !== true &&
          (bannerType === 'gold_rush' || (c.available_in_standard_pool !== false && c.event_only !== true))
        );

        if (isDev) {
          const excludedCount = cardsResponse.data.length - eligiblePool.length;
          if (excludedCount > 0) {
            console.log('[DEV-DIAGNOSTIC] Card excluded from recruit pool');
          }
        }

        let eligible = eligiblePool.filter(c => c.rarity === selectedRarity);
        if (eligible.length === 0) {
          if (bannerType === 'gold_rush') {
            eligible = eligiblePool.filter(c => ['gold', 'black', 'legend'].includes(c.rarity));
          } else {
            eligible = eligiblePool.filter(c => ['bronze', 'silver', 'gold', 'black'].includes(c.rarity));
          }
          if (eligible.length === 0) {
            eligible = eligiblePool.filter(c => c.rarity !== 'white');
          }
        }

        if (eligible.length === 0) {
          throw new Error('No eligible cards available in the recruit pool. Add cards via the Admin panel.');
        }

        const card = eligible[Math.floor(Math.random() * eligible.length)];
        const newCard: UserCard = {
          id: `mock-drawn-${Math.random().toString(36).substring(2, 11)}`,
          user_id: userId,
          card_id: card.id,
          card: normalizeCard(card),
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
      const result = data as any;
      if (result && result.user_card && result.user_card.card) {
        result.user_card.card = normalizeCard(result.user_card.card);
      }
      return result;
    });
  },

  /**
   * Updates an owned user card instance (e.g. locks or equips)
   */
  updateUserCard: (userCardId: string, updates: Partial<UserCard>): Promise<ApiResponse<UserCard>> => {
    return safeServiceCall(async () => {
      if (authService.isMockSession()) {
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
      const userCard = data as any;
      if (userCard && userCard.card) {
        userCard.card = normalizeCard(userCard.card);
      }
      return userCard as UserCard;
    });
  },

  /**
   * Releases an owned user card instance for credits
   */
  releaseUserCard: (userCardId: string, userId: string, rarity: string): Promise<ApiResponse<{ success: boolean; credits_granted: number; updated_credits: number }>> => {
    return safeServiceCall(async () => {
      const isMockSession = authService.isMockSession() || userId === '00000000-0000-0000-0000-000000000000';
      
      let creditsGranted = 0;
      switch (rarity.toLowerCase()) {
        case 'white': creditsGranted = 50; break;
        case 'bronze': creditsGranted = 75; break;
        case 'silver': creditsGranted = 100; break;
        case 'gold': creditsGranted = 150; break;
        case 'black': creditsGranted = 200; break;
        case 'legend': creditsGranted = 300; break;
        default: creditsGranted = 0;
      }

      if (isMockSession) {
        const index = MOCK_USER_CARDS.findIndex((uc) => uc.id === userCardId);
        if (index === -1) {
          throw new Error('Mock user card not found.');
        }

        // Delete from mock user cards collection (only this entity, leaving duplicates)
        MOCK_USER_CARDS.splice(index, 1);

        // Fetch user store and increment credits locally
        const { useUserStore } = await import('@/stores/useUserStore');
        const profile = useUserStore.getState().profile;
        let newCredits = 0;
        if (profile) {
          newCredits = profile.drawCredits + creditsGranted;
          await useUserStore.getState().updateProfile({ drawCredits: newCredits });
        }

        return {
          success: true,
          credits_granted: creditsGranted,
          updated_credits: newCredits
        };
      }

      const { data, error } = await supabase.rpc('release_user_card', {
        p_user_card_id: userCardId,
      });
      if (error) throw error;
      return data as { success: boolean; credits_granted: number; updated_credits: number };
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
      const eligible = cardsResponse.data.filter(c => 
        c.rarity.toLowerCase() === rarity.toLowerCase() && 
        c.is_active !== false &&
        c.hidden_from_recruit !== true &&
        c.event_only !== true
      );
      if (eligible.length === 0) {
        throw new Error(`No eligible cards found for rarity ${rarity}`);
      }
            const card = eligible[Math.floor(Math.random() * eligible.length)];

      if (authService.isMockSession() || userId === '00000000-0000-0000-0000-000000000000') {
        const newCard: UserCard = {
          id: `mock-reward-${Math.random().toString(36).substring(2, 11)}`,
          user_id: userId,
          card_id: card.id,
          card: normalizeCard(card),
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
      const userCard = data as any;
      if (userCard && userCard.card) {
        userCard.card = normalizeCard(userCard.card);
      }
      return userCard as UserCard;
    });
  },
  /**
   * Draws a single card from the White Ball starter pool ONLY.
   * Used exclusively by the Starter Squad Recruitment system (Stage 10G).
   * Scalable: filters from the full card pool by rarity === 'white',
   * so adding more White cards automatically expands the pool.
   */
  drawStarterCard: (userId: string): Promise<ApiResponse<any>> => {
    return safeServiceCall(async () => {
      // 1. Fetch full card pool (cached in mock mode)
      const cardsResponse = await cardsService.fetchCards();
      if (cardsResponse.error || !cardsResponse.data) {
        throw new Error(cardsResponse.error?.message || 'Failed to fetch cards for starter draw.');
      }

      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Starter recruit filtering applied');
      }

      // Filter active and eligible starter cards
      const activeCards = cardsResponse.data.filter(c => 
        c.is_active !== false &&
        c.hidden_from_recruit !== true &&
        c.available_in_starter_pool !== false
      );

      if (isDev) {
        const totalExcluded = cardsResponse.data.length - activeCards.length;
        if (totalExcluded > 0) {
          console.log('[DEV-DIAGNOSTIC] Card excluded from recruit pool');
        }
      }

      // 2. Filter to White Ball pool only — future-proof for 50+ card expansions
      const whitePool = activeCards.filter((c) => c.rarity === 'white');
      if (whitePool.length === 0) {
        // Graceful fallback: any non-legend card if White pool is somehow empty
        const fallback = activeCards.filter((c) => c.rarity !== 'legend');
        if (fallback.length === 0) throw new Error('No eligible cards for starter draw.');
        whitePool.push(...fallback.slice(0, 1));
      }

      // 3. Random selection — duplicates intentional for starter onboarding
      const card = whitePool[Math.floor(Math.random() * whitePool.length)];

      // 4. Mock session path
      if (authService.isMockSession() || userId === '00000000-0000-0000-0000-000000000000') {
        const newCard: UserCard = {
          id: `starter-${Math.random().toString(36).substring(2, 11)}`,
          user_id: userId,
          card_id: card.id,
          card: normalizeCard(card),
          obtained_at: new Date().toISOString(),
          equipped: false,
          locked: false,
        };
        MOCK_USER_CARDS.push(newCard);
        return newCard;
      }

      // 5. Real Supabase RPC transaction
      const { data, error } = await supabase.rpc('draw_starter_card_transaction');

      if (error) throw error;
      const result = data as any;
      if (result && result.user_card && result.user_card.card) {
        result.user_card.card = normalizeCard(result.user_card.card);
      }
      return result;
    });
  },

  /**
   * Adds a new master card to mock data or real Supabase storage
   */
  createCard: (card: Omit<Card, 'id' | 'created_at' | 'updated_at'>): Promise<ApiResponse<Card>> => {
    return safeServiceCall(async () => {
      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      const normalized = normalizeCard({
        ...card,
        id: `card-${Math.random().toString(36).substring(2, 11)}`,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Card payload normalized', normalized);
      }

      if (authService.isMockSession()) {
        // Save to localStorage overrides
        try {
          const overridesStr = localStorage.getItem('a10-mock-cards-override') || '[]';
          const overrides = JSON.parse(overridesStr) as Card[];
          overrides.push(normalized);
          localStorage.setItem('a10-mock-cards-override', JSON.stringify(overrides));
        } catch (e) {
          console.error('Failed to save created card to mock overrides', e);
        }

        MOCK_CARDS.push(normalized);
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Card creation completed (mock database)', normalized);
        }
        return normalized;
      }

      // Real Supabase insert
      const insertPayload: any = {
        slug: normalized.slug,
        name: normalized.name,
        rarity: normalized.rarity,
        power: normalized.power,
        overall: normalized.overall,
        position: normalized.position,
        image_path: normalized.image_path,
        image_url: normalized.image_url,
        sound_path: normalized.sound_path,
        audio_url: normalized.audio_url,
        collection: normalized.collection,
        limited: normalized.limited,
        release_type: normalized.release_type,
        details: normalized.details,
        is_active: normalized.is_active,
        attackingPower: normalized.attackingPower,
        defendingPower: normalized.defendingPower,
        available_in_standard_pool: normalized.available_in_standard_pool,
        available_in_starter_pool: normalized.available_in_starter_pool,
        hidden_from_recruit: normalized.hidden_from_recruit,
        event_only: normalized.event_only,
      };

      const { data, error } = await supabase
        .from('cards')
        .insert(insertPayload)
        .select('*')
        .single();

      if (error) throw error;
      
      const created = normalizeCard(data);
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Card creation completed (database)', created);
      }
      return created;
    });
  },

  /**
   * Updates an existing master card matching its unique slug, or creates a DB override if it is a static card
   */
  updateCard: (slug: string, updates: Partial<Card>): Promise<ApiResponse<Card>> => {
    return safeServiceCall(async () => {
      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      if (authService.isMockSession()) {
        const mockPool = getMockCardsPool();
        const index = mockPool.findIndex((c) => c.slug === slug);
        if (index === -1) {
          throw new Error(`Card with slug "${slug}" not found in mock data.`);
        }

        const existing = mockPool[index];
        const updated = normalizeCard({
          ...existing,
          ...updates,
          updated_at: new Date().toISOString(),
        });

        // Save to localStorage overrides
        try {
          const overridesStr = localStorage.getItem('a10-mock-cards-override') || '[]';
          const overrides = JSON.parse(overridesStr) as Card[];
          const overrideIndex = overrides.findIndex((o) => o.slug === slug);
          if (overrideIndex !== -1) {
            overrides[overrideIndex] = updated;
          } else {
            overrides.push(updated);
          }
          localStorage.setItem('a10-mock-cards-override', JSON.stringify(overrides));
          if (isDev && updates.is_active !== undefined) {
            console.log(`[DEV-DIAGNOSTIC] Persisting is_active update to localStorage overrides: ${slug} -> ${updates.is_active}`);
            console.log('[DEV-DIAGNOSTIC] Persisting is_active update');
          }
        } catch (e) {
          console.error('Failed to save updated card to mock overrides', e);
        }

        // Also update the in-memory array if it exists there
        const baseIndex = MOCK_CARDS.findIndex((c) => c.slug === slug);
        if (baseIndex !== -1) {
          MOCK_CARDS[baseIndex] = updated;
        } else {
          MOCK_CARDS.push(updated);
        }

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Card update completed');
        }
        return updated;
      }

      // Real Supabase workflow
      // 1. Fetch database card matching slug
      const { data: existingData, error: findError } = await supabase
        .from('cards')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (findError) throw findError;

      if (!existingData) {
        // Static card override: insert a new row in database with this slug
        // Pre-fill fields from updates and default values
        const normalized = normalizeCard({
          ...updates,
          slug,
          id: `card-${Math.random().toString(36).substring(2, 11)}`,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        });

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Database override row detected');
          if (updates.is_active !== undefined) {
            console.log('[DEV-DIAGNOSTIC] Persisting is_active update');
          }
        }

        const insertPayload: any = {
          slug: normalized.slug,
          name: normalized.name,
          rarity: normalized.rarity,
          power: normalized.power,
          overall: normalized.overall,
          position: normalized.position,
          image_path: normalized.image_path,
          image_url: normalized.image_url,
          sound_path: normalized.sound_path,
          audio_url: normalized.audio_url,
          collection: normalized.collection,
          limited: normalized.limited,
          release_type: normalized.release_type,
          details: normalized.details,
          is_active: normalized.is_active,
          attackingPower: normalized.attackingPower,
          defendingPower: normalized.defendingPower,
          available_in_standard_pool: normalized.available_in_standard_pool,
          available_in_starter_pool: normalized.available_in_starter_pool,
          hidden_from_recruit: normalized.hidden_from_recruit,
          event_only: normalized.event_only,
        };

        const { data, error } = await supabase
          .from('cards')
          .insert(insertPayload)
          .select('*')
          .single();

        if (error) throw error;

        const created = normalizeCard(data);
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Card update completed');
        }
        return created;
      }

      // Database card update
      const normalizedExisting = normalizeCard(existingData);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Database override row detected');
        if (updates.is_active !== undefined) {
          console.log('[DEV-DIAGNOSTIC] Persisting is_active update');
        }
      }

      const updatePayload: any = {
        name: updates.name ?? normalizedExisting.name,
        rarity: updates.rarity ?? normalizedExisting.rarity,
        power: updates.power ?? updates.overall ?? normalizedExisting.power,
        overall: updates.overall ?? updates.power ?? normalizedExisting.overall,
        position: updates.position ?? normalizedExisting.position,
        image_path: updates.image_path ?? normalizedExisting.image_path,
        image_url: updates.image_url ?? normalizedExisting.image_url,
        sound_path: updates.sound_path ?? normalizedExisting.sound_path,
        audio_url: updates.audio_url ?? normalizedExisting.audio_url,
        details: updates.details !== undefined ? updates.details : normalizedExisting.details,
        is_active: updates.is_active !== undefined ? updates.is_active : normalizedExisting.is_active,
        attackingPower: updates.attackingPower ?? normalizedExisting.attackingPower,
        defendingPower: updates.defendingPower ?? normalizedExisting.defendingPower,
        collection: updates.collection ?? normalizedExisting.collection,
        limited: updates.limited !== undefined ? updates.limited : normalizedExisting.limited,
        release_type: updates.release_type ?? normalizedExisting.release_type,
        available_in_standard_pool: updates.available_in_standard_pool !== undefined ? updates.available_in_standard_pool : normalizedExisting.available_in_standard_pool,
        available_in_starter_pool: updates.available_in_starter_pool !== undefined ? updates.available_in_starter_pool : normalizedExisting.available_in_starter_pool,
        hidden_from_recruit: updates.hidden_from_recruit !== undefined ? updates.hidden_from_recruit : normalizedExisting.hidden_from_recruit,
        event_only: updates.event_only !== undefined ? updates.event_only : normalizedExisting.event_only,
        updated_at: new Date().toISOString(),
      };

      const { data, error } = await supabase
        .from('cards')
        .update(updatePayload)
        .eq('id', existingData.id)
        .select('*')
        .single();

      if (error) throw error;

      const updated = normalizeCard(data);
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Card update completed');
      }
      return updated;
    });
  },
};
