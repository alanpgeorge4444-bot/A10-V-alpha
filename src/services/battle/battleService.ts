import { supabase } from '@/lib/supabase';
import { safeServiceCall } from '@/utils/errorHandling';
import type { ApiResponse } from '@/utils/errorHandling';
import type { Card, MatchmakingSnapshot, BattleRecord, BattleShield } from '@/types';
import { MOCK_CARDS } from '../cards/mockCardsData';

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
      gk: { ...MOCK_CARDS[0], id: 'opp-gk-1', name: 'Gopal GK', position: 'gk', power: 78, attackingPower: 20, defendingPower: 85 } as Card,
      lb: { ...MOCK_CARDS[0], id: 'opp-lb-1', name: 'Left Back Raju', position: 'lb', power: 76, attackingPower: 50, defendingPower: 80 } as Card,
      cb1: { ...MOCK_CARDS[0], id: 'opp-cb1-1', name: 'Georgekutty', position: 'cb', power: 80, attackingPower: 40, defendingPower: 84 } as Card,
      cb2: { ...MOCK_CARDS[0], id: 'opp-cb2-1', name: 'Subair CB', position: 'cb', power: 79, attackingPower: 40, defendingPower: 82 } as Card,
      rb: { ...MOCK_CARDS[0], id: 'opp-rb-1', name: 'Right Back Shaji', position: 'rb', power: 77, attackingPower: 52, defendingPower: 81 } as Card,
      dmf: { ...MOCK_CARDS[2], id: 'opp-dmf-1', name: 'Vasu Annan', position: 'dmf', power: 82, attackingPower: 68, defendingPower: 84 } as Card,
      cmf1: { ...MOCK_CARDS[3], id: 'opp-cmf1-1', name: 'Rajamanikyam', position: 'cmf', power: 85, attackingPower: 84, defendingPower: 80 } as Card,
      cmf2: { ...MOCK_CARDS[4], id: 'opp-cmf2-1', name: 'Aadu Thoma', position: 'cmf', power: 84, attackingPower: 82, defendingPower: 81 } as Card,
      lwf: { ...MOCK_CARDS[1], id: 'opp-lwf-1', name: 'Chacko LWF', position: 'lwf', power: 80, attackingPower: 84, defendingPower: 45 } as Card,
      cf: { ...MOCK_CARDS[1], id: 'opp-cf-1', name: 'Chaandhupottu', position: 'cf', power: 81, attackingPower: 86, defendingPower: 40 } as Card,
      rwf: { ...MOCK_CARDS[1], id: 'opp-rwf-1', name: 'Balan RWF', position: 'rwf', power: 79, attackingPower: 82, defendingPower: 42 } as Card,
    },
  },
  {
    user_id: 'mock-opp-002',
    username: 'Cinema_Gaffer',
    avatar_type: 'avatar_3',
    level: 5,
    squad_power: 65,
    lineup: {
      gk: { ...MOCK_CARDS[0], id: 'opp-gk-2', name: 'Unni GK', position: 'gk', power: 64, attackingPower: 15, defendingPower: 68 } as Card,
      lb: { ...MOCK_CARDS[0], id: 'opp-lb-2', name: 'LB Thomas', position: 'lb', power: 62, attackingPower: 40, defendingPower: 65 } as Card,
      cb1: { ...MOCK_CARDS[0], id: 'opp-cb1-2', name: 'Georgekutty', position: 'cb', power: 66, attackingPower: 32, defendingPower: 70 } as Card,
      cb2: { ...MOCK_CARDS[0], id: 'opp-cb2-2', name: 'CB Dasan', position: 'cb', power: 65, attackingPower: 32, defendingPower: 69 } as Card,
      rb: { ...MOCK_CARDS[0], id: 'opp-rb-2', name: 'RB Vijayan', position: 'rb', power: 63, attackingPower: 42, defendingPower: 67 } as Card,
      dmf: { ...MOCK_CARDS[2], id: 'opp-dmf-2', name: 'Vasu Annan', position: 'dmf', power: 67, attackingPower: 55, defendingPower: 69 } as Card,
      cmf1: { ...MOCK_CARDS[3], id: 'opp-cmf1-2', name: 'Rajamanikyam', position: 'cmf', power: 68, attackingPower: 68, defendingPower: 64 } as Card,
      cmf2: { ...MOCK_CARDS[4], id: 'opp-cmf2-2', name: 'Aadu Thoma', position: 'cmf', power: 69, attackingPower: 69, defendingPower: 65 } as Card,
      lwf: { ...MOCK_CARDS[1], id: 'opp-lwf-2', name: 'LWF Appu', position: 'lwf', power: 64, attackingPower: 68, defendingPower: 35 } as Card,
      cf: { ...MOCK_CARDS[1], id: 'opp-cf-2', name: 'Chaandhupottu', position: 'cf', power: 63, attackingPower: 67, defendingPower: 30 } as Card,
      rwf: { ...MOCK_CARDS[1], id: 'opp-rwf-2', name: 'RWF Babu', position: 'rwf', power: 62, attackingPower: 65, defendingPower: 32 } as Card,
    },
  },
  {
    user_id: 'mock-opp-003',
    username: 'Kerala_Elite_FC',
    avatar_type: 'avatar_4',
    level: 8,
    squad_power: 92,
    lineup: {
      gk: { ...MOCK_CARDS[0], id: 'opp-gk-3', name: 'Suku GK', position: 'gk', power: 90, attackingPower: 25, defendingPower: 95 } as Card,
      lb: { ...MOCK_CARDS[0], id: 'opp-lb-3', name: 'LB Sunny', position: 'lb', power: 88, attackingPower: 58, defendingPower: 92 } as Card,
      cb1: { ...MOCK_CARDS[0], id: 'opp-cb1-3', name: 'Georgekutty', position: 'cb', power: 92, attackingPower: 48, defendingPower: 96 } as Card,
      cb2: { ...MOCK_CARDS[0], id: 'opp-cb2-3', name: 'CB Koshy', position: 'cb', power: 91, attackingPower: 46, defendingPower: 94 } as Card,
      rb: { ...MOCK_CARDS[0], id: 'opp-rb-3', name: 'RB Kurian', position: 'rb', power: 89, attackingPower: 60, defendingPower: 91 } as Card,
      dmf: { ...MOCK_CARDS[2], id: 'opp-dmf-3', name: 'Vasu Annan', position: 'dmf', power: 93, attackingPower: 78, defendingPower: 95 } as Card,
      cmf1: { ...MOCK_CARDS[3], id: 'opp-cmf1-3', name: 'Rajamanikyam', position: 'cmf', power: 95, attackingPower: 94, defendingPower: 90 } as Card,
      cmf2: { ...MOCK_CARDS[4], id: 'opp-cmf2-3', name: 'Aadu Thoma', position: 'cmf', power: 94, attackingPower: 92, defendingPower: 91 } as Card,
      lwf: { ...MOCK_CARDS[1], id: 'opp-lwf-3', name: 'LWF Stephen', position: 'lwf', power: 92, attackingPower: 96, defendingPower: 50 } as Card,
      cf: { ...MOCK_CARDS[1], id: 'opp-cf-3', name: 'Chaandhupottu', position: 'cf', power: 93, attackingPower: 98, defendingPower: 45 } as Card,
      rwf: { ...MOCK_CARDS[1], id: 'opp-rwf-3', name: 'RWF Antony', position: 'rwf', power: 90, attackingPower: 94, defendingPower: 48 } as Card,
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
