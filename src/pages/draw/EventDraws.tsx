import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/AppLayout';
import { Calendar, Lock, Sparkles, Clock, Star, Shield, Zap, Coins, Gift, Eye, ArrowLeft } from 'lucide-react';
import type { EventBanner, Card } from '@/types';
import { useCards } from '@/hooks/useCards';
import { BallCard } from '@/components/ball/BallCard';
import { BallDetailModal } from '@/components/ball/BallDetailModal';
import { useUserStore } from '../../stores/useUserStore';
import { StarterSquadBanner } from '@/components/progression/StarterSquadBanner';
import { useStarterSquadStore } from '@/stores/useStarterSquadStore';
import { useUiStore } from '@/stores/useUiStore';
import { useProgressionStore } from '@/stores/useProgressionStore';
import { cardsService } from '@/services/cards/cardsService';
import { audioManager } from '@/utils/audioManager';
import { getResolvedCardAudio } from '@/services/cards/cardSchemaService';

// ─── Event Banner configurations ─────────────────────────────────────────────
const EVENTS_CONFIG: (EventBanner & { comingSoonLabel: string; accentColor: string; glowColor: string })[] = [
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
    glowColor: 'border-amber-500/25 shadow-amber-500/10',
  },
  {
    id: 'event-boosted-gold-001',
    slug: 'gold-rush-s1',
    title: 'Gold Rush',
    subtitle: 'Boosted Gold Pool',
    description: 'Recruit only Gold and higher cards (Gold, Black, Legend). A limited recruitment window to strengthen your squad with elite collectibles.',
    status: 'active', // ENABLED & ACTIVE
    pool: 'boosted_gold',
    costCredits: 300, // COST IS 300
    featuredRarity: 'gold',
    boostedProbability: 0.15,
    comingSoonLabel: 'Active Event',
    accentColor: 'text-yellow-400',
    glowColor: 'border-yellow-500/50 shadow-yellow-500/25 shadow-md',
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

// ─── Single event teaser card (Locked Banners) ────────────────────────────────
const EventTeaserCard: React.FC<{ event: typeof EVENTS_CONFIG[0] }> = ({ event }) => {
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
        <div className={`absolute w-20 h-20 rounded-full blur-3xl opacity-30 ${
          event.featuredRarity === 'legend' ? 'bg-amber-400' :
          event.featuredRarity === 'gold'   ? 'bg-yellow-400' :
          event.featuredRarity === 'black'  ? 'bg-purple-500' :
                                              'bg-emerald-400'
        }`} />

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
      <p className="text-[10px] text-slate-450 leading-relaxed text-left">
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

// ─── Single active event card (Fully Functional Draws) ──────────────────────
const ActiveEventCard: React.FC<{ 
  event: typeof EVENTS_CONFIG[0]; 
  onDraw: (slug: string, cost: number) => void;
  isDrawPlaying: boolean;
  onShowPool: () => void;
}> = ({ event, onDraw, isDrawPlaying, onShowPool }) => {
  const rarityInitial = event.featuredRarity ? event.featuredRarity[0].toUpperCase() : '?';

  return (
    <div className={`relative bg-slate-950/65 border rounded-3xl p-5 flex flex-col gap-4 overflow-hidden shadow-2xl transition-all ${event.glowColor}`}>
      {/* Decorative blurred background orb */}
      <div className={`absolute -top-8 -right-8 w-32 h-32 rounded-full blur-3xl opacity-25 pointer-events-none bg-yellow-500`} />

      {/* Header row */}
      <div className="flex justify-between items-start">
        <div className="flex flex-col gap-0.5">
          <span className={`text-[9px] font-black uppercase tracking-widest ${event.accentColor}`}>
            {event.comingSoonLabel}
          </span>
          <h3 className="text-base font-black text-white uppercase tracking-tight">
            {event.title}
          </h3>
          <span className="text-[10px] text-slate-400 font-bold">{event.subtitle}</span>
        </div>

        {/* Status badge */}
        <div className="flex items-center gap-1 bg-emerald-950/40 border border-emerald-900/60 px-2.5 py-1 rounded-xl animate-pulse">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
          <span className="text-[7.5px] font-black text-emerald-400 uppercase tracking-widest">
            LIVE EVENT
          </span>
        </div>
      </div>

      {/* Visual gacha preview container */}
      <div className="h-32 bg-slate-900/35 border border-slate-900/50 rounded-2xl flex items-center justify-center relative overflow-hidden">
        <div className="absolute w-24 h-24 bg-yellow-500/5 rounded-full blur-2xl animate-pulse" />
        
        <div className="flex items-center gap-3.5 z-10">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className={`rounded-xl border bg-slate-900 flex items-center justify-center font-black backdrop-blur-sm select-none transition-all ${
                i === 1
                  ? 'w-18 h-24 border-yellow-500 text-sm text-yellow-400 scale-110 shadow-lg shadow-yellow-950/20'
                  : 'w-14 h-20 border-slate-800 text-xs text-slate-700 opacity-60'
              }`}
            >
              <span className={`font-black text-sm ${i === 1 ? 'text-yellow-400 animate-pulse' : 'text-slate-605'}`}>
                {i === 1 ? 'GOLD+' : rarityInitial}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Description */}
      <p className="text-[10.5px] text-slate-400 leading-relaxed text-left">
        {event.description}
      </p>

      {/* Pull metadata / Cost display */}
      <div className="flex justify-between items-center bg-slate-900/50 border border-slate-850 p-3 rounded-2xl">
        <div className="flex flex-col gap-0.5 text-left">
          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">Pool Contents</span>
          <span className="text-[10px] font-bold text-slate-350">Gold, Black, &amp; Legend Cards</span>
        </div>
        <div className="flex flex-col items-end gap-0.5 bg-slate-950/80 border border-slate-900 px-3 py-1.5 rounded-xl">
          <span className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest">Cost</span>
          <span className="text-xs font-black text-amber-400 flex items-center gap-1 font-mono">
            <Coins className="w-3.5 h-3.5 text-amber-500" />
            {event.costCredits}
          </span>
        </div>
      </div>

      {/* Active Draw Button Group */}
      <div className="flex gap-3 w-full">
        <button
          onClick={() => onDraw(event.slug, event.costCredits)}
          disabled={isDrawPlaying}
          className={`flex-[2] h-12 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer shadow-lg outline-none focus-visible:ring-2 focus-visible:ring-yellow-500 min-h-[48px] ${
            isDrawPlaying
              ? 'bg-slate-950 border border-slate-900 text-slate-600 cursor-not-allowed shadow-inner'
              : 'bg-yellow-600 hover:bg-yellow-550 text-slate-950 active:scale-95 shadow-yellow-950/20'
          }`}
        >
          <Gift className="w-4 h-4 text-slate-950" />
          <span>{isDrawPlaying ? 'Recruiting...' : 'Open (1x)'}</span>
        </button>
        <button
          onClick={onShowPool}
          disabled={isDrawPlaying}
          className="flex-[1] h-12 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer shadow-lg bg-slate-900 hover:bg-slate-800 border border-slate-850 text-slate-300 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed min-h-[48px]"
        >
          <Eye className="w-4.5 h-4.5" />
          <span>Show</span>
        </button>
      </div>
    </div>
  );
};

// ─── Main Event Draws Page ────────────────────────────────────────────────────
export const EventDraws: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const profile = useUserStore((s) => s.profile);
  const { deductCredits } = useUserStore();
  const { completed: starterCompleted, drawsRemaining, resetForTesting } = useStarterSquadStore();
  const {
    isDrawAnimationPlaying,
    setDrawAnimationPlaying,
    showToast,
    showNotification,
    setNotificationsSuppressed,
    setDrawRevealData,
    setRevealOverlayOpen,
  } = useUiStore();

  const isDev = import.meta.env.DEV;
  const isDevSession = import.meta.env.DEV && localStorage.getItem('a10-mock-session') === 'true';

  // Local state for pool view inline transition
  const [viewingPoolType, setViewingPoolType] = React.useState<'gold_rush' | null>(null);
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);
  const { data: cards = [], isLoading: isLoadingCards } = useCards();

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

  const handleDrawEvent = async (bannerSlug: string, cost: number) => {
    if (isDrawAnimationPlaying || !profile) return;

    if (profile.drawCredits < cost) {
      showToast('Insufficient credits! Earn more through daily rewards or referrals.', 'error');
      return;
    }

    // Unlock audio context
    audioManager.unlock();

    setDrawAnimationPlaying(true);
    setNotificationsSuppressed(true);

    try {
      // Execute gacha draw call
      // Map bannerSlug to backend type 'gold_rush'
      const bannerType = bannerSlug === 'gold-rush-s1' ? 'gold_rush' : 'standard';
      const response = await cardsService.drawCard(profile.id, bannerType);

      if (response.error || !response.data) {
        showToast(response.error?.message || 'Event recruitment failed.', 'error');
        setDrawAnimationPlaying(false);
        setNotificationsSuppressed(false);
        return;
      }

      const result = response.data;
      const userCard = result.user_card || result;
      const card = userCard.card || userCard;

      if (result.profile) {
        // Update balance, level, and XP locally from server response
        const currentProfile = useUserStore.getState().profile;
        if (currentProfile) {
          useUserStore.getState().setProfile({
            ...currentProfile,
            drawCredits: result.profile.draw_credits,
            rewardTickets: result.profile.reward_tickets,
            xp: result.profile.xp,
            level: result.profile.level,
          });

          // Trigger level up animation if applicable
          if (result.xp_result && result.xp_result.leveled_up) {
            useUiStore.getState().setLevelUpAnimationData({
              oldLevel: currentProfile.level,
              newLevel: result.xp_result.level,
              rewards: result.xp_result.rewards || [],
              rewardCard: result.xp_result.reward_card ? (result.xp_result.reward_card.card || result.xp_result.reward_card) : null,
            });
          }
        }
      } else {
        deductCredits(cost);
        // Award XP for event recruitment in mock session
        useUserStore.getState().addXp(10);
      }

      showNotification('credits_earned', 'Credits Deducted', {
        subtitle: 'Gold Rush Event Recruitment',
        amount: cost,
      });

      const resolvedAudio = getResolvedCardAudio(card);
      if (resolvedAudio) {
        audioManager.preloadAndUnlock(resolvedAudio);
      }

      queryClient.invalidateQueries({ queryKey: ['inventory', profile.id] });

      // Increment starter missions
      useProgressionStore.getState().incrementMissionProgress('recruit_1', 1);
      useProgressionStore.getState().incrementMissionProgress('recruit_3', 1);

      // Trigger reveal
      triggerRevealSequence(card, bannerSlug === 'gold-rush-s1');
    } catch {
      showToast('An unexpected error occurred during draw.', 'error');
      setDrawAnimationPlaying(false);
      setNotificationsSuppressed(false);
    }
  };

  const triggerRevealSequence = (card: Card, isGoldRush: boolean) => {
    setDrawRevealData({ step: 'suspense', card, isGoldRush });
    setRevealOverlayOpen(true);

    const rarity = card.rarity.toLowerCase();
    let suspenseDuration = 1500;
    if (rarity === 'gold') suspenseDuration = 2000;
    else if (rarity === 'black') suspenseDuration = 2500;
    else if (rarity === 'legend') suspenseDuration = 3000;

    setTimeout(() => {
      setDrawRevealData({ step: 'revealed', card, isGoldRush });
      showNotification('ball_obtained', card.name, {
        subtitle: `${card.rarity.charAt(0).toUpperCase() + card.rarity.slice(1)} Event Ball recruited`,
        rarity: card.rarity,
        duration: 4000,
      });
    }, suspenseDuration);
  };

  const activeEvents = EVENTS_CONFIG.filter((e) => e.status === 'active');
  const teaserEvents = EVENTS_CONFIG.filter((e) => e.status !== 'active');

  // Filter and sort cards for gold_rush pool view
  const poolCards = cards.filter((c) => 
    c.is_active !== false &&
    c.hidden_from_recruit !== true &&
    ['gold', 'black', 'legend'].includes(c.rarity.toLowerCase())
  );

  const rarityOrder = ['legend', 'black', 'gold', 'silver', 'bronze', 'white'];
  const sortedCards = [...poolCards].sort((a, b) => {
    const rarityDiff = rarityOrder.indexOf(a.rarity.toLowerCase()) - rarityOrder.indexOf(b.rarity.toLowerCase());
    if (rarityDiff !== 0) return rarityDiff;
    return b.power - a.power;
  });

  if (viewingPoolType === 'gold_rush') {
    return (
      <PageContainer className="bg-radial-pitch flex flex-col gap-4 overflow-y-auto pb-6">
        {/* Pool Header */}
        <div className="flex items-center gap-3 select-none">
          <button
            onClick={() => setViewingPoolType(null)}
            className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-900/60 text-slate-400 hover:text-white transition-all cursor-pointer active:scale-95 flex items-center justify-center min-h-[40px]"
            aria-label="Go back to recruitment"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black text-amber-450 uppercase tracking-widest leading-none">
              Available Players
            </span>
            <h1 className="text-xl font-black text-white uppercase tracking-tight">
              Gold Rush Pool
            </h1>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-xl p-3 text-[10px] text-slate-400 leading-relaxed select-none">
          This pool contains Gold, Black, and Legendary rarity cards. Tap any player to inspect their technical parameters and play their voice shouts.
        </div>

        {/* Cards Grid */}
        <div className="flex-1">
          {isLoadingCards ? (
            <div className="h-64 flex items-center justify-center">
              <span className="text-xs font-black uppercase text-slate-500 tracking-wider animate-pulse">
                Loading Pool...
              </span>
            </div>
          ) : sortedCards.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-slate-500 text-xs font-bold">
              No players available in this recruitment pool.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2.5 justify-items-center">
              {sortedCards.map((card) => (
                <BallCard
                  key={card.id}
                  card={card}
                  size="sm"
                  fullArt={true}
                  onClick={() => setSelectedCard(card)}
                  className="transform active:scale-95 transition-transform"
                />
              ))}
            </div>
          )}
        </div>

        {/* Card Detail Modal */}
        {selectedCard && (
          <BallDetailModal
            isOpen={true}
            card={selectedCard}
            onClose={() => setSelectedCard(null)}
            isPreview={true}
          />
        )}
      </PageContainer>
    );
  }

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

      {/* SECTION 1: Starter Squad Recruitment */}
      {!starterCompleted && drawsRemaining > 0 && (
        <div className="flex flex-col gap-3 select-none">
          <div className="flex items-center gap-2 px-1">
            <span className="text-[9px] font-black text-emerald-405 uppercase tracking-widest">00 / Starter Pack</span>
            <div className="h-[1px] bg-slate-900/40 flex-1" />
          </div>
          <StarterSquadBanner />
        </div>
      )}

      {/* SECTION 2: Active Events Campaigns */}
      <div className="flex flex-col gap-3 select-none">
        <div className="flex items-center gap-2 px-1">
          <span className="text-[9px] font-black text-yellow-405 uppercase tracking-widest">01 / Live Campaigns</span>
          <div className="h-[1px] bg-slate-900/40 flex-1" />
        </div>

        {activeEvents.length === 0 ? (
          /* Placeholder shown if no active events */
          <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-5 flex flex-col items-center gap-3 text-center">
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
          </div>
        ) : (
          /* Active event cards */
          <div className="flex flex-col gap-4">
            {activeEvents.map((event) => (
              <ActiveEventCard 
                key={event.id} 
                event={event} 
                onDraw={handleDrawEvent}
                isDrawPlaying={isDrawAnimationPlaying}
                onShowPool={() => setViewingPoolType('gold_rush')}
              />
            ))}
          </div>
        )}
      </div>

      {/* SECTION 3: Upcoming event teaser cards */}
      {teaserEvents.length > 0 && (
        <div className="flex flex-col gap-4 select-none">
          <div className="flex items-center gap-2 px-1">
            <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">02 / Upcoming Banners</span>
            <div className="h-[1px] bg-slate-900/40 flex-1" />
          </div>
          {teaserEvents.map((event) => (
            <EventTeaserCard key={event.id} event={event} />
          ))}
        </div>
      )}

      {/* Architecture note footer */}
      <div className="flex items-start gap-2 bg-slate-950/30 border border-slate-900/40 p-3 rounded-xl select-none">
        <Sparkles className="w-3 h-3 text-emerald-500 shrink-0 mt-0.5" />
        <span className="text-[9px] text-slate-505 leading-relaxed">
          Event Draws feature Legend rarity, boosted probabilities, pity systems, and limited-per-account pulls. Events will be announced in-app.
        </span>
      </div>

      {/* DEV ONLY: Starter Squad Testing Utility */}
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
