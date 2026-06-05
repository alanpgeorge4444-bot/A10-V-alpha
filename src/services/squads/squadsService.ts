import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { Squad } from '@/types';
import type { Database } from '@/types/database';
import { authService } from '../auth/authService';

type SquadUpdate = Database['public']['Tables']['squads']['Update'];

const DEFAULT_MOCK_SQUAD: Squad = {
  id: '00000000-0000-0000-0000-000000000000',
  user_id: '00000000-0000-0000-0000-000000000000',
  formation: '4-3-3',
  gk: null,
  lb: null,
  cb1: 'white-1',
  cb2: null,
  rb: null,
  dmf: null,
  cmf1: 'gold-3',
  cmf2: 'black-4',
  lwf: null,
  cf: 'legend-5',
  rwf: null,
  total_power: 299,
  updated_at: new Date().toISOString(),
};

const getMockSquad = (): Squad => {
  const stored = localStorage.getItem('a10_mock_squad');
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // Ignore
    }
  }
  // Initialize if not exists
  localStorage.setItem('a10_mock_squad', JSON.stringify(DEFAULT_MOCK_SQUAD));
  return DEFAULT_MOCK_SQUAD;
};

const saveMockSquad = (updates: SquadUpdate): Squad => {
  const current = getMockSquad();
  const updated = { ...current, ...updates, updated_at: new Date().toISOString() };
  localStorage.setItem('a10_mock_squad', JSON.stringify(updated));
  return updated;
};

export const squadsService = {
  /**
   * Fetches the user active squad configuration
   */
  fetchSquad: (userId: string): Promise<ApiResponse<Squad | null>> => {
    return safeServiceCall(async () => {
      if (authService.isMockSession() || userId === '00000000-0000-0000-0000-000000000000') {
        return getMockSquad();
      }
      try {
        const { data: fetchedData, error } = await supabase
          .from('squads')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();
        if (error) throw error;
        
        let data = fetchedData;
        if (!data) {
          const cleanSquad = {
            user_id: userId,
            formation: '4-3-3',
            gk: null,
            lb: null,
            cb1: null,
            cb2: null,
            rb: null,
            dmf: null,
            cmf1: null,
            cmf2: null,
            lwf: null,
            cf: null,
            rwf: null,
            total_power: 0
          };
          const insertRes = await supabase
            .from('squads')
            .insert(cleanSquad)
            .select()
            .single();
          if (insertRes.error) {
            console.error("Failed to insert squad:", insertRes.error);
            return {
              id: 'temp-squad-' + userId,
              user_id: userId,
              formation: '4-3-3',
              gk: null,
              lb: null,
              cb1: null,
              cb2: null,
              rb: null,
              dmf: null,
              cmf1: null,
              cmf2: null,
              lwf: null,
              cf: null,
              rwf: null,
              total_power: 0,
              updated_at: new Date().toISOString()
            } as Squad;
          }
          data = insertRes.data;
        }
        return data as Squad | null;
      } catch (err) {
        console.warn('Database error in fetchSquad, falling back to clean squad representation:', err);
        return {
          id: 'temp-squad-' + userId,
          user_id: userId,
          formation: '4-3-3',
          gk: null,
          lb: null,
          cb1: null,
          cb2: null,
          rb: null,
          dmf: null,
          cmf1: null,
          cmf2: null,
          lwf: null,
          cf: null,
          rwf: null,
          total_power: 0,
          updated_at: new Date().toISOString()
        } as Squad;
      }
    });
  },

  /**
   * Updates/saves squad lineups, position slots, and chemistry attributes
   */
  saveSquad: (squadId: string, updates: SquadUpdate): Promise<ApiResponse<Squad>> => {
    return safeServiceCall(async () => {
      if (authService.isMockSession() || squadId === '00000000-0000-0000-0000-000000000000') {
        return saveMockSquad(updates);
      }
      try {
        const { data, error } = await supabase
          .from('squads')
          .update(updates)
          .eq('id', squadId)
          .select()
          .single();
        if (error) throw error;
        return data as Squad;
      } catch (err) {
        console.warn('Database error in saveSquad, falling back to mock squad update:', err);
        return saveMockSquad(updates);
      }
    });
  },

  /**
   * Fetches line-up presets for future architectural support (mock presets for Stage 7D)
   */
  fetchPresets: (): Promise<ApiResponse<unknown[]>> => {
    return safeServiceCall(async () => {
      return [
        { id: 'preset-attack', name: 'Attack Squad', description: 'Aggressive 3-4-3 style preparation', slots: null, total_power: 0 },
        { id: 'preset-legend', name: 'Legend Squad', description: 'Showcase your rarest legend collectibles', slots: null, total_power: 0 },
        { id: 'preset-meme', name: 'Meme Squad', description: 'Just for fun and experimental strategies', slots: null, total_power: 0 },
      ];
    });
  },
};
