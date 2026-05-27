import { create } from 'zustand';
import { battleService } from '@/services/battle/battleService';
import type { MatchmakingState, BattleRecord, MatchmakingSnapshot, BattleSlotResult, Card, UserCard, UserProfile } from '@/types';
import { useUserStore } from './useUserStore';
import { supabase } from '@/lib/supabase';
import { useUiStore } from './useUiStore';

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

      console.log('Simulation Match clicked');
      console.log('mock disabled = true');
      console.log('current user id:', userId);
      console.log('current user squad:', squad);

      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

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
        // 3. Fetch raw Supabase squads first to check for any RLS/permission issues and get all candidates
        let rawSupabaseSquads: any[] = [];
        let queryErrorMsg: string | null = null;
        try {
          const { data, error } = await supabase.rpc('get_matchmaking_opponents', {
            p_user_id: userId,
          });
          if (error) {
            queryErrorMsg = `RLS/no permission: ${error.message}`;
          } else {
            rawSupabaseSquads = (data as any[]) || [];
          }
        } catch (err: any) {
          queryErrorMsg = `RLS/no permission: ${err.message || err}`;
        }

        console.log('real opponents fetched:', rawSupabaseSquads);

        const rejectedRealSquads: Array<{ username: string; user_id: string; reason: string }> = [];
        const eligibleRealOpponents: MatchmakingSnapshot[] = [];

        for (const opp of rawSupabaseSquads) {
          if (opp.user_id === userId) {
            rejectedRealSquads.push({ username: opp.username, user_id: opp.user_id, reason: 'same user' });
            continue;
          }
          if (!opp.username || !opp.user_id) {
            rejectedRealSquads.push({ username: opp.username || 'unknown', user_id: opp.user_id || 'unknown', reason: 'profile missing' });
            continue;
          }
          if (opp.squad_power <= 0) {
            rejectedRealSquads.push({ username: opp.username, user_id: opp.user_id, reason: 'total_power <= 0' });
            continue;
          }

          // Check missing positions
          const missingSlots: string[] = [];
          for (const slot of SLOTS) {
            if (!opp.lineup || !opp.lineup[slot]) {
              missingSlots.push(slot);
            }
          }
          if (missingSlots.length > 0) {
            rejectedRealSquads.push({
              username: opp.username,
              user_id: opp.user_id,
              reason: `missing positions: ${missingSlots.join(', ')}`
            });
            continue;
          }

          // Check active shield status (inactive squad check)
          const shieldRes = await battleService.getShield(opp.user_id);
          if (shieldRes.data !== null && shieldRes.data !== undefined) {
            rejectedRealSquads.push({ username: opp.username, user_id: opp.user_id, reason: 'inactive squad (active defender shield)' });
            continue;
          }

          eligibleRealOpponents.push(opp);
        }

        console.log('eligible opponents after filtering:', eligibleRealOpponents);

        // Under the new requirement, mock data is strictly disabled for Simulation Matches.
        // If no real opponents are found, show a specific error.
        if (eligibleRealOpponents.length === 0) {
          let reason = '';
          if (queryErrorMsg) {
            reason = `RLS/no permission error: ${queryErrorMsg}`;
          } else if (rawSupabaseSquads.length === 0) {
            reason = 'query returned empty (no other squads in database)';
          } else {
            const uniqueReasons = Array.from(new Set(rejectedRealSquads.map(r => r.reason)));
            reason = `All real squads rejected: ${uniqueReasons.join(', ')}`;
          }
          console.log('reason if no opponent is found:', reason);
          throw new Error('No real opponents available.');
        }

        // Selected opponent selection: OVR expansion among eligible real players
        let eligibleOpponent: MatchmakingSnapshot | null = null;
        let searchRadius = 10;
        let loops = 0;
        while (!eligibleOpponent && searchRadius <= 100 && loops < 10) {
          const matchingOvr = eligibleRealOpponents.filter(opp => {
            const ovrDiff = Math.abs(opp.squad_power - attackerOvr);
            return ovrDiff <= searchRadius;
          });
          if (matchingOvr.length > 0) {
            eligibleOpponent = matchingOvr[Math.floor(Math.random() * matchingOvr.length)];
            break;
          }
          searchRadius += 10;
          loops++;
        }

        if (!eligibleOpponent && eligibleRealOpponents.length > 0) {
          eligibleOpponent = eligibleRealOpponents[Math.floor(Math.random() * eligibleRealOpponents.length)];
        }

        if (!eligibleOpponent) {
          console.log('reason if no opponent is found: OVR search failed to resolve');
          throw new Error('No real opponents available.');
        }

        // Pre-evaluate details for hard rule guard checks
        const opponent = eligibleOpponent as any;
        const opponentId = opponent.id || opponent.user_id;
        const opponentUserId = opponent.user_id;
        const opponentSource = opponent.source || (opponentUserId && opponentUserId.startsWith('mock') ? 'mock' : 'real');
        const opponentIsMock = opponent.isMock === true || opponentSource === 'mock' || (opponentId && opponentId.startsWith('mock')) || (opponentUserId && opponentUserId.startsWith('mock')) || false;
        
        const isRealOpponent = !opponentIsMock && !!opponentUserId && !opponentUserId.startsWith('mock');

        // Console logs right before match starts:
        console.log('selectedOpponent:', opponent);
        console.log('selectedOpponent.id:', opponentId);
        console.log('selectedOpponent.user_id:', opponentUserId);
        console.log('selectedOpponent.source:', opponentSource);
        console.log('selectedOpponent.isMock:', opponentIsMock);
        console.log('isRealOpponent =', isRealOpponent);

        // Hard rule guard
        if (opponentIsMock || opponentSource === 'mock' || (opponentId && opponentId.startsWith('mock')) || !opponentUserId) {
          set({ matchmakingState: 'idle', activeBattle: null });
          useUiStore.getState().showToast("Mock opponents are disabled for Simulation Match.", "error");
          return; // do NOT start the match, do NOT create battle
        }

        console.log('selected opponent:', eligibleOpponent);
        console.log('battle home_user_id:', userId);
        console.log('battle away_user_id:', eligibleOpponent.user_id);

        // Keep 10 diagnostic logs to browser console for comprehensive debugging:
        console.log('=== MATCHMAKING DIAGNOSTICS START ===');
        console.log('1. currentUserId:', userId);
        console.log('2. currentUserProfile:', useUserStore.getState().profile);
        console.log('3. currentUserSquad:', squad);
        console.log('4. currentUserSquad.total_power / OVR:', `Total Power: ${squad?.total_power ?? 0} / OVR: ${attackerOvr}`);
        console.log('5. all squads fetched from Supabase:', rawSupabaseSquads);
        console.log('6. eligible opponent squads after filtering:', eligibleRealOpponents);
        console.log('7. rejected squads with reason:', rejectedRealSquads);
        if (queryErrorMsg) {
          console.log('   - RLS/no permission:', queryErrorMsg);
        }
        if (rawSupabaseSquads.length === 0 && !queryErrorMsg) {
          console.log('   - query returned empty: true');
        }
        console.log('8. final selected opponent:', eligibleOpponent);
        console.log('9. whether mock fallback was used:', false);
        console.log('10. exact reason mock fallback was used: N/A (mock disabled = true)');
        console.log('=== MATCHMAKING DIAGNOSTICS END ===');

        // Artificial search delay for UX excitement (simulate searching)
        await new Promise(r => setTimeout(r, 1500));

        // Create the pre-match matched record
        const battleId = (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
              const r = Math.random() * 16 | 0;
              return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
            }));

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

      // Hard rule guard check in resolveBattle
      const opponent = activeBattle.defender_snapshot as any;
      const opponentId = opponent.id || opponent.user_id;
      const opponentUserId = opponent.user_id;
      const opponentSource = opponent.source || (opponentUserId && opponentUserId.startsWith('mock') ? 'mock' : 'real');
      const opponentIsMock = opponent.isMock === true || opponentSource === 'mock' || (opponentId && opponentId.startsWith('mock')) || (opponentUserId && opponentUserId.startsWith('mock')) || false;

      // Print logs inside resolveBattle too for diagnostics
      const isRealOpponent = !opponentIsMock && !!opponentUserId && !opponentUserId.startsWith('mock');
      console.log('resolveBattle called');
      console.log('selectedOpponent:', opponent);
      console.log('selectedOpponent.id:', opponentId);
      console.log('selectedOpponent.user_id:', opponentUserId);
      console.log('selectedOpponent.source:', opponentSource);
      console.log('selectedOpponent.isMock:', opponentIsMock);
      console.log('isRealOpponent =', isRealOpponent);

      if (opponentIsMock || opponentSource === 'mock' || (opponentId && opponentId.startsWith('mock')) || !opponentUserId) {
        set({ matchmakingState: 'idle', activeBattle: null });
        useUiStore.getState().showToast("Mock opponents are disabled for Simulation Match.", "error");
        return;
      }

      if (activeBattle.status !== 'matched') return;

      // 1. Initialize simulation state (Requirement 5 & 7)
      set({
        matchmakingState: 'resolving',
        currentSlotIndex: 0,
        liveAttackerWins: 0,
        liveDefenderWins: 0,
        liveDraws: 0,
        revealedSlots: [],
        currentClashPhase: 'intro',
      });

      const attLineup = activeBattle.attacker_snapshot.lineup;
      const defLineup = activeBattle.defender_snapshot.lineup;

      const slotResults: BattleSlotResult[] = [];
      let attWins = 0;
      let defWins = 0;
      let draws = 0;
      const logs: string[] = [];

      // ─── Positional Clash Engine (Stage 11B Sequential Resolution) ──────────
      // Resolves individual position slots in BATTLE_SEQUENCE order.
      // Transitions through pacing phases to drive gradual tactical discovery.
      for (let i = 0; i < BATTLE_SEQUENCE.length; i++) {
        const slot = BATTLE_SEQUENCE[i];
        const attCard = (attLineup as any)[slot] as Card | null;
        const defCard = (defLineup as any)[slot] as Card | null;

        const attPower = resolveAttackingPower(attCard);
        const defPower = resolveDefendingPower(defCard);
        const outcome = resolveSlotResult(attPower, defPower);

        const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

        // Phase 1: Slot Setup Intro (Requirement 14 & 1)
        set({ 
          currentSlotIndex: i, 
          currentClashPhase: 'intro' 
        });
        triggerAudioHook(slot, 'intro');
        await new Promise(r => setTimeout(r, 600));

        // Phase 2: Attacker stat reveal (Requirement 14 & 5)
        set({ currentClashPhase: 'reveal_attack' });
        await new Promise(r => setTimeout(r, 500));

        // Phase 3: Defender stat reveal (Requirement 14 & 5)
        set({ currentClashPhase: 'reveal_defense' });
        await new Promise(r => setTimeout(r, 500));

        // Phase 4: Clash Impact (Requirement 14 & 6)
        set({ currentClashPhase: 'clash' });
        triggerAudioHook(slot, 'clash');
        await new Promise(r => setTimeout(r, 450));

        // Phase 5: Clash Resolved (Requirement 14 & 7)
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

        if (isDev) {
          console.log(`[DEV-DIAGNOSTIC] Slot ${slot.toUpperCase()} resolved: ${outcome} (${attPower} vs ${defPower}). Totals: A=${attWins} D=${defWins} D=${draws}`);
        }
        triggerAudioHook(slot, 'resolved', outcome);
        await new Promise(r => setTimeout(r, 850));

        // Phase 6: Transition to next slot (Requirement 14)
        set({ currentClashPhase: 'transition' });
        await new Promise(r => setTimeout(r, 400));
      }

      let finalResult: 'attacker_win' | 'defender_win' | 'draw' = 'draw';
      if (attWins > defWins) {
        finalResult = 'attacker_win';
      } else if (defWins > attWins) {
        finalResult = 'defender_win';
      }

      const completedBattle: BattleRecord = {
        ...activeBattle,
        status: 'completed',
        attacker_score: attWins,
        defender_score: defWins,
        result: finalResult,
        slots: slotResults,
      };

      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      if (isDev) {
        console.log('[BattleStore] Battle created', {
          battleId: completedBattle.id,
          attacker: completedBattle.attacker_username,
          defender: completedBattle.defender_username,
          score: `${attWins} - ${defWins}`,
          result: finalResult,
        });
      }

      try {
        // 1. Save completed record to history
        await battleService.saveBattleRecord(completedBattle);

        // 2. Save match narration logs
        await battleService.saveBattleLogs(completedBattle.id, logs);

        // 3. Apply 1-hour shield protection for DEFENDER ONLY:
        // - Defender gets shield after being attacked to prevent spam farming
        // - Attacker does NOT receive a shield — they remain free to attack other opponents
        const ONE_HOUR = 3600;
        await battleService.setShield(completedBattle.defender_id, ONE_HOUR);

        const isDev2 = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                       (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
        if (isDev2) {
          console.log('[DEV-DIAGNOSTIC] Defender shield granted', { defenderId: completedBattle.defender_id, durationSeconds: ONE_HOUR });
          console.log('[DEV-DIAGNOSTIC] Attacker shield skipped', { attackerId: completedBattle.attacker_id });
        }

        // Defer wins/losses/XP increments for local simulation (Requirement 1 & 3)
        let xpReward = 0;
        const profileUpdates: Partial<UserProfile> = {};

        if (finalResult === 'attacker_win') {
          const profile = useUserStore.getState().profile;
          if (profile) {
            profileUpdates.wins = (profile.wins ?? 0) + 1;
            xpReward = 30;
          }
        } else if (finalResult === 'defender_win') {
          const profile = useUserStore.getState().profile;
          if (profile) {
            profileUpdates.losses = (profile.losses ?? 0) + 1;
            xpReward = 10;
          }
        } else {
          xpReward = 15;
        }

        const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                      (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Deferred battle rewards queued', { xp: xpReward, profileUpdates });
        }

        // Attacker has no shield — fetch returns null (attacker remains matchmaking-eligible)
        const newShield = await battleService.getShield(completedBattle.attacker_id);

        // Notification preparation for online attack (Requirement 11)
        // If the defender were online, they would receive this event payload:
        const onlineAttackPayload = {
          type: 'online_attack',
          metadata: {
            battleId: completedBattle.id,
            attackerId: completedBattle.attacker_id,
            attackerUsername: completedBattle.attacker_username,
            defenderId: completedBattle.defender_id,
            defenderUsername: completedBattle.defender_username,
            message: `Your squad is under attack by ${completedBattle.attacker_username}`,
            timestamp: new Date().toISOString()
          }
        };

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Dispatching Online Attack Event Payload:', onlineAttackPayload);
          console.log('[DEV-DIAGNOSTIC] online_attack suppressed for local simulation');
        }

        // Suppressed local simulation dispatches (Requirement 1)
        // useUiStore.getState().showNotification('online_attack', ...) is removed

        set({
          matchmakingState: 'completed',
          activeBattle: completedBattle,
          shield: newShield.data,
          deferredRewards: {
            xp: xpReward,
            profileUpdates,
          }
        });

      } catch (err: any) {
        set({
          matchmakingState: 'idle',
          error: err.message || 'Error resolving battle record.',
        });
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

      // 1. Close battle overlay (reset matchmaking state)
      resetBattleState();

      // 2. Flush deferred rewards
      if (deferredRewards) {
        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Flushing deferred progression queue');
        }
        const { xp, profileUpdates } = deferredRewards;

        // Apply profile updates (wins/losses)
        if (Object.keys(profileUpdates).length > 0) {
          await useUserStore.getState().updateProfile(profileUpdates);
        }

        // Then apply XP (which might trigger level-up overlay)
        if (xp > 0) {
          await useUserStore.getState().addXp(xp);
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
