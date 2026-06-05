import { create } from 'zustand';
import { battleService, MOCK_OPPONENTS_SNAPSHOTS } from '@/services/battle/battleService';
import type { MatchmakingState, BattleRecord, MatchmakingSnapshot, BattleSlotResult, Card, UserCard, UserProfile } from '@/types';
import { useUserStore } from './useUserStore';
import { supabase } from '@/lib/supabase';
import { useUiStore } from './useUiStore';

import { mapProfileRow } from '@/services/profile/profileService';

// Replicating squad slot lists
type PositionSlot = 'gk' | 'lb' | 'cb1' | 'cb2' | 'rb' | 'dmf' | 'cmf1' | 'cmf2' | 'lwf' | 'cf' | 'rwf';
const SLOTS: PositionSlot[] = ['gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf'];

const calcSquadOvr = (squad: any, cards: UserCard[]): number => {
  if (!squad) return 0;
  let sum = 0;
  let count = 0;
  for (const slot of SLOTS) {
    const cardId = squad[slot];
    if (cardId) {
      const uc = cards.find((c) => c.id === cardId);
      if (uc?.card) {
        sum += uc.card.power;
        count++;
      }
    }
  }
  return count > 0 ? Math.round(sum / count) : 0;
};

export const resolveAttackingPower = (card: Card | null): number => {
  if (!card) return 0;
  return typeof card.attackingPower === 'number' ? card.attackingPower : card.power;
};

export const resolveDefendingPower = (card: Card | null): number => {
  if (!card) return 0;
  return typeof card.defendingPower === 'number' ? card.defendingPower : card.power;
};

export const resolveSlotResult = (attPower: number, defPower: number): 'attacker_win' | 'defender_win' | 'draw' => {
  if (attPower > defPower) return 'attacker_win';
  if (defPower > attPower) return 'defender_win';
  return 'draw';
};

export const triggerAudioHook = (slot: string, phase: string, outcome?: string) => {
  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
  if (!isDev) return;
  
  if (phase === 'intro') {
    console.log(`[AUDIO-HOOK] Playing intro sting for position: ${slot.toUpperCase()}`);
  } else if (phase === 'clash') {
    console.log(`[AUDIO-HOOK] Playing clash impact for position: ${slot.toUpperCase()}`);
  } else if (phase === 'resolved') {
    if (outcome === 'attacker_win') {
      console.log(`[AUDIO-HOOK] Playing victory trumpet shout for attacker.`);
    } else if (outcome === 'defender_win') {
      console.log(`[AUDIO-HOOK] Playing defended shield impact sound.`);
    } else {
      console.log(`[AUDIO-HOOK] Playing stalemate tie frequency sound.`);
    }
  }
};

export const BATTLE_SEQUENCE: PositionSlot[] = ['gk', 'cb1', 'cb2', 'lb', 'rb', 'cmf1', 'cmf2', 'dmf', 'lwf', 'rwf', 'cf'];

export const SLOT_LABELS: Record<PositionSlot, string> = {
  gk: 'GK',
  cb1: 'CB1',
  cb2: 'CB2',
  lb: 'LB',
  rb: 'RB',
  cmf1: 'CMF1',
  cmf2: 'CMF2',
  dmf: 'AMF',
  lwf: 'LWF',
  rwf: 'RWF',
  cf: 'CF',
};

interface BattleState {
  matchmakingState: MatchmakingState;
  activeBattle: BattleRecord | null;
  shield: any | null;
  history: BattleRecord[];
  error: string | null;
  currentSlotIndex: number;
  liveAttackerWins: number;
  liveDefenderWins: number;
  liveDraws: number;
  revealedSlots: BattleSlotResult[];
  currentClashPhase: 'intro' | 'reveal_attack' | 'reveal_defense' | 'clash' | 'resolved' | 'transition';
  deferredRewards: {
    xp: number;
    profileUpdates: Partial<UserProfile>;
    coins?: number;
    achievements?: string[];
    lootDrops?: any[];
    battlePassXp?: number;
    xpResult?: any;
    attackerProfile?: any;
  } | null;

  // ── Actions ──────────────────────────────────────────────────────────────────
  startMatchmaking: (
    userId: string,
    username: string,
    avatarType: string,
    level: number,
    squad: any,
    userCards: UserCard[]
  ) => Promise<void>;
  
  resolveBattle: () => Promise<void>;
  resetBattleState: () => void;
  dismissBattle: () => Promise<void>;
  fetchHistory: (userId: string) => Promise<void>;
  fetchUserShield: (userId: string) => Promise<void>;
}

export const useBattleStore = create<BattleState>((set, get) => {
  return {
    matchmakingState: 'idle',
    activeBattle: null,
    shield: null,
    history: [],
    error: null,
    currentSlotIndex: 0,
    liveAttackerWins: 0,
    liveDefenderWins: 0,
    liveDraws: 0,
    revealedSlots: [],
    currentClashPhase: 'intro',
    deferredRewards: null,

    startMatchmaking: async (userId, username, avatarType, level, squad, userCards) => {
      set({ matchmakingState: 'searching', error: null, activeBattle: null });

      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      const isMock = (import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true') || userId === '00000000-0000-0000-0000-000000000000';

      // 1. Calculate attacker overall OVR
      const attackerOvr = calcSquadOvr(squad, userCards);
      if (isDev) {
        console.log(`[BattleStore] Player overall OVR: ${attackerOvr}`);
      }
      
      // 2. Map attacker cards lineup
      const attackerLineup: Record<string, Card | null> = {};
      for (const slot of SLOTS) {
        const ucId = squad ? squad[slot] : null;
        if (ucId) {
          const uc = userCards.find(c => c.id === ucId);
          attackerLineup[slot] = uc?.card || null;
        } else {
          attackerLineup[slot] = null;
        }
      }

      const attacker_snapshot: MatchmakingSnapshot = {
        user_id: userId,
        username,
        avatar_type: avatarType,
        level,
        squad_power: attackerOvr,
        lineup: attackerLineup as MatchmakingSnapshot['lineup'],
      };

      try {
        if (isMock) {
          // Mock Matchmaking fallback
          await new Promise(r => setTimeout(r, 1500));
          
          if (get().matchmakingState !== 'searching') return;

          let eligibleOpponent = MOCK_OPPONENTS_SNAPSHOTS[0];
          let minDiff = Math.abs(eligibleOpponent.squad_power - attackerOvr);
          for (const opp of MOCK_OPPONENTS_SNAPSHOTS) {
            const diff = Math.abs(opp.squad_power - attackerOvr);
            if (diff < minDiff) {
              minDiff = diff;
              eligibleOpponent = opp;
            }
          }

          const battleId = 'mock-battle-' + Math.random().toString(36).substring(2, 11);
          const battleRecord: BattleRecord = {
            id: battleId,
            attacker_id: userId,
            defender_id: eligibleOpponent.user_id,
            attacker_username: username,
            defender_username: eligibleOpponent.username,
            attacker_snapshot,
            defender_snapshot: eligibleOpponent,
            attacker_score: 0,
            defender_score: 0,
            status: 'matched',
            result: 'draw',
            slots: [],
            created_at: new Date().toISOString(),
          };

          set({
            matchmakingState: 'matched',
            activeBattle: battleRecord,
          });
          return;
        }

        // Real Supabase matchmaking RPC
        const { data, error } = await supabase.rpc('create_pvp_battle');
        if (error) throw error;
        
        const result = data as any;
        if (!result.success) {
          throw new Error(result.reason || 'No real opponents available.');
        }

        await new Promise(r => setTimeout(r, 1500));

        if (get().matchmakingState !== 'searching') return;

        const battleRecord: BattleRecord = {
          id: result.battle_id,
          attacker_id: result.attacker_id,
          defender_id: result.defender_id,
          attacker_username: result.attacker_username,
          defender_username: result.defender_username,
          attacker_snapshot: result.attacker_snapshot,
          defender_snapshot: result.defender_snapshot,
          attacker_score: 0,
          defender_score: 0,
          status: 'matched',
          result: 'draw',
          slots: [],
          created_at: new Date().toISOString(),
        };

        set({
          matchmakingState: 'matched',
          activeBattle: battleRecord,
        });

      } catch (err: any) {
        console.error('[BattleStore] Matchmaking failed:', err);
        set({
          matchmakingState: 'idle',
          error: err.message || 'Matchmaking error. Please try again.',
        });
        useUiStore.getState().showToast(err.message || 'Matchmaking failed.', 'error');
      }
    },

    resolveBattle: async () => {
      const { activeBattle } = get();
      if (!activeBattle) return;

      const isMock = activeBattle.attacker_id === '00000000-0000-0000-0000-000000000000' ||
                     activeBattle.defender_id.startsWith('mock-');

      if (activeBattle.status !== 'matched') return;

      // 1. Initialize simulation state
      set({
        matchmakingState: 'resolving',
        currentSlotIndex: 0,
        liveAttackerWins: 0,
        liveDefenderWins: 0,
        liveDraws: 0,
        revealedSlots: [],
        currentClashPhase: 'intro',
      });

      const isAborted = () => {
        const current = get();
        return current.matchmakingState !== 'resolving' || !current.activeBattle || current.activeBattle.id !== activeBattle.id;
      };

      try {
        if (isMock) {
          // Play mock simulation locally
          const attLineup = activeBattle.attacker_snapshot.lineup;
          const defLineup = activeBattle.defender_snapshot.lineup;

          const slotResults: BattleSlotResult[] = [];
          let attWins = 0;
          let defWins = 0;
          let draws = 0;
          const logs: string[] = [];

          for (let i = 0; i < BATTLE_SEQUENCE.length; i++) {
            const slot = BATTLE_SEQUENCE[i];
            const attCard = (attLineup as any)[slot] as Card | null;
            const defCard = (defLineup as any)[slot] as Card | null;

            const attPower = resolveAttackingPower(attCard);
            const defPower = resolveDefendingPower(defCard);
            const outcome = resolveSlotResult(attPower, defPower);

            set({ 
              currentSlotIndex: i, 
              currentClashPhase: 'intro' 
            });
            triggerAudioHook(slot, 'intro');
            await new Promise(r => setTimeout(r, 600));
            if (isAborted()) return;

            set({ currentClashPhase: 'reveal_attack' });
            await new Promise(r => setTimeout(r, 500));
            if (isAborted()) return;

            set({ currentClashPhase: 'reveal_defense' });
            await new Promise(r => setTimeout(r, 500));
            if (isAborted()) return;

            set({ currentClashPhase: 'clash' });
            triggerAudioHook(slot, 'clash');
            await new Promise(r => setTimeout(r, 450));
            if (isAborted()) return;

            if (outcome === 'attacker_win') {
              attWins++;
              logs.push(`[${slot.toUpperCase()}] Attacking ${attCard?.name || 'Ball'} defeats defending ${defCard?.name || 'def'} (${attPower} vs ${defPower})`);
            } else if (outcome === 'defender_win') {
              defWins++;
              logs.push(`[${slot.toUpperCase()}] Defending ${defCard?.name || 'def'} blocks attacking ${attCard?.name || 'Ball'} (${defPower} vs ${attPower})`);
            } else {
              draws++;
              logs.push(`[${slot.toUpperCase()}] Clashing cards draw at position (${attPower} vs ${defPower})`);
            }

            const currentSlotResult: BattleSlotResult = {
              slot,
              attacker_card: attCard,
              defender_card: defCard,
              attacker_score: attPower,
              defender_score: defPower,
              outcome,
            };

            slotResults.push(currentSlotResult);

            set(state => ({
              currentClashPhase: 'resolved',
              liveAttackerWins: attWins,
              liveDefenderWins: defWins,
              liveDraws: draws,
              revealedSlots: [...state.revealedSlots, currentSlotResult]
            }));

            triggerAudioHook(slot, 'resolved', outcome);
            await new Promise(r => setTimeout(r, 850));
            if (isAborted()) return;

            set({ currentClashPhase: 'transition' });
            await new Promise(r => setTimeout(r, 400));
            if (isAborted()) return;
          }

          let finalResult: 'attacker_win' | 'defender_win' | 'draw' = 'draw';
          if (attWins > defWins) finalResult = 'attacker_win';
          else if (defWins > attWins) finalResult = 'defender_win';

          const completedBattle: BattleRecord = {
            ...activeBattle,
            status: 'completed',
            attacker_score: attWins,
            defender_score: defWins,
            result: finalResult,
            slots: slotResults,
          };

          battleService.saveBattleRecord(completedBattle);
          battleService.saveBattleLogs(completedBattle.id, logs);

          let xpReward = finalResult === 'attacker_win' ? 30 : finalResult === 'defender_win' ? 10 : 15;
          const profileUpdates = finalResult === 'attacker_win' 
            ? { wins: (useUserStore.getState().profile?.wins ?? 0) + 1 }
            : finalResult === 'defender_win'
            ? { losses: (useUserStore.getState().profile?.losses ?? 0) + 1 }
            : {};

          set({
            matchmakingState: 'completed',
            activeBattle: completedBattle,
            shield: null,
            deferredRewards: {
              xp: xpReward,
              profileUpdates,
            }
          });
          return;
        }

        // Real Supabase simulation RPC call
        const { data, error } = await (supabase as any).rpc('resolve_pvp_battle', {
          p_battle_id: activeBattle.id,
        });

        if (error) throw error;
        
        const serverResult = data as any;
        const completedBattle = serverResult.battle_record as BattleRecord;
        const slotsFromServer = completedBattle.slots as any[];

        // Run sequential UI clash pacing animation based on server-evaluated slots
        for (let i = 0; i < slotsFromServer.length; i++) {
          const slotResult = slotsFromServer[i];
          const slot = slotResult.slot;
          
          set({ 
            currentSlotIndex: i, 
            currentClashPhase: 'intro' 
          });
          triggerAudioHook(slot, 'intro');
          await new Promise(r => setTimeout(r, 600));
          if (isAborted()) return;

          set({ currentClashPhase: 'reveal_attack' });
          await new Promise(r => setTimeout(r, 500));
          if (isAborted()) return;

          set({ currentClashPhase: 'reveal_defense' });
          await new Promise(r => setTimeout(r, 500));
          if (isAborted()) return;

          set({ currentClashPhase: 'clash' });
          triggerAudioHook(slot, 'clash');
          await new Promise(r => setTimeout(r, 450));
          if (isAborted()) return;

          let runningAttWins = 0;
          let runningDefWins = 0;
          let runningDraws = 0;
          for (let j = 0; j <= i; j++) {
            const outcome = slotsFromServer[j].outcome;
            if (outcome === 'attacker_win') runningAttWins++;
            else if (outcome === 'defender_win') runningDefWins++;
            else runningDraws++;
          }

          set(state => ({
            currentClashPhase: 'resolved',
            liveAttackerWins: runningAttWins,
            liveDefenderWins: runningDefWins,
            liveDraws: runningDraws,
            revealedSlots: [...state.revealedSlots, slotResult]
          }));

          triggerAudioHook(slot, 'resolved', slotResult.outcome);
          await new Promise(r => setTimeout(r, 850));
          if (isAborted()) return;

          set({ currentClashPhase: 'transition' });
          await new Promise(r => setTimeout(r, 400));
          if (isAborted()) return;
        }

        const newShield = await battleService.getShield(completedBattle.attacker_id);

        set({
          matchmakingState: 'completed',
          activeBattle: completedBattle,
          shield: newShield.data,
          deferredRewards: {
            xp: serverResult.xp_gained,
            profileUpdates: {},
            xpResult: serverResult.xp_result,
            attackerProfile: serverResult.attacker_profile,
          }
        });

      } catch (err: any) {
        console.error('[BattleStore] Resolution failed:', err);
        set({
          matchmakingState: 'idle',
          error: err.message || 'Error resolving battle record.',
        });
        useUiStore.getState().showToast(err.message || 'Battle resolution failed.', 'error');
      }
    },

    resetBattleState: () => {
      set({ matchmakingState: 'idle', activeBattle: null, error: null, deferredRewards: null });
    },

    dismissBattle: async () => {
      const { deferredRewards, resetBattleState } = get();
      
      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Battle dismissed');
      }

      resetBattleState();

      if (deferredRewards) {
        if (deferredRewards.attackerProfile) {
          // Real DB flow: update client state to match server-calculated values
          const oldLevel = useUserStore.getState().profile?.level || (deferredRewards.attackerProfile.level - 1);
          const mapped = mapProfileRow(deferredRewards.attackerProfile);
          useUserStore.getState().setProfile(mapped);

          // If server reported level up, trigger reward overlay
          if (deferredRewards.xpResult && deferredRewards.xpResult.leveled_up) {
            useUiStore.getState().setLevelUpAnimationData({
              oldLevel: oldLevel,
              newLevel: deferredRewards.xpResult.level,
              rewards: deferredRewards.xpResult.rewards,
              rewardCard: deferredRewards.xpResult.reward_card,
            });
          }
        } else {
          // Mock/Local fallback: apply client-side updates
          const { xp, profileUpdates } = deferredRewards;
          if (Object.keys(profileUpdates).length > 0) {
            await useUserStore.getState().updateProfile(profileUpdates);
          }
          if (xp > 0) {
            await useUserStore.getState().addXp(xp);
          }
        }
      }
    },

    fetchHistory: async (userId) => {
      const res = await battleService.fetchBattleHistory(userId);
      if (!res.error && res.data) {
        set({ history: res.data });
      }
    },

    fetchUserShield: async (userId) => {
      const res = await battleService.getShield(userId);
      if (!res.error) {
        set({ shield: res.data });
      }
    },
  };
});
