import { create } from 'zustand';
import { battleService } from '@/services/battle/battleService';
import type { MatchmakingState, BattleRecord, MatchmakingSnapshot, BattleSlotResult, Card, UserCard, UserProfile } from '@/types';
import { useUserStore } from './useUserStore';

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

      const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                    (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

      if (isDev) {
        console.log('[BattleStore] Matchmaking started');
      }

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
        // 3. Fetch potential opponents
        const oppsResponse = await battleService.fetchOpponents(userId);
        if (oppsResponse.error || !oppsResponse.data) {
          throw new Error(oppsResponse.error?.message || 'Failed to fetch opponents.');
        }

        const allOpponents = oppsResponse.data;
        let eligibleOpponent: MatchmakingSnapshot | null = null;
        let searchRadius = 10;
        let loops = 0;

        // 4. Matchmaking loop with radius expansion (up to OVR radius 100)
        while (!eligibleOpponent && searchRadius <= 100 && loops < 10) {
          if (isDev) {
            console.log(`[BattleStore] Search OVR radius: +/- ${searchRadius}`);
          }

          const candidates = allOpponents.filter(opp => {
            // Exclude self (already done in service, but check as double-safety)
            if (opp.user_id === userId) return false;

            // Exclude invalid squads (0 power)
            if (opp.squad_power <= 0) return false;

            // Check if OVR is within current radius
            const ovrDiff = Math.abs(opp.squad_power - attackerOvr);
            if (ovrDiff > searchRadius) return false;

            return true;
          });

          // 5. Shield Validation for eligible candidates
          const validCandidates: MatchmakingSnapshot[] = [];
          for (const cand of candidates) {
            const shieldRes = await battleService.getShield(cand.user_id);
            const isShielded = shieldRes.data !== null && shieldRes.data !== undefined;
            if (isDev) {
              console.log(`[BattleStore] Shield validation for ${cand.username}: ${isShielded ? 'SHIELDED (Excluded)' : 'ACTIVE (Eligible)'}`);
            }
            if (!isShielded) {
              validCandidates.push(cand);
            }
          }

          if (isDev) {
            console.log(`[BattleStore] Eligible opponents found at radius ${searchRadius}: ${validCandidates.length}`);
          }

          if (validCandidates.length > 0) {
            // Select random opponent from eligible candidates
            eligibleOpponent = validCandidates[Math.floor(Math.random() * validCandidates.length)];
            break;
          }

          // Expand radius
          searchRadius += 10;
          loops++;
        }

        // 6. Fallback if no opponent is found (dynamic search failed to find candidates)
        if (!eligibleOpponent) {
          if (isDev) {
            console.log('[BattleStore] No shielded/valid candidates found in range. Resolving fallback manager.');
          }
          // fallback to any opponent from the pool, ignoring OVR radius but still avoiding self/invalid
          const fallbackList = allOpponents.filter(opp => opp.user_id !== userId && opp.squad_power > 0);
          if (fallbackList.length > 0) {
            eligibleOpponent = fallbackList[Math.floor(Math.random() * fallbackList.length)];
          } else {
            // Ultimate fallback (e.g. mock manager if database is completely empty)
            throw new Error('No opponents available in the registry.');
          }
        }

        // Artificial search delay for UX excitement (simulate searching)
        await new Promise(r => setTimeout(r, 1500));

        // Create the pre-match matched record
        const battleId = eligibleOpponent.user_id.startsWith('mock-') 
          ? `battle-${Math.random().toString(36).substring(2, 11)}` 
          : (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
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
        set({
          matchmakingState: 'idle',
          error: err.message || 'Matchmaking error. Please try again.',
        });
      }
    },

    resolveBattle: async () => {
      const { activeBattle } = get();
      if (!activeBattle || activeBattle.status !== 'matched') return;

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
        if (isDev) {
          console.log(`[DEV-DIAGNOSTIC] Rendering slot intro for slot: ${slot.toUpperCase()}`);
        }
        triggerAudioHook(slot, 'intro');
        await new Promise(r => setTimeout(r, 600));

        // Phase 2: Attacker stat reveal (Requirement 14 & 5)
        set({ currentClashPhase: 'reveal_attack' });
        if (isDev) {
          console.log(`[DEV-DIAGNOSTIC] ATT reveal triggered for ${slot.toUpperCase()}: ${attPower}`);
        }
        await new Promise(r => setTimeout(r, 500));

        // Phase 3: Defender stat reveal (Requirement 14 & 5)
        set({ currentClashPhase: 'reveal_defense' });
        if (isDev) {
          console.log(`[DEV-DIAGNOSTIC] DEF reveal triggered for ${slot.toUpperCase()}: ${defPower}`);
        }
        await new Promise(r => setTimeout(r, 500));

        // Phase 4: Clash Impact (Requirement 14 & 6)
        set({ currentClashPhase: 'clash' });
        if (isDev) {
          console.log(`[DEV-DIAGNOSTIC] Clash animation triggered for ${slot.toUpperCase()}`);
        }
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
          console.log('[DEV-DIAGNOSTIC] Active clash result updated');
          console.log('[DEV-DIAGNOSTIC] Previous result replaced');
          console.log('[DEV-DIAGNOSTIC] Feed entry archived');
          console.log(`[DEV-DIAGNOSTIC] Entering clash phase: resolved. Position: ${slot.toUpperCase()}, Winner: ${outcome}`);
          console.log(`  Current totals: Attacker ${attWins} - Defender ${defWins} - Draws ${draws}`);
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

        // 3. Apply 1-hour shield protection for both players:
        // - Attacker gets shield to prevent instant back-to-back counters
        // - Defender gets shield after being attacked to prevent spam farming
        const ONE_HOUR = 3600;
        await battleService.setShield(completedBattle.attacker_id, ONE_HOUR);
        await battleService.setShield(completedBattle.defender_id, ONE_HOUR);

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

        // Fetch refreshed user shield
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
