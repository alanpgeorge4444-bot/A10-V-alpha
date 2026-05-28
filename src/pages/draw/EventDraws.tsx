import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PageContainer } from '../../components/layout/AppLayout';
import { Calendar, Lock, Sparkles, Clock, Star, Shield, Zap, Coins } from 'lucide-react';
import type { EventBanner } from '@/types';
import { useUserStore } from '../../stores/useUserStore';
import { StarterSquadBanner } from '@/components/progression/StarterSquadBanner';
import { useStarterSquadStore } from '@/stores/useStarterSquadStore';
import { useUiStore } from '@/stores/useUiStore';

// ─── Teaser Event Banner definitions ─────────────────────────────────────────
//
// Architecture note: When real events go live, replace these with API/service
// responses from an eventsService.fetchActiveBanners() call. The EventBanner
// type in types/index.ts supports: boostedProbability, guaranteeAfterPulls,
// limitedPerUser, countdown startsAt/endsAt, and pool metadata.
//
// Future compatibility:
//   - seasonal events (festival draws, tournament spotlights)
//   - battle_rewards (ranked season culmination draws)
//   - referral_rewards (milestone legend unlocks)
//   - daily_rewards (free daily ticket draws)

const TEASER_EVENTS: (EventBanner & { comingSoonLabel: string; accentColor: string; glowColor: string })[] = [
  {
    id: 'event-legend-spotlight-001',
    slug: 'legend-spotlight-s1',
    title: 'Legend Spotlight',
    subtitle: 'Season 1 • Limited Banner',
    description: 'Exclusive legendary Kerala cinema icons arrive in a limited-time event pool. Higher pull rates for Legend rarity during the event window.',
    status: 'teaser',
    pool: 'legend_spotlight',
    costCredits: 300,
    featuredRarity: 'legend',
    boostedProbability: 0.08,
    isLegendGuarantee: true,
    guaranteeAfterPulls: 50,
    limitedPerUser: 10,
    comingSoonLabel: 'Season 1',
    accentColor: 'text-amber-400',
    glowColor: 'border-amber-500/30 shadow-amber-500/10',
  },
  {
    id: 'event-boosted-gold-001',
    slug: 'gold-rush-s1',
    title: 'Gold Rush',
    subtitle: 'Boosted Gold Pool',
    description: 'Triple the Gold rarity pull rate. A limited recruitment window to strengthen your squad with elite collectibles.',
    status: 'upcoming',
    pool: 'boosted_gold',
    costCredits: 200,
    featuredRarity: 'gold',
    boostedProbability: 0.15,
    comingSoonLabel: 'Coming Soon',
    accentColor: 'text-yellow-400',
    glowColor: 'border-yellow-500/25 shadow-yellow-500/10',
  },
  {
    id: 'event-seasonal-001',
    slug: 'seasonal-harvest',
    title: 'Harvest Showcase',
    subtitle: 'Seasonal Event',
    description: 'A seasonal celebration featuring exclusive collectibles tied to Kerala cultural moments. Available during festival windows only.',
    status: 'teaser',
    pool: 'seasonal',
    costCredits: 250,
    featuredRarity: 'black',
    comingSoonLabel: 'Festival Edition',
    accentColor: 'text-emerald-400',
    glowColor: 'border-emerald-500/25 shadow-emerald-500/10',
  },
];

// ─── Single event teaser card ─────────────────────────────────────────────────
const EventTeaserCard: React.FC<{ event: typeof TEASER_EVENTS[0] }> = ({ event }) => {
  const statusLabel = event.status === 'upcoming' ? 'Upcoming' : 'Teaser';
  const rarityInitial = event.featuredRarity ? event.featuredRarity[0].toUpperCase() : '?';

  return (
    <div className={`relative bg-slate-950/60 border rounded-3xl p-5 flex flex-col gap-4 overflow-hidden shadow-lg ${event.glowColor}`}>
      {/* Decorative blurred background orb */}
      <div className={`absolute -top-8 -right-8 w-32 h-32 rounded-full blur-3xl opacity-20 pointer-events-none ${
        event.featuredRarity === 'legend' ? 'bg-amber-500' :
        event.featuredRarity === 'gold'   ? 'bg-yellow-500' :
        event.featuredRarity === 'black'  ? 'bg-purple-600' :
                                            'bg-emerald-500'
      }`} />

      {/* Header row */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-0.5">
          <span className={`text-[9px] font-black uppercase tracking-widest ${event.accentColor}`}>
            {event.comingSoonLabel}
          </span>
          <h3 className="text-base font-black text-white uppercase tracking-tight">
            {event.title}
          </h3>
          <span className="text-[10px] text-slate-500 font-bold">{event.subtitle}</span>
        </div>

        {/* Status badge */}
        <div className="flex items-center gap-1 bg-slate-900/80 border border-slate-800 px-2 py-1 rounded-xl">
          <Clock className="w-2.5 h-2.5 text-amber-500" />
          <span className="text-[7.5px] font-black text-amber-500 uppercase tracking-widest">
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Blurred preview silhouette */}
      <div className="h-28 bg-slate-900/40 border border-slate-900/60 rounded-2xl flex items-center justify-center relative overflow-hidden">
        {/* Blurred rarity glow center */}
        <div className={`absolute w-20 h-20 rounded-full blur-3xl opacity-30 ${
          event.featuredRarity === 'legend' ? 'bg-amber-400' :
          event.featuredRarity === 'gold'   ? 'bg-yellow-400' :
          event.featuredRarity === 'black'  ? 'bg-purple-500' :
                                              'bg-emerald-400'
        }`} />

        {/* Silhouette cards (blurred / unknown) */}
        <div className="flex items-center gap-3 z-10">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`rounded-xl border bg-slate-900/80 flex items-center justify-center font-black backdrop-blur-sm ${
                i === 1
                  ? 'w-16 h-22 border-slate-700 text-[10px] text-slate-600 scale-110 shadow-lg'
                  : 'w-12 h-18 border-slate-800/60 text-[8px] text-slate-700 opacity-50'
              }`}
            >
              <span className={`font-black text-xs ${event.accentColor} opacity-40`}>{rarityInitial}</span>
            </div>
          ))}
        </div>

        {/* "Locked" watermark overlay */}
        <div className="absolute inset-0 flex items-center justify-center bg-slate-950/50 backdrop-blur-[1px]">
          <div className="flex flex-col items-center gap-1.5">
            <Lock className="w-5 h-5 text-slate-600" />
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">
              Event Not Active
            </span>
          </div>
        </div>
      </div>

      {/* Description */}
      <p className="text-[10px] text-slate-450 leading-relaxed">
        {event.description}
      </p>

      {/* Pull metadata row */}
      {(event.isLegendGuarantee || event.limitedPerUser) && (
        <div className="flex gap-2 flex-wrap">
          {event.isLegendGuarantee && event.guaranteeAfterPulls && (
            <div className="flex items-center gap-1 bg-slate-900/60 border border-slate-800/60 rounded-lg px-2 py-1">
              <Shield className="w-2.5 h-2.5 text-emerald-500" />
              <span className="text-[7.5px] font-black text-emerald-400 uppercase tracking-wider">
                Pity at {event.guaranteeAfterPulls} pulls
              </span>
            </div>
          )}
          {event.limitedPerUser && (
            <div className="flex items-center gap-1 bg-slate-900/60 border border-slate-800/60 rounded-lg px-2 py-1">
              <Star className="w-2.5 h-2.5 text-amber-500" />
              <span className="text-[7.5px] font-black text-amber-400 uppercase tracking-wider">
                Max {event.limitedPerUser}x per account
              </span>
            </div>
          )}
        </div>
      )}

      {/* Locked CTA */}
      <button
        disabled
        className="w-full h-12 bg-slate-900/60 border border-slate-800/60 text-slate-600 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-not-allowed"
      >
        <Lock className="w-3.5 h-3.5" />
        <span>Awaiting Event Window</span>
      </button>
    </div>
  );
};

// ─── Main Event Draws Page ────────────────────────────────────────────────────
const EventDraws: React.FC = () => {
  const navigate = useNavigate();
  const profile = useUserStore((s) => s.profile);
  const { completed: starterCompleted, drawsRemaining, resetForTesting } = useStarterSquadStore();
  const showToast = useUiStore((s) => s.showToast);

  const isDev = import.meta.env.DEV;
  // Show dev utility only in mock/dev session
  const isDevSession = localStorage.getItem('a10-mock-session') === 'true';

  const handleDevReset = () => {
    if (!isDev) return;
    const result = resetForTesting();
    if (result === 'blocked') {
      showToast(
        `Complete current Starter Recruitment first. (${drawsRemaining} draws remaining)`,
        'error'
      );
    } else {
      showToast('Starter Recruitment reset for testing. Head to Starter Pack section.', 'success');
    }
  };

  return (
    <PageContainer className="bg-radial-pitch flex flex-col gap-5 overflow-y-auto pb-6">
      {/* Hub Header */}
      <div className="flex justify-between items-end select-none">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
            Draft Registry
          </span>
          <h1 className="text-2xl font-black text-white uppercase tracking-tight">
            Recruitment Hub
          </h1>
        </div>

        {/* Credits Balance */}
        <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-900/60 px-3 py-1.5 rounded-xl shadow-inner">
          <Coins className="w-4 h-4 text-amber-500" />
          <span className="text-xs font-black text-white font-mono">
            {profile?.drawCredits ?? 0} <span className="text-[9px] text-slate-500 font-bold">CRS</span>
          </span>
        </div>
      </div>

      {/* Hub Tab Navigation */}
      <div className="flex bg-slate-950/60 border border-slate-900/60 p-1 rounded-2xl gap-1 select-none">
        {/* Recruit Tab */}
        <button
          onClick={() => navigate('/draw')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-slate-400 font-black text-[10px] uppercase tracking-wider hover:bg-slate-900/60 hover:text-slate-200 transition-all active:scale-95 cursor-pointer"
        >
          <Zap className="w-3 h-3" />
          Recruit
        </button>

        {/* Events Tab — active */}
        <button
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-amber-600 text-white font-black text-[10px] uppercase tracking-wider shadow-md transition-all"
        >
          <Calendar className="w-3 h-3" />
          Events
        </button>
      </div>

      {/* SECTION 1: Starter Squad Recruitment (one-time onboarding, self-cleans after 15 draws) */}
      {!starterCompleted && drawsRemaining > 0 && (
        <div className="flex flex-col gap-3 select-none">
          <div className="flex items-center gap-2 px-1">
            <span className="text-[9px] font-black text-emerald-405 uppercase tracking-widest">00 / Starter Pack</span>
            <div className="h-[1px] bg-slate-900/40 flex-1" />
          </div>
          <StarterSquadBanner />
        </div>
      )}

      {/* SECTION 2: No active events placeholder */}
      <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-5 flex flex-col items-center gap-3 text-center select-none">
        <div className="w-12 h-12 rounded-full bg-slate-900/80 border border-slate-800 flex items-center justify-center">
          <Calendar className="w-5 h-5 text-slate-600" />
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-black text-white uppercase tracking-tight">
            No Active Events
          </span>
          <span className="text-[10px] text-slate-500 max-w-[220px] leading-relaxed">
            Legends arrive during special events. Check back soon for upcoming spotlights and seasonal draws.
          </span>
        </div>
        <div className="flex items-center gap-1.5 bg-amber-950/20 border border-amber-900/30 rounded-xl px-3 py-1.5">
          <Sparkles className="w-3 h-3 text-amber-500 animate-pulse" />
          <span className="text-[9px] font-black text-amber-400 uppercase tracking-widest">
            Event Season 1 — Coming Soon
          </span>
        </div>
      </div>

      {/* Upcoming event teaser cards */}
      <div className="flex flex-col gap-4 select-none">
        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">
          Upcoming Banners
        </span>
        {TEASER_EVENTS.map((event) => (
          <EventTeaserCard key={event.id} event={event} />
        ))}
      </div>

      {/* Architecture note footer */}
      <div className="flex items-start gap-2 bg-slate-950/30 border border-slate-900/40 p-3 rounded-xl select-none">
        <Sparkles className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
        <span className="text-[9px] text-slate-500 leading-relaxed">
          Event Draws feature Legend rarity, boosted probabilities, pity systems, and limited-per-account pulls. Events will be announced in-app.
        </span>
      </div>

      {/* ── DEV ONLY: Starter Squad Testing Utility ────────────────────────────
           Gated by mock session flag. Not visible to production users.
           Remove this section before production launch.
      ─────────────────────────────────────────────────────────────────────── */}
      {isDevSession && (
        <div className={`border border-dashed rounded-xl p-3 flex flex-col gap-2.5 select-none ${
          isDev ? 'border-slate-700/50' : 'border-slate-800/30 opacity-60 bg-slate-950/20'
        }`}>
          <div className="flex items-center gap-1.5">
            <span className={`text-[7.5px] font-black uppercase tracking-widest px-1.5 py-0.5 rounded font-mono ${
              isDev ? 'text-slate-600 bg-slate-900/60' : 'text-slate-750 bg-slate-950'
            }`}>
              DEV ONLY {!isDev && '(DISABLED)'}
            </span>
            <span className="text-[9px] font-bold text-slate-600 uppercase tracking-wider">
              Starter Squad Testing Utility
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-[9px] text-slate-600 leading-relaxed flex-1">
              {drawsRemaining > 0 && !starterCompleted
                ? `Pack active — ${drawsRemaining} draws remaining. Complete first to reset.`
                : 'No active pack. You can seed a fresh starter pack.'}
            </span>
            <button
              onClick={handleDevReset}
              disabled={!isDev}
              className={`shrink-0 px-3 py-1.5 rounded-lg font-mono font-bold text-[9px] uppercase tracking-wider transition-all ${
                isDev
                  ? 'bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-slate-600 text-slate-400 hover:text-slate-300 active:scale-95 cursor-pointer'
                  : 'bg-slate-950 border border-slate-905 text-slate-700 cursor-not-allowed'
              }`}
            >
              Add Starter Pack
            </button>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default EventDraws;
