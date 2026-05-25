import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { Card, MatchmakingSnapshot, BattleRecord, BattleShield, CardRarity, CardPosition } from '@/types';

// Helper factory to generate safe, self-contained Card instances for predefined CPU opponents
// without requiring references to the now-empty static fallback MOCK_CARDS array.
function createOpponentCard(
  id: string,
  name: string,
  position: CardPosition,
  rarity: CardRarity,
  power: number,
  attackingPower: number,
  defendingPower: number
): Card {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${rarity}`;
  return {
    id,
    slug,
    name,
    rarity,
    power,
    position,
    image_path: `/assets/cards/placeholder.webp`,
    sound_path: '',
    collection: 'Standard Collection',
    limited: rarity === 'legend',
    release_type: rarity === 'legend' ? 'limited' : 'standard',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    attackingPower,
    defendingPower,
    overall: power,
    is_active: true,
  };
}

// ─── Predefined Mock Matchmaking Opponents ──────────────────────────────────
// Seeding 3 opponents with different OVR levels (65, 80, 92) to test search expansion.
const MOCK_OPPONENTS_SNAPSHOTS: MatchmakingSnapshot[] = [
  {
    user_id: 'mock-opp-001',
    username: 'Raju_Tactician',
    avatar_type: 'avatar_2',
    level: 3,
    squad_power: 80,
    lineup: {
      gk: createOpponentCard('opp-gk-1', 'Gopal GK', 'gk', 'white', 78, 20, 85),
      lb: createOpponentCard('opp-lb-1', 'Left Back Raju', 'lb', 'white', 76, 50, 80),
      cb1: createOpponentCard('opp-cb1-1', 'Georgekutty', 'cb', 'white', 80, 40, 84),
      cb2: createOpponentCard('opp-cb2-1', 'Subair CB', 'cb', 'white', 79, 40, 82),
      rb: createOpponentCard('opp-rb-1', 'Right Back Shaji', 'rb', 'white', 77, 52, 81),
      dmf: createOpponentCard('opp-dmf-1', 'Vasu Annan', 'dmf', 'gold', 82, 68, 84),
      cmf1: createOpponentCard('opp-cmf1-1', 'Rajamanikyam', 'cmf', 'black', 85, 84, 80),
      cmf2: createOpponentCard('opp-cmf2-1', 'Aadu Thoma', 'cmf', 'legend', 84, 82, 81),
      lwf: createOpponentCard('opp-lwf-1', 'Chacko LWF', 'lwf', 'white', 80, 84, 45),
      cf: createOpponentCard('opp-cf-1', 'Chaandhupottu', 'cf', 'white', 81, 86, 40),
      rwf: createOpponentCard('opp-rwf-1', 'Balan RWF', 'rwf', 'white', 79, 82, 42),
    },
  },
  {
    user_id: 'mock-opp-002',
    username: 'Cinema_Gaffer',
    avatar_type: 'avatar_3',
    level: 5,
    squad_power: 65,
    lineup: {
      gk: createOpponentCard('opp-gk-2', 'Unni GK', 'gk', 'white', 64, 15, 68),
      lb: createOpponentCard('opp-lb-2', 'LB Thomas', 'lb', 'white', 62, 40, 65),
      cb1: createOpponentCard('opp-cb1-2', 'Georgekutty', 'cb', 'white', 66, 32, 70),
      cb2: createOpponentCard('opp-cb2-2', 'CB Dasan', 'cb', 'white', 65, 32, 69),
      rb: createOpponentCard('opp-rb-2', 'RB Vijayan', 'rb', 'white', 63, 42, 67),
      dmf: createOpponentCard('opp-dmf-2', 'Vasu Annan', 'dmf', 'gold', 67, 55, 69),
      cmf1: createOpponentCard('opp-cmf1-2', 'Rajamanikyam', 'cmf', 'black', 68, 68, 64),
      cmf2: createOpponentCard('opp-cmf2-2', 'Aadu Thoma', 'cmf', 'legend', 69, 69, 65),
      lwf: createOpponentCard('opp-lwf-2', 'LWF Appu', 'lwf', 'white', 64, 68, 35),
      cf: createOpponentCard('opp-cf-2', 'Chaandhupottu', 'cf', 'white', 63, 67, 30),
      rwf: createOpponentCard('opp-rwf-2', 'RWF Babu', 'rwf', 'white', 62, 65, 32),
    },
  },
  {
    user_id: 'mock-opp-003',
    username: 'Kerala_Elite_FC',
    avatar_type: 'avatar_4',
    level: 8,
    squad_power: 92,
    lineup: {
      gk: createOpponentCard('opp-gk-3', 'Suku GK', 'gk', 'white', 90, 25, 95),
      lb: createOpponentCard('opp-lb-3', 'LB Sunny', 'lb', 'white', 88, 58, 92),
      cb1: createOpponentCard('opp-cb1-3', 'Georgekutty', 'cb', 'white', 92, 48, 96),
      cb2: createOpponentCard('opp-cb2-3', 'CB Koshy', 'cb', 'white', 91, 46, 94),
      rb: createOpponentCard('opp-rb-3', 'RB Kurian', 'rb', 'white', 89, 60, 91),
      dmf: createOpponentCard('opp-dmf-3', 'Vasu Annan', 'dmf', 'gold', 93, 78, 95),
      cmf1: createOpponentCard('opp-cmf1-3', 'Rajamanikyam', 'cmf', 'black', 95, 94, 90),
      cmf2: createOpponentCard('opp-cmf2-3', 'Aadu Thoma', 'cmf', 'legend', 94, 92, 91),
      lwf: createOpponentCard('opp-lwf-3', 'LWF Stephen', 'lwf', 'white', 92, 96, 50),
      cf: createOpponentCard('opp-cf-3', 'Chaandhupottu', 'cf', 'white', 93, 98, 45),
      rwf: createOpponentCard('opp-rwf-3', 'RWF Antony', 'rwf', 'white', 90, 94, 48),
    },
  },
];

// Helper to get battle history from localStorage
const getMockBattleRecords = (): BattleRecord[] => {
  const stored = localStorage.getItem('a10_battle_records');
  return stored ? JSON.parse(stored) : [];
};

// Helper to save battle history to localStorage
const saveMockBattleRecord = (record: BattleRecord): void => {
  const records = getMockBattleRecords();
  records.push(record);
  localStorage.setItem('a10_battle_records', JSON.stringify(records));
};

// Helper to get shields from localStorage
const getMockShields = (): Record<string, string> => {
  const stored = localStorage.getItem('a10_battle_shields');
  return stored ? JSON.parse(stored) : {};
};

// Helper to save shields to localStorage
const saveMockShields = (shields: Record<string, string>): void => {
  localStorage.setItem('a10_battle_shields', JSON.stringify(shields));
};

export const battleService = {
  /**
   * Fetches all potential opponent profiles excluding the current player.
   */
  fetchOpponents: (currentUserId: string): Promise<ApiResponse<MatchmakingSnapshot[]>> => {
    return safeServiceCall(async () => {
      const isMock = localStorage.getItem('a10-mock-session') === 'true' || currentUserId === '00000000-0000-0000-0000-000000000000';
      if (isMock) {
        return MOCK_OPPONENTS_SNAPSHOTS;
      }

      // 1. Fetch profiles that are NOT the current user and have a squad
      const { data: profiles, error: pError } = await supabase
        .from('profiles')
        .select('id, username, avatar_type, level, squad_power')
        .neq('id', currentUserId)
        .gt('squad_power', 0);

      if (pError) throw pError;

      const snapshots: MatchmakingSnapshot[] = [];

      for (const p of (profiles || [])) {
        // Fetch active squad for user
        const { data: squadData, error: sError } = await supabase
          .from('squads')
          .select('*')
          .eq('user_id', p.id)
          .single();

        if (sError || !squadData) continue;

        // Fetch associated user cards
        const { data: userCards, error: cError } = await supabase
          .from('user_cards')
          .select('*, card:cards(*)')
          .eq('user_id', p.id);

        if (cError || !userCards) continue;

        // Construct lineup card definitions
        const slots = ['gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf'];
        const lineup: any = {};
        for (const slot of slots) {
          const userCardId = (squadData as any)[slot];
          if (userCardId) {
            const uc = userCards.find((c) => c.id === userCardId);
            lineup[slot] = uc?.card || null;
          } else {
            lineup[slot] = null;
          }
        }

        snapshots.push({
          user_id: p.id,
          username: p.username,
          avatar_type: p.avatar_type || 'avatar_1',
          level: p.level || 1,
          squad_power: p.squad_power || 0,
          lineup: lineup as MatchmakingSnapshot['lineup'],
        });
      }

      // Fallback: If no other players exist in the database, supply mock CPU opponents
      if (snapshots.length === 0) {
        return MOCK_OPPONENTS_SNAPSHOTS;
      }

      return snapshots;
    });
  },

  /**
   * Retrieves active shield for a specific manager.
   */
  getShield: (userId: string): Promise<ApiResponse<BattleShield | null>> => {
    return safeServiceCall(async () => {
      const isMock = localStorage.getItem('a10-mock-session') === 'true' || 
                     userId === '00000000-0000-0000-0000-000000000000' ||
                     userId.startsWith('mock-');
      if (isMock) {
        const shields = getMockShields();
        const expiresAt = shields[userId];
        if (expiresAt && new Date(expiresAt).getTime() > Date.now()) {
          return { user_id: userId, expires_at: expiresAt };
        }
        return null;
      }

      const { data, error } = await (supabase as any)
        .from('battle_shields')
        .select('*')
        .eq('user_id', userId)
        .single();

      if (error) {
        if (error.code === 'PGRST116') return null; // No rows returned
        throw error;
      }

      if (data && new Date(data.expires_at).getTime() > Date.now()) {
        return data as BattleShield;
      }
      return null;
    });
  },

  /**
   * Places a defense shield on a user (e.g. 1 hour cooldown).
   */
  setShield: (userId: string, durationSeconds: number): Promise<ApiResponse<BattleShield>> => {
    return safeServiceCall(async () => {
      const expiresAt = new Date(Date.now() + durationSeconds * 1000).toISOString();
      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
      if (isDev) {
        console.log(`[DEV-DIAGNOSTIC] Shield expiration calculated`, { userId, expiresAt });
      }
      const isMock = localStorage.getItem('a10-mock-session') === 'true' || 
                     userId === '00000000-0000-0000-0000-000000000000' ||
                     userId.startsWith('mock-');
      if (isMock) {
        const shields = getMockShields();
        shields[userId] = expiresAt;
        saveMockShields(shields);
        return { user_id: userId, expires_at: expiresAt };
      }

      const { data, error } = await (supabase as any)
        .from('battle_shields')
        .upsert({ user_id: userId, expires_at: expiresAt })
        .select('*')
        .single();

      if (error) throw error;
      return data as BattleShield;
    });
  },

  /**
   * Saves a completed battle outcome and frozen squad snapshot.
   */
  saveBattleRecord: (record: BattleRecord): Promise<ApiResponse<BattleRecord>> => {
    return safeServiceCall(async () => {
      const isMock = localStorage.getItem('a10-mock-session') === 'true' || 
                     record.attacker_id === '00000000-0000-0000-0000-000000000000' ||
                     record.defender_id.startsWith('mock-');
      if (isMock) {
        saveMockBattleRecord(record);
        return record;
      }

      const { error } = await (supabase as any)
        .from('battle_records')
        .insert({
          id: record.id,
          attacker_id: record.attacker_id,
          defender_id: record.defender_id,
          attacker_username: record.attacker_username,
          defender_username: record.defender_username,
          attacker_snapshot: record.attacker_snapshot,
          defender_snapshot: record.defender_snapshot,
          attacker_score: record.attacker_score,
          defender_score: record.defender_score,
          status: record.status,
          result: record.result,
          slots: record.slots,
        })
        .select('*')
        .single();

      if (error) throw error;
      return record; // Return direct record to preserve full structures
    });
  },

  /**
   * Fetches the battle logs/replay stream for a match.
   */
  saveBattleLogs: (battleId: string, messages: string[]): Promise<ApiResponse<void>> => {
    return safeServiceCall(async () => {
      const isMock = localStorage.getItem('a10-mock-session') === 'true' ||
                     !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(battleId);
      if (isMock) {
        const logs = messages.map(msg => ({
          id: `log-${Math.random().toString(36).substring(2, 11)}`,
          battle_id: battleId,
          message: msg,
          timestamp: new Date().toISOString()
        }));
        const stored = localStorage.getItem('a10_battle_logs') || '[]';
        const parsed = JSON.parse(stored);
        localStorage.setItem('a10_battle_logs', JSON.stringify([...parsed, ...logs]));
        return;
      }

      const dbLogs = messages.map(msg => ({
        battle_id: battleId,
        message: msg
      }));

      const { error } = await (supabase as any)
        .from('battle_logs')
        .insert(dbLogs);

      if (error) throw error;
    });
  },

  /**
   * Fetches historical battles involving the user.
   */
  fetchBattleHistory: (userId: string): Promise<ApiResponse<BattleRecord[]>> => {
    return safeServiceCall(async () => {
      const isMock = localStorage.getItem('a10-mock-session') === 'true' || userId === '00000000-0000-0000-0000-000000000000';
      if (isMock) {
        const records = getMockBattleRecords();
        return records.filter(r => r.attacker_id === userId || r.defender_id === userId);
      }

      const { data, error } = await (supabase as any)
        .from('battle_records')
        .select('*')
        .or(`attacker_id.eq.${userId},defender_id.eq.${userId}`)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as any as BattleRecord[];
    });
  },
};
