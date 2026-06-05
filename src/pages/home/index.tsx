import React from 'react';
import { PageContainer } from '../../components/layout/AppLayout';
import { useUserStore } from '../../stores/useUserStore';
import { useUiStore } from '../../stores/useUiStore';
import { StarterMissionsPanel } from '../../components/progression/StarterMissionsPanel';
import { useSquad } from '../../hooks/useSquad';
import { useUserCards } from '../../hooks/useUserCards';
import { Play, TrendingUp, Copy, Check, Gift, ArrowRight, Clock } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProgressionStore } from '../../stores/useProgressionStore';
import type { Squad, UserCard } from '../../types';
import { useBattleStore } from '../../stores/useBattleStore';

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

const Dashboard: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const showToast = useUiStore((state) => state.showToast);
  const [copied, setCopied] = React.useState(false);
  const navigate = useNavigate();
  
  const { streakCount, checkDailyStatus } = useProgressionStore();
  const status = checkDailyStatus();

  const handleNavigateToDailyRewards = () => {
    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Reward route navigation triggered');
    }
    navigate('/daily-rewards');
  };

  // Zustand Battle store integrations
  const matchmakingState = useBattleStore((state) => state.matchmakingState);
  const shield = useBattleStore((state) => state.shield);
  const startMatchmaking = useBattleStore((state) => state.startMatchmaking);
  const fetchUserShield = useBattleStore((state) => state.fetchUserShield);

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

  // NOTE: Scroll lock is now owned by BattleSimulationOverlay itself (moved to AppLayout level).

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

      {/* Daily check-in entry banner */}
      <section 
        onClick={handleNavigateToDailyRewards}
        className={`border rounded-2xl p-5 shadow-lg flex items-center justify-between gap-4 cursor-pointer hover:border-slate-800/80 active:scale-[0.98] transition-all relative overflow-hidden group select-none min-h-[88px] ${
          status.canClaim 
            ? 'bg-emerald-950/20 border-emerald-500/50 hover:border-emerald-450' 
            : 'bg-slate-950/40 border-slate-900'
        }`}
      >
        {/* Visual Ambient Glow */}
        {status.canClaim && (
          <div className="absolute -top-6 -left-6 w-16 h-16 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none group-hover:scale-125 transition-transform duration-300" />
        )}
        
        <div className="flex items-center gap-3.5 z-10 flex-1 min-w-0">
          <div className={`p-2.5 rounded-xl border flex-shrink-0 ${
            status.canClaim 
              ? 'bg-emerald-600/20 border-emerald-500/30 text-emerald-400 animate-pulse' 
              : 'bg-slate-900 border-slate-800 text-slate-500'
          }`}>
            <Gift className="w-5.5 h-5.5" />
          </div>

          <div className="flex flex-col gap-0.5 text-left flex-1 min-w-0">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider leading-none">
              Daily Check-in
            </span>
            <span className="text-sm font-bold text-white leading-tight truncate">
              {status.canClaim ? 'Claim your reward today!' : 'Streak Maintained'}
            </span>
            <span className="text-[10px] font-mono text-emerald-400 leading-none">
              Streak: {streakCount} Days
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 z-10 flex-shrink-0">
          {status.canClaim ? (
            <span className="text-[10px] font-black bg-emerald-600/30 text-emerald-300 border border-emerald-500/35 px-2.5 py-1 rounded-full uppercase tracking-wider animate-bounce leading-none">
              Claim
            </span>
          ) : (
            <span className="text-[9.5px] font-bold text-slate-500 flex items-center gap-1.5 bg-slate-900/50 border border-slate-800/60 px-2.5 py-1 rounded-full leading-none">
              <Clock className="w-3 h-3 text-slate-650" />
              Locked
            </span>
          )}
          <ArrowRight className="w-4.5 h-4.5 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
        </div>
      </section>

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
      
    </PageContainer>
  );
};

export default Dashboard;
