import React from 'react';
import { PageContainer } from '../../components/layout/AppLayout';
import { useUserStore } from '../../stores/useUserStore';
import { useUiStore } from '../../stores/useUiStore';
import { DevConnectionPanel } from '../../components/ui/DevConnectionPanel';
import { DailyRewardPanel } from '../../components/progression/DailyRewardPanel';
import { StarterMissionsPanel } from '../../components/progression/StarterMissionsPanel';
import { useSquad } from '../../hooks/useSquad';
import { useUserCards } from '../../hooks/useUserCards';
import { Play, TrendingUp, Copy, Check, Loader2, X, Trophy, Skull } from 'lucide-react';
import type { Squad, UserCard } from '../../types';
import { useBattleStore, BATTLE_SEQUENCE, SLOT_LABELS, resolveAttackingPower, resolveDefendingPower } from '../../stores/useBattleStore';

type PositionSlot = 'gk' | 'lb' | 'cb1' | 'cb2' | 'rb' | 'dmf' | 'cmf1' | 'cmf2' | 'lwf' | 'cf' | 'rwf';

/** Calculates the average OVR of all filled squad slots. Returns 0 if nothing is equipped. */
const calcSquadOvr = (squad: Partial<Squad> | null | undefined, cards: UserCard[]): number => {
  if (!squad) return 0;
  const slots: PositionSlot[] = ['gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf'];
  let sum = 0;
  let count = 0;
  for (const slot of slots) {
    const cardId = (squad as any)[slot];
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

const POSITION_MOODS: Record<string, { border: string; bg: string; glow: string; text: string; label: string }> = {
  gk: { border: 'border-indigo-800/40', bg: 'bg-indigo-950/20', glow: 'shadow-indigo-950/20', text: 'text-indigo-400', label: 'GOALKEEPER DUEL' },
  cb1: { border: 'border-slate-800/60', bg: 'bg-slate-900/40', glow: 'shadow-slate-950/20', text: 'text-slate-400', label: 'CENTER BACK CLASH' },
  cb2: { border: 'border-slate-800/60', bg: 'bg-slate-900/40', glow: 'shadow-slate-950/20', text: 'text-slate-400', label: 'CENTER BACK CLASH' },
  lb: { border: 'border-slate-800/50', bg: 'bg-slate-900/35', glow: 'shadow-slate-950/20', text: 'text-slate-400', label: 'DEFENSIVE FLANK CLASH' },
  rb: { border: 'border-slate-800/50', bg: 'bg-slate-900/35', glow: 'shadow-slate-950/20', text: 'text-slate-400', label: 'DEFENSIVE FLANK CLASH' },
  cmf1: { border: 'border-emerald-800/30', bg: 'bg-emerald-950/15', glow: 'shadow-emerald-950/15', text: 'text-emerald-400', label: 'MIDFIELD CONTROL' },
  cmf2: { border: 'border-emerald-800/30', bg: 'bg-emerald-950/15', glow: 'shadow-emerald-950/15', text: 'text-emerald-400', label: 'MIDFIELD CONTROL' },
  dmf: { border: 'border-cyan-800/30', bg: 'bg-cyan-950/15', glow: 'shadow-cyan-950/15', text: 'text-cyan-400', label: 'MIDFIELD CONTROL' },
  lwf: { border: 'border-amber-800/35', bg: 'bg-amber-950/20', glow: 'shadow-amber-950/20', text: 'text-amber-400', label: 'FINAL STRIKER SHOWDOWN' },
  rwf: { border: 'border-amber-800/35', bg: 'bg-amber-950/20', glow: 'shadow-amber-950/20', text: 'text-amber-400', label: 'FINAL STRIKER SHOWDOWN' },
  cf: { border: 'border-red-800/40', bg: 'bg-red-950/25', glow: 'shadow-red-950/30', text: 'text-red-400', label: 'FINAL STRIKER SHOWDOWN' },
};

const Dashboard: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const showToast = useUiStore((state) => state.showToast);
  const [copied, setCopied] = React.useState(false);

  // Zustand Battle store integrations
  const {
    matchmakingState,
    activeBattle,
    shield,
    startMatchmaking,
    resolveBattle,
    resetBattleState,
    dismissBattle,
    fetchUserShield,
    currentSlotIndex,
    liveAttackerWins,
    liveDefenderWins,
    liveDraws,
    revealedSlots,
    currentClashPhase,
  } = useBattleStore();

  // Live squad + inventory data
  const { squad } = useSquad(profile?.id);
  const { data: userCards = [] } = useUserCards(profile?.id);

  // Real-time squad OVR derived from active lineup
  const squadOvr = calcSquadOvr(squad, userCards);
  const ovrLabel = squadOvr > 0 ? `${squadOvr} OVR` : '— OVR';

  // Unique card types owned (count of distinct card_id values)
  const uniqueCardsOwned = React.useMemo(() => {
    const seen = new Set<string>();
    userCards.forEach((uc) => seen.add(uc.card_id));
    return seen.size;
  }, [userCards]);

  const handleCopyCode = () => {
    if (profile) {
      navigator.clipboard.writeText(profile.referralCode);
      setCopied(true);
      showToast('Referral code copied to clipboard!', 'success');
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Fetch active shield for user on mount
  React.useEffect(() => {
    if (profile?.id) {
      fetchUserShield(profile.id);
    }
  }, [profile?.id, fetchUserShield]);

  const handleSimulationMatch = () => {
    if (!profile) return;
    if (squadOvr === 0) {
      showToast('Please equip your squad lineup before simulating a match!', 'error');
      return;
    }
    startMatchmaking(
      profile.id,
      profile.username,
      profile.avatarType || 'avatar_1',
      profile.level ?? 1,
      squad,
      userCards
    );
  };

  return (
    <PageContainer className="bg-radial-pitch flex flex-col gap-6">
      {/* Backend Dev Connection Check */}
      <DevConnectionPanel />

      {/* 1. Welcoming Hero Banner */}
      <section className="bg-slate-950/50 border border-slate-800/80 backdrop-blur-md rounded-2xl p-5 shadow-2xl flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold text-emerald-400 uppercase tracking-widest">
            Welcome, Manager
          </span>
          <h1 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
            {profile?.username}
            {shield && (
              <span className="text-[8px] bg-blue-500/20 text-blue-400 border border-blue-500/30 px-1.5 py-0.5 rounded-full font-black uppercase tracking-wider flex items-center gap-0.5 animate-pulse">
                Shielded
              </span>
            )}
          </h1>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="bg-slate-900/50 border border-slate-800/50 rounded-xl p-3.5 flex flex-col gap-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
              Active Squad Rating
            </span>
            <span className="text-xl font-black text-emerald-400">{ovrLabel}</span>
          </div>
          <div className="bg-slate-900/50 border border-slate-800/50 rounded-xl p-3.5 flex flex-col gap-1">
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400">
              Cards Owned
            </span>
            <span className="text-xl font-black text-amber-500">
              {uniqueCardsOwned > 0 ? uniqueCardsOwned : '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Daily check-in streak reward panel */}
      <DailyRewardPanel />

      {/* Starter onboarding missions panel — includes starter recruitment tracking */}
      <StarterMissionsPanel />

      {/* 2. Tactical Operations Hub */}
      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-extrabold tracking-wider text-slate-300 uppercase px-1">
          Tactical Operations
        </h2>

        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={handleSimulationMatch}
            disabled={matchmakingState !== 'idle'}
            className="bg-glass-gradient border border-slate-800 hover:border-emerald-500/30 rounded-xl p-4 flex flex-col gap-2 items-start text-left active:scale-95 transition-all duration-200 shadow-lg cursor-pointer disabled:opacity-50"
          >
            <div className="w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-800/50 flex items-center justify-center text-emerald-400">
              <Play className="w-4 h-4 fill-current animate-pulse" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-slate-200">Simulation Match</span>
              <span className="text-[9px] text-slate-400">Async Football Battle</span>
            </div>
          </button>

          <button className="bg-glass-gradient border border-slate-800 hover:border-amber-500/30 rounded-xl p-4 flex flex-col gap-2 items-start text-left active:scale-95 transition-all duration-200 shadow-lg">
            <div className="w-9 h-9 rounded-lg bg-amber-950/80 border border-amber-800/50 flex items-center justify-center text-amber-400">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-bold text-slate-200">Rankings</span>
              <span className="text-[9px] text-slate-400">Squad Leaderboard</span>
            </div>
          </button>
        </div>
      </section>

      {/* 3. Instant Share Invitation Card */}
      <section className="bg-slate-950/40 border border-slate-900 rounded-2xl p-4 flex flex-col gap-3 shadow-inner">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Share &amp; Earn Premium Cards
          </span>
          <span className="text-xs text-slate-300">
            Earn bonus credits and legendary players for each referred manager!
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 bg-slate-900/60 border border-slate-800 p-2.5 rounded-xl">
          <code className="text-xs font-mono font-bold text-emerald-400 select-all px-1">
            {profile?.referralCode}
          </code>
          <button
            onClick={handleCopyCode}
            className="flex items-center justify-center p-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 hover:text-emerald-300 border border-emerald-500/20 active:scale-95 transition-all duration-150"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>
      </section>

      {/* Matchmaking Overlay Modal */}
      {matchmakingState !== 'idle' && (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-sm z-50 flex items-center justify-center p-4 select-none animate-in fade-in duration-200">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-sm p-6 shadow-2xl relative flex flex-col gap-6 overflow-hidden">
            {/* Ambient background glows */}
            <div className="absolute -top-12 -right-12 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />
            <div className="absolute -bottom-12 -left-12 w-28 h-28 bg-amber-500/10 rounded-full blur-2xl pointer-events-none" />

            {/* Close / Cancel Button */}
            {matchmakingState !== 'resolving' && matchmakingState !== 'completed' && (
              <button
                onClick={resetBattleState}
                className="absolute top-4 right-4 w-7 h-7 bg-slate-950/60 hover:bg-slate-950 border border-slate-800/80 hover:border-slate-700 text-slate-400 hover:text-slate-200 rounded-full flex items-center justify-center cursor-pointer transition-all active:scale-90"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* ── SEARCHING STATE ── */}
            {matchmakingState === 'searching' && (
              <div className="flex flex-col items-center gap-5 text-center py-6">
                <div className="relative w-20 h-20 flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full border-2 border-emerald-500/30 animate-ping opacity-60" />
                  <div className="absolute w-14 h-14 rounded-full border border-emerald-500/50 animate-pulse opacity-80" />
                  <div className="w-10 h-10 rounded-full bg-slate-950 border border-emerald-500 flex items-center justify-center text-emerald-400">
                    <Loader2 className="w-5 h-5 animate-spin" />
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Matchmaking Active</span>
                  <h3 className="text-base font-black text-white uppercase tracking-tight">Scanning Pitch Registry</h3>
                  <p className="text-[10px] text-slate-400 max-w-[220px] leading-relaxed">
                    Searching for opponents with matching squad power. Expanding search radius...
                  </p>
                </div>
                <button
                  onClick={resetBattleState}
                  className="px-4 py-2 border border-slate-800 hover:border-red-500/30 hover:bg-red-500/5 text-slate-400 hover:text-red-400 text-[10px] font-black uppercase tracking-wider rounded-xl transition-all cursor-pointer active:scale-95"
                >
                  Cancel Search
                </button>
              </div>
            )}

            {/* ── MATCHED STATE ── */}
            {matchmakingState === 'matched' && activeBattle && (
              <div className="flex flex-col gap-5 py-2">
                <div className="flex flex-col gap-0.5 text-center">
                  <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Match Found</span>
                  <h3 className="text-base font-black text-white uppercase tracking-tight">Opponent Locked</h3>
                </div>

                <div className="flex items-center justify-between gap-2 bg-slate-950/40 border border-slate-950/80 p-4 rounded-2xl relative overflow-hidden">
                  <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-slate-900" />
                  
                  <div className="flex-1 flex flex-col items-center gap-1.5 text-center z-10">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 font-bold text-xs uppercase">
                      {profile?.username.slice(0, 2)}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-black text-white truncate max-w-[100px]">{profile?.username}</span>
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">ATTACKER</span>
                    </div>
                    <span className="text-[10px] font-black text-emerald-400 bg-emerald-950/40 border border-emerald-900/60 px-2 py-0.5 rounded font-mono uppercase tracking-wider">READY</span>
                  </div>

                  <div className="w-8 h-8 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] font-black text-slate-500 z-20 shrink-0 font-mono shadow-md">
                    VS
                  </div>

                  <div className="flex-1 flex flex-col items-center gap-1.5 text-center z-10">
                    <div className="w-9 h-9 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 font-bold text-xs uppercase">
                      {activeBattle.defender_snapshot.username.slice(0, 2)}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-black text-white truncate max-w-[100px]">{activeBattle.defender_snapshot.username}</span>
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">DEFENDER</span>
                    </div>
                    <span className="text-[10px] font-black text-amber-500 bg-amber-950/40 border border-amber-900/60 px-2 py-0.5 rounded font-mono uppercase tracking-wider animate-pulse">LOCKED</span>
                  </div>
                </div>

                <p className="text-[9.5px] text-slate-450 leading-relaxed text-center px-2">
                  Each position in your lineup will clash against their opposite defender. Attacker uses attacking power, defender uses defending power.
                </p>

                <div className="flex flex-col gap-2 pt-1">
                  <button
                    onClick={resolveBattle}
                    className="w-full h-11 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all cursor-pointer active:scale-95 flex items-center justify-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Simulate Match</span>
                  </button>
                  <button
                    onClick={resetBattleState}
                    className="w-full h-10 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-300 font-black text-[10px] uppercase tracking-wider rounded-xl transition-all cursor-pointer active:scale-95"
                  >
                    Retreat
                  </button>
                </div>
              </div>
            )}

            {/* ── RESOLVING STATE (Stage 11C Cinematic Tactical Arena) ── */}
            {matchmakingState === 'resolving' && activeBattle && (
              <div className="flex flex-col gap-4 w-full overflow-hidden">
                {/* 1. Esports Scoreboard HUD */}
                <div className="flex flex-col items-center text-center gap-1.5 bg-slate-950/20 border border-slate-900/60 p-3 rounded-2xl">
                  <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest animate-pulse">
                    ESPORTS SIMULATION IN PROGRESS
                  </span>
                  
                  <div className="flex items-center justify-between gap-6 w-full px-2 mt-1">
                    <div className="flex flex-col items-start gap-0.5">
                      <span className="text-[8px] text-slate-500 font-extrabold uppercase">MANAGER</span>
                      <span className="text-xs font-black text-white truncate max-w-[100px]">{profile?.username}</span>
                    </div>

                    {/* Running Score HUD */}
                    <div className="flex items-center gap-3 bg-slate-900 border border-slate-800 rounded-xl px-4 py-1.5 shadow-inner">
                      <div className="flex flex-col items-center">
                        <span className="text-[7px] text-emerald-400 font-black font-mono">{liveAttackerWins} W</span>
                      </div>
                      <span className="text-slate-800 text-xs font-black">:</span>
                      <div className="flex flex-col items-center">
                        <span className="text-[7px] text-amber-400 font-black font-mono">{liveDefenderWins} W</span>
                      </div>
                      {liveDraws > 0 && (
                        <>
                          <span className="text-slate-800 text-xs font-black">/</span>
                          <div className="flex flex-col items-center">
                            <span className="text-[7px] text-slate-400 font-black font-mono">{liveDraws} D</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-[8px] text-slate-500 font-extrabold uppercase">OPPONENT</span>
                      <span className="text-xs font-black text-slate-300 truncate max-w-[100px]">{activeBattle.defender_snapshot.username}</span>
                    </div>
                  </div>

                  <div className="w-full bg-slate-900 h-1.5 rounded-full mt-2 overflow-hidden border border-slate-950">
                    <div 
                      className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                      style={{ width: `${((currentSlotIndex + 1) / 11) * 100}%` }}
                    />
                  </div>
                  <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest mt-1">
                    Clashing Position {currentSlotIndex + 1} of 11
                  </span>
                </div>

                {/* 2. Active Slot Duel Arena */}
                {(() => {
                  const currentSlot = BATTLE_SEQUENCE[currentSlotIndex];
                  const attCard = activeBattle.attacker_snapshot.lineup[currentSlot];
                  const defCard = activeBattle.defender_snapshot.lineup[currentSlot];

                  const attPower = attCard ? resolveAttackingPower(attCard) : 0;
                  const defPower = defCard ? resolveDefendingPower(defCard) : 0;

                  // Fetch Position-Based Mood (Requirement 10)
                  const mood = POSITION_MOODS[currentSlot] || {
                    border: 'border-slate-800',
                    bg: 'bg-slate-900/40',
                    glow: 'shadow-slate-950/20',
                    text: 'text-slate-400',
                    label: 'POSITIONAL CLASH'
                  };

                  const attWinsSlot = attPower > defPower;
                  const defWinsSlot = defPower > attPower;

                  return (
                    <div className={`flex flex-col gap-4 border p-4 rounded-2xl relative overflow-hidden transition-all duration-500 ${mood.bg} ${mood.border} ${mood.glow} shadow-lg`}>
                      
                      {/* Clash Flash Effect (Requirement 6) */}
                      {currentClashPhase === 'clash' && (
                        <div className="absolute inset-0 bg-white z-30 pointer-events-none clash-flash-effect" />
                      )}

                      {/* Position Title (Requirement 2) */}
                      <div className="text-center">
                        <span className={`text-[10px] font-black font-mono border px-3 py-1 rounded-full uppercase tracking-widest shadow bg-slate-950/80 ${mood.border} ${mood.text}`}>
                          {mood.label}
                        </span>
                      </div>

                      {/* Opposing Cards Duel visual */}
                      <div className="flex items-center justify-between gap-3 relative min-h-[130px] pt-1">
                        <div className="absolute top-0 bottom-0 left-1/2 w-[1px] bg-slate-900/60" />

                        {/* Attacker card slot representation (Requirement 3 Entrance & 7 Highlights) */}
                        <div className="flex-1 flex flex-col items-center gap-1.5 text-center">
                          <div 
                            key={`${currentSlot}-attacker`} 
                            className={`w-16 h-20 bg-slate-900 border border-slate-800 rounded-xl flex flex-col justify-between p-2 shadow-lg relative overflow-hidden transition-all duration-300 ${
                              currentClashPhase === 'intro' ? 'attacker-slide-in' : ''
                            } ${
                              currentClashPhase === 'clash' ? 'clash-impact-pulse' : ''
                            } ${
                              currentClashPhase === 'resolved' && attWinsSlot ? 'card-winner-glow' :
                              currentClashPhase === 'resolved' && defWinsSlot ? 'card-loser-dim' : ''
                            }`}
                          >
                            {attCard?.image_path ? (
                              <img src={attCard.image_path} alt={attCard.name} className="absolute inset-0 w-full h-full object-cover opacity-40 rounded-xl" />
                            ) : (
                              <div className="absolute inset-0 bg-slate-950/85 rounded-xl" />
                            )}
                            <div className="z-10 flex flex-col items-start">
                              <span className="text-[7.5px] font-black text-emerald-400 bg-emerald-950/85 px-1 rounded uppercase tracking-wider">
                                ATT
                              </span>
                            </div>
                            <div className="z-10 flex flex-col items-center w-full mt-auto">
                              <span className="text-[8px] font-black text-white truncate max-w-[55px] bg-slate-950/80 px-1 py-0.5 rounded shadow">
                                {attCard?.name || 'Empty'}
                              </span>
                            </div>
                          </div>

                          {/* Attacking Value Reveal Pacing (Requirement 5) */}
                          <div className="h-8 flex flex-col items-center justify-center mt-1">
                            {currentClashPhase !== 'intro' ? (
                              <span className="text-lg font-black text-emerald-400 font-mono scale-110 animate-scale-up">
                                {attPower}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-slate-600 animate-pulse font-mono">
                                ??
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Versus Divider */}
                        <div className="w-8 h-8 rounded-full bg-slate-950 border border-slate-800/80 flex items-center justify-center text-[10px] font-black text-slate-500 z-10 shrink-0 font-mono shadow-md">
                          VS
                        </div>

                        {/* Defender card slot representation (Requirement 3 Entrance & 7 Highlights) */}
                        <div className="flex-1 flex flex-col items-center gap-1.5 text-center">
                          <div 
                            key={`${currentSlot}-defender`} 
                            className={`w-16 h-20 bg-slate-900 border border-slate-800 rounded-xl flex flex-col justify-between p-2 shadow-lg relative overflow-hidden transition-all duration-300 ${
                              currentClashPhase === 'intro' ? 'defender-slide-in' : ''
                            } ${
                              currentClashPhase === 'clash' ? 'clash-impact-pulse' : ''
                            } ${
                              currentClashPhase === 'resolved' && defWinsSlot ? 'card-winner-glow' :
                              currentClashPhase === 'resolved' && attWinsSlot ? 'card-loser-dim' : ''
                            }`}
                          >
                            {defCard?.image_path ? (
                              <img src={defCard.image_path} alt={defCard.name} className="absolute inset-0 w-full h-full object-cover opacity-40 rounded-xl" />
                            ) : (
                              <div className="absolute inset-0 bg-slate-950/85 rounded-xl" />
                            )}
                            <div className="z-10 flex flex-col items-start">
                              <span className="text-[7.5px] font-black text-blue-400 bg-blue-950/85 px-1 rounded uppercase tracking-wider">
                                DEF
                              </span>
                            </div>
                            <div className="z-10 flex flex-col items-center w-full mt-auto">
                              <span className="text-[8px] font-black text-white truncate max-w-[55px] bg-slate-950/80 px-1 py-0.5 rounded shadow">
                                {defCard?.name || 'Empty'}
                              </span>
                            </div>
                          </div>

                          {/* Defending Value Reveal Pacing (Requirement 5) */}
                          <div className="h-8 flex flex-col items-center justify-center mt-1">
                            {currentClashPhase !== 'intro' && currentClashPhase !== 'reveal_attack' ? (
                              <span className="text-lg font-black text-blue-400 font-mono scale-110 animate-scale-up">
                                {defPower}
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-slate-600 animate-pulse font-mono">
                                ??
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Status / State Display announcement (Requirement 6 & 8) */}
                      <div className="h-6 flex items-center justify-center border-t border-slate-900/60 pt-3">
                        {currentClashPhase === 'resolved' || currentClashPhase === 'transition' ? (
                          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">
                            DUEL RESOLVED
                          </span>
                        ) : currentClashPhase === 'clash' ? (
                          <span className="text-[9px] font-bold text-amber-400 uppercase tracking-widest animate-pulse">
                            CLASH IMPACT...
                          </span>
                        ) : currentClashPhase === 'reveal_defense' ? (
                          <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest animate-pulse">
                            REVEALING DEFENSE...
                          </span>
                        ) : currentClashPhase === 'reveal_attack' ? (
                          <span className="text-[9px] font-bold text-emerald-400 uppercase tracking-widest animate-pulse">
                            REVEALING ATTACK...
                          </span>
                        ) : (
                          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest animate-pulse">
                            ESTABLISHING LINEUPS...
                          </span>
                        )}
                      </div>

                      {/* Active Clash Result Layer Overlay (Requirement 1 & 4) */}
                      {(currentClashPhase === 'resolved' || currentClashPhase === 'transition') && (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs animate-in fade-in duration-200">
                          <div className={`flex flex-col items-center gap-1.5 text-center px-5 py-3 rounded-2xl border shadow-xl bg-slate-900/95 max-w-[200px] ${
                            currentClashPhase === 'transition' ? 'active-result-fade-out' : 'active-result-fade-in-pulse'
                          } ${
                            attWinsSlot ? 'border-emerald-500/30 text-emerald-400 shadow-emerald-950/20' : 
                            defWinsSlot ? 'border-red-500/30 text-red-400 shadow-red-950/20' : 
                            'border-slate-700 text-slate-300 shadow-slate-950/20'
                          }`}>
                            <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest">
                              {mood.label}
                            </span>
                            <span className="text-[10px] font-extrabold uppercase tracking-wider leading-tight">
                              {attWinsSlot ? 'ATTACK BREAKTHROUGH' : defWinsSlot ? 'DEFENDED' : 'STALEMATE'}
                            </span>
                            <div className="flex items-center gap-2 mt-1 px-2.5 py-0.5 rounded-lg bg-slate-950 border border-slate-900">
                              <span className="text-[8px] font-bold text-emerald-400 font-mono">{attPower}</span>
                              <span className="text-[7px] font-bold text-slate-500 uppercase tracking-wider font-mono">VS</span>
                              <span className="text-[8px] font-bold text-blue-400 font-mono">{defPower}</span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* 3. Already Resolved Slots List (Progressive History - Requirement 9 Feed) */}
                {revealedSlots.length > 0 && (
                  <div className="flex flex-col gap-2 bg-slate-950/30 border border-slate-900/60 p-3 rounded-2xl flex-1 min-h-0">
                    <span className="text-[8.5px] font-black text-slate-500 uppercase tracking-wider px-1">Clash History</span>
                    <div className="flex flex-col gap-1.5 max-h-[140px] overflow-y-auto pr-1">
                      {[...revealedSlots].reverse().map((slotRes) => {
                        const slotLabel = (SLOT_LABELS as any)[slotRes.slot] || slotRes.slot.toUpperCase();
                        return (
                          <div key={slotRes.slot} className="flex justify-between items-center gap-3 bg-slate-900/50 border border-slate-900 px-2.5 py-1.5 rounded-lg text-[9px]">
                            <span className="font-black uppercase text-emerald-400 font-mono w-8 text-center bg-slate-950 border border-slate-800 rounded py-0.5">
                              {slotLabel}
                            </span>
                            <div className="flex-1 flex items-center justify-between gap-1 text-[8.5px] font-semibold text-slate-300">
                              <span className="truncate max-w-[70px]">{slotRes.attacker_card?.name || 'Empty'}</span>
                              <span className={`font-black font-mono ${
                                slotRes.outcome === 'attacker_win' ? 'text-emerald-400' : 
                                slotRes.outcome === 'defender_win' ? 'text-red-400' : 'text-slate-400'
                              }`}>
                                {slotRes.outcome === 'attacker_win' ? 'ATTACK BREAKTHROUGH' :
                                 slotRes.outcome === 'defender_win' ? 'DEFENDED' :
                                 'STALEMATE'}
                              </span>
                              <span className="truncate max-w-[70px]">{slotRes.defender_card?.name || 'Empty'}</span>
                            </div>
                            <span className={`w-2 h-2 rounded-full ${
                              slotRes.outcome === 'attacker_win' ? 'bg-emerald-500 shadow-sm' :
                              slotRes.outcome === 'defender_win' ? 'bg-red-500 shadow-sm' :
                              'bg-slate-600'
                            }`} />
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ── COMPLETED STATE ── */}
            {matchmakingState === 'completed' && activeBattle && (
              <div className="flex flex-col gap-4 overflow-y-auto max-h-[75vh] pr-1">
                <div className="flex flex-col gap-1 items-center text-center">
                  {activeBattle.result === 'attacker_win' ? (
                    <>
                      <div className="w-12 h-12 rounded-full bg-emerald-950/80 border border-emerald-500/30 flex items-center justify-center text-emerald-400 mb-1">
                        <Trophy className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">MATCH RESOLVED</span>
                      <h3 className="text-lg font-black text-white uppercase tracking-tight">TACTICAL VICTORY</h3>
                    </>
                  ) : activeBattle.result === 'defender_win' ? (
                    <>
                      <div className="w-12 h-12 rounded-full bg-red-950/80 border border-red-500/30 flex items-center justify-center text-red-400 mb-1">
                        <Skull className="w-5 h-5" />
                      </div>
                      <span className="text-[9px] font-black text-red-400 uppercase tracking-widest">MATCH RESOLVED</span>
                      <h3 className="text-lg font-black text-white uppercase tracking-tight">TACTICAL DEFEAT</h3>
                    </>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-450 mb-1">
                        <Play className="w-5 h-5 rotate-90" />
                      </div>
                      <span className="text-[9px] font-black text-slate-450 uppercase tracking-widest">MATCH RESOLVED</span>
                      <h3 className="text-lg font-black text-white uppercase tracking-tight">MATCH DRAWN</h3>
                    </>
                  )}
                </div>

                <div className="bg-slate-950/50 border border-slate-950 rounded-2xl p-4 flex items-center justify-between gap-3 text-center">
                  <div className="flex-1 flex flex-col gap-0.5">
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">YOUR WINS</span>
                    <span className="text-xl font-black text-white font-mono">{activeBattle.attacker_score}</span>
                  </div>
                  <div className="h-6 w-[1px] bg-slate-900" />
                  <div className="flex-1 flex flex-col gap-0.5">
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">DEF WINS</span>
                    <span className="text-xl font-black text-white font-mono">{activeBattle.defender_score}</span>
                  </div>
                </div>

                <div className="flex flex-col gap-2 bg-slate-950/30 border border-slate-900/60 p-3 rounded-2xl">
                  <span className="text-[8.5px] font-black text-slate-500 uppercase tracking-wider px-1">Positional Clash Summary</span>
                  <div className="flex flex-col gap-1.5 max-h-[180px] overflow-y-auto pr-1">
                    {activeBattle.slots.map((slotRes) => {
                      const slotLabel = (SLOT_LABELS as any)[slotRes.slot] || slotRes.slot.toUpperCase();
                      return (
                        <div key={slotRes.slot} className="flex justify-between items-center gap-3 bg-slate-900/50 border border-slate-900 px-2.5 py-1.5 rounded-lg text-[9px]">
                          <span className="font-black uppercase text-emerald-400 font-mono w-8 text-center bg-slate-950 border border-slate-800 rounded py-0.5">
                            {slotLabel}
                          </span>
                          <div className="flex-1 flex items-center justify-between gap-1 text-[8.5px] font-semibold text-slate-300">
                            <span className="truncate max-w-[70px]">{slotRes.attacker_card?.name || 'Empty'}</span>
                            <span className={`font-black font-mono ${
                              slotRes.outcome === 'attacker_win' ? 'text-emerald-400' : 
                              slotRes.outcome === 'defender_win' ? 'text-red-400' : 'text-slate-400'
                            }`}>
                              {slotRes.outcome === 'attacker_win' ? 'ATTACK BREAKTHROUGH' :
                               slotRes.outcome === 'defender_win' ? 'DEFENDED' :
                               'STALEMATE'}
                            </span>
                            <span className="truncate max-w-[70px]">{slotRes.defender_card?.name || 'Empty'}</span>
                          </div>
                          <span className={`w-2 h-2 rounded-full ${
                            slotRes.outcome === 'attacker_win' ? 'bg-emerald-500 shadow-sm' :
                            slotRes.outcome === 'defender_win' ? 'bg-red-500 shadow-sm' :
                            'bg-slate-600'
                          }`} />
                        </div>
                      );
                    })}
                  </div>
                </div>

                <p className="text-[8.5px] text-slate-500 leading-relaxed text-center italic">
                  🛡️ Both managers have been granted a 1-hour shield to prevent instant back-to-back attacks.
                </p>

                <button
                  onClick={dismissBattle}
                  className="w-full h-11 bg-slate-800 hover:bg-slate-700 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all cursor-pointer active:scale-95"
                >
                  Dismiss
                </button>
              </div>
            )}

          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default Dashboard;
