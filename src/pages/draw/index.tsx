import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '../../components/layout/AppLayout';
import { useUserStore } from '../../stores/useUserStore';
import { useUiStore } from '../../stores/useUiStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { cardsService } from '@/services/cards/cardsService';
import { audioManager } from '@/utils/audioManager';
import { getResolvedCardAudio } from '@/services/cards/cardSchemaService';
import type { Card } from '@/types';
import { Sparkles, Coins, Gift, Zap, Calendar, ChevronRight, Ticket, Eye, ArrowLeft } from 'lucide-react';
import { useCards } from '@/hooks/useCards';
import { BallCard } from '@/components/ball/BallCard';
import { BallDetailModal } from '@/components/ball/BallDetailModal';

const Draw: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { profile, deductCredits } = useUserStore();
  const {
    isDrawAnimationPlaying,
    setDrawAnimationPlaying,
    showToast,
    showNotification,
    setNotificationsSuppressed,
    setDrawRevealData,
    setRevealOverlayOpen,
  } = useUiStore();

  // Local state for pool view inline transition
  const [viewingPoolType, setViewingPoolType] = React.useState<'standard' | null>(null);
  const [selectedCard, setSelectedCard] = React.useState<Card | null>(null);
  const { data: cards = [], isLoading: isLoadingCards } = useCards();

  const handleDraw = async () => {
    if (isDrawAnimationPlaying || !profile) return;
    const cost = 150; // Standard Recruit cost is 150 Credits

    if (profile.drawCredits < cost) {
      showToast('Insufficient credits! Earn more through referrals.', 'error');
      return;
    }

    // Unlock audio context for later gacha reveal
    audioManager.unlock();

    // 1. Prevent rapid clicks/double deduction
    // 2. Activate suppression mode — reveal is the reward feedback,
    //    floating notifications would block the card art.
    setDrawAnimationPlaying(true);
    setNotificationsSuppressed(true);

    try {
      // 2. Call secure card draw service (deducts credits on backend)
      const response = await cardsService.drawCard(profile.id, 'standard');

      if (response.error || !response.data) {
        showToast(response.error?.message || 'Recruitment draw failed.', 'error');
        setDrawAnimationPlaying(false);
        setNotificationsSuppressed(false);
        return;
      }

      const result = response.data;
      const userCard = result.user_card || result;
      const card = userCard.card || userCard; // Normalize mock or real response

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
        // Deduct Zustand credits locally to update UI instantly in mock session
        deductCredits(cost);
        // Award XP for recruitment in mock session
        useUserStore.getState().addXp(5);
      }

      // Stage 8B: credits_earned notification
      showNotification('credits_earned', 'Credits Deducted', {
        subtitle: 'Standard Recruitment',
        amount: cost,
      });

      // Preload and unlock audio immediately when API returns (within user gesture window)
      const resolvedAudio = getResolvedCardAudio(card);
      if (resolvedAudio) {
        audioManager.preloadAndUnlock(resolvedAudio);
      }

      // 4. Invalidate TanStack user_cards query so collection page updates instantly
      queryClient.invalidateQueries({ queryKey: ['inventory', profile.id] });

      // Increment starter missions for recruitment
      useProgressionStore.getState().incrementMissionProgress('recruit_1', 1);
      useProgressionStore.getState().incrementMissionProgress('recruit_3', 1);

      // 5. Trigger cinematic suspense sequence (overlay managed at layout level)
      triggerRevealSequence(card);

    } catch {
      showToast('An unexpected error occurred during draw.', 'error');
      setDrawAnimationPlaying(false);
      setNotificationsSuppressed(false);
    }
  };

  const handleRewardRecruitClick = () => {
    if (!profile) return;
    const tickets = profile.rewardTickets ?? 0;
    if (tickets < 1) {
      showToast('Insufficient Reward Recruit Tickets! Complete daily check-ins and onboarding missions.', 'error');
      return;
    }
    showToast('Reward Recruit is currently under development. Save your tickets for the upcoming Elite pool release!', 'info');
  };

  const triggerRevealSequence = (card: Card) => {
    // Push suspense state into the layout-level overlay (outside scroll container)
    setDrawRevealData({ step: 'suspense', card });
    setRevealOverlayOpen(true);

    // Rarity reveal suspense timer (longer suspense for higher rarity pulls)
    const rarity = card.rarity.toLowerCase();
    let suspenseDuration = 1500;
    if (rarity === 'white') suspenseDuration = 1000;
    else if (rarity === 'bronze') suspenseDuration = 1200;
    else if (rarity === 'silver') suspenseDuration = 1500;
    else if (rarity === 'gold') suspenseDuration = 2000;
    else if (rarity === 'black') suspenseDuration = 2500;

    setTimeout(() => {
      // Transition to full-art reveal state
      setDrawRevealData({ step: 'revealed', card });

      // Stage 8B: ball_obtained reward notification (rarity-aware)
      showNotification('ball_obtained', card.name, {
        subtitle: `${card.rarity.charAt(0).toUpperCase() + card.rarity.slice(1)} Ball recruited`,
        rarity: card.rarity as import('@/types').CardRarity,
        duration: 4000,
      });
    }, suspenseDuration);
  };

  // Filter and sort cards for standard pool view
  const poolCards = cards.filter((c) => 
    c.is_active !== false &&
    c.hidden_from_recruit !== true &&
    c.available_in_standard_pool !== false &&
    c.event_only !== true
  );

  const rarityOrder = ['legend', 'black', 'gold', 'silver', 'bronze', 'white'];
  const sortedCards = [...poolCards].sort((a, b) => {
    const rarityDiff = rarityOrder.indexOf(a.rarity.toLowerCase()) - rarityOrder.indexOf(b.rarity.toLowerCase());
    if (rarityDiff !== 0) return rarityDiff;
    return b.power - a.power;
  });

  if (viewingPoolType === 'standard') {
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
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest leading-none">
              Available Players
            </span>
            <h1 className="text-xl font-black text-white uppercase tracking-tight">
              Standard Pool
            </h1>
          </div>
        </div>

        {/* Info Box */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-xl p-3 text-[10px] text-slate-405 leading-relaxed select-none">
          This pool contains Bronze, Silver, Gold, and Black rarity cards. Tap any player to inspect their technical parameters and play their voice shouts.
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
            <div className="h-64 flex items-center justify-center text-slate-550 text-xs font-bold">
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
        
        {/* Credits Balance Display */}
        <div className="flex items-center gap-1.5 bg-slate-950/60 border border-slate-900/60 px-3 py-1.5 rounded-xl shadow-inner">
          <Coins className="w-4 h-4 text-amber-500" />
          <span className="text-xs font-black text-white font-mono">
            {profile?.drawCredits ?? 0} <span className="text-[9px] text-slate-500 font-bold">CRS</span>
          </span>
        </div>
      </div>

      {/* Hub Tab Navigation */}
      <div className="flex bg-slate-950/60 border border-slate-900/60 p-1 rounded-2xl gap-1 select-none">
        {/* Recruit Tab — active */}
        <button
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-emerald-600 text-white font-black text-[10px] uppercase tracking-wider shadow-md transition-all"
        >
          <Zap className="w-3 h-3" />
          Recruit
        </button>

        {/* Events Tab — navigates to /draw/events */}
        <button
          onClick={() => navigate('/draw/events')}
          className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-slate-400 font-black text-[10px] uppercase tracking-wider hover:bg-slate-900/60 hover:text-slate-200 transition-all active:scale-95 cursor-pointer"
        >
          <Calendar className="w-3 h-3" />
          Events
          <span className="text-[7px] bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-1 py-0.5 rounded leading-none font-black animate-pulse">
            LIVE
          </span>
        </button>
      </div>

      {/* Rarity Probabilities Strip */}
      <div className="bg-slate-950/40 border border-slate-900/60 rounded-xl p-3 flex flex-col gap-1.5 select-none">
        <span className="text-[9px] font-black uppercase text-slate-500 tracking-wider">Standard Pool Probabilities</span>
        <div className="flex justify-between items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5">
          {[
            { rarity: 'bronze', chance: '40%' },
            { rarity: 'silver', chance: '40%' },
            { rarity: 'gold', chance: '18%' },
            { rarity: 'black', chance: '2%' },
          ].map((item) => (
            <div key={item.rarity} className="flex items-center gap-1 bg-slate-950/80 px-2 py-1 rounded-md border border-slate-900">
              <span className={`w-1.5 h-1.5 rounded-full ${
                item.rarity === 'black' ? 'bg-purple-500' :
                item.rarity === 'gold' ? 'bg-yellow-500' :
                item.rarity === 'silver' ? 'bg-blue-400' :
                item.rarity === 'bronze' ? 'bg-amber-600' :
                'bg-slate-400'
              }`} />
              <span className="text-[8px] font-black uppercase text-slate-350 tracking-wider">{item.rarity}</span>
              <span className="text-[9px] font-black text-slate-500 font-mono">{item.chance}</span>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 1: Standard Gacha Portal */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 px-1 select-none">
          <span className="text-[9px] font-black text-emerald-405 uppercase tracking-widest">01 / Standard Portal</span>
          <div className="h-[1px] bg-slate-900/40 flex-1" />
        </div>

        {/* 1. General Standard Recruitment Banner */}
        <div className="bg-gradient-to-b from-slate-900/40 to-slate-950/60 border border-slate-900 rounded-3xl p-5 flex flex-col gap-4 shadow-xl relative overflow-hidden">
          {/* Decorative background glow */}
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="flex justify-between items-start select-none">
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest">Active Banner</span>
              <h3 className="text-base font-black text-white uppercase tracking-tight">General Recruitment</h3>
              <p className="text-[10px] text-slate-450 max-w-[240px] mt-0.5 leading-relaxed">
                Draft a collectible Kerala cinema card. Includes Bronze, Silver, Gold, and Black rarity tiers.
              </p>
            </div>
            <div className="flex flex-col items-end gap-0.5 bg-slate-950/60 border border-slate-900 px-3 py-1.5 rounded-xl">
              <span className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest">Cost</span>
              <span className="text-xs font-black text-amber-400 flex items-center gap-1 font-mono">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                150
              </span>
            </div>
          </div>

          {/* Visual Gacha Package Showcase */}
          <div className="h-32 bg-slate-950/40 border border-slate-900/40 rounded-2xl flex items-center justify-center relative overflow-hidden select-none">
            <div className="absolute w-20 h-20 bg-emerald-500/5 rounded-full blur-2xl animate-pulse" />
            
            <div className="flex items-center gap-4 z-10">
              {/* Visual cards stacked mockup */}
              <div className="w-16 h-22 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center font-black text-[9px] text-slate-650 shadow-md select-none transform -rotate-6 translate-x-2 opacity-50">
                CARD
              </div>
              <div className="w-18 h-24 rounded-xl border border-emerald-500/80 bg-slate-900 flex items-center justify-center font-black text-[10px] text-emerald-450 shadow-lg shadow-emerald-950/50 z-20 select-none transform scale-105">
                RECRUIT
              </div>
              <div className="w-16 h-22 rounded-xl border border-slate-800 bg-slate-900 flex items-center justify-center font-black text-[9px] text-slate-650 shadow-md select-none transform rotate-6 -translate-x-2 opacity-50">
                CARD
              </div>
            </div>
          </div>

          <div className="flex gap-3 w-full">
            <button
              onClick={handleDraw}
              disabled={isDrawAnimationPlaying}
              className={`flex-[2] h-14 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer shadow-lg ${
                isDrawAnimationPlaying
                  ? 'bg-slate-950 border border-slate-900 text-slate-600 cursor-not-allowed shadow-inner'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white active:scale-95 shadow-emerald-600/25'
              }`}
            >
              <Gift className="w-4.5 h-4.5" />
              <span>{isDrawAnimationPlaying ? 'Recruiting...' : 'Open (1x)'}</span>
            </button>
            <button
              onClick={() => setViewingPoolType('standard')}
              disabled={isDrawAnimationPlaying}
              className="flex-[1] h-14 rounded-2xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer shadow-lg bg-slate-900 hover:bg-slate-800 border border-slate-850 text-slate-300 active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Eye className="w-4.5 h-4.5" />
              <span>Show</span>
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: Premium Progression Drafts */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 px-1 select-none">
          <span className="text-[9px] font-black text-amber-405 uppercase tracking-widest">02 / Premium Rewards</span>
          <div className="h-[1px] bg-slate-900/40 flex-1" />
        </div>

        {/* Reward Recruitment Banner */}
        <div className="bg-slate-950/40 border border-slate-900/60 rounded-2xl p-4 flex flex-col gap-3.5 shadow-md relative overflow-hidden">
          {/* Decorative gold background glow */}
          <div className="absolute -top-10 -right-10 w-28 h-28 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex justify-between items-start select-none">
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-black text-amber-400 uppercase tracking-widest">Premium Portal</span>
              <h3 className="text-sm font-black text-white uppercase tracking-tight">Reward Recruitment</h3>
              <p className="text-[9.5px] text-slate-450 max-w-[240px] mt-0.5 leading-relaxed">
                Use Reward Recruit Tickets to draft elite players. Guaranteed Gold or Black tier card on every draw.
              </p>
            </div>
            <div className="flex flex-col items-end gap-0.5 bg-slate-950/60 border border-slate-900 px-2.5 py-1 rounded-lg">
              <span className="text-[7px] font-black text-slate-500 uppercase tracking-widest">Cost</span>
              <span className="text-[11px] font-black text-emerald-400 flex items-center gap-1 font-mono">
                <Ticket className="w-3 h-3 text-emerald-400" />
                1 TKT
              </span>
            </div>
          </div>

          {/* Compact Ticket balance strip */}
          <div className="flex justify-between items-center bg-slate-950/80 border border-slate-900/60 px-3 py-2 rounded-xl select-none">
            <div className="flex items-center gap-2">
              <Ticket className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px] font-bold text-slate-450">
                Your Tickets: <span className="font-mono text-white font-black">{profile?.rewardTickets ?? 0}</span>
              </span>
            </div>
            <span className="text-[7.5px] font-black text-amber-450 bg-amber-500/15 border border-amber-500/20 px-1.5 py-0.5 rounded uppercase tracking-wider font-mono">
              ELITE POOL
            </span>
          </div>

          <button
            onClick={handleRewardRecruitClick}
            className="w-full h-11 bg-slate-900/60 hover:bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-300 rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer shadow-sm active:scale-[0.98]"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-450" />
            <span>Recruit with Ticket</span>
          </button>
        </div>
      </div>

      {/* SECTION 3: Spotlight Event Campaigns */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-2 px-1 select-none">
          <span className="text-[9px] font-black text-purple-405 uppercase tracking-widest">03 / Spotlight Events</span>
          <div className="h-[1px] bg-slate-900/40 flex-1" />
        </div>

        {/* Event Draws Teaser */}
        <button
          onClick={() => navigate('/draw/events')}
          className="w-full bg-gradient-to-br from-purple-950/10 to-slate-950/60 border border-purple-900/20 hover:border-purple-500/30 rounded-2xl p-4 flex items-center gap-4 text-left transition-all active:scale-[0.98] cursor-pointer group select-none relative overflow-hidden"
        >
          {/* Decorative purple orb */}
          <div className="absolute -top-6 -right-6 w-24 h-24 bg-purple-500/5 rounded-full blur-3xl pointer-events-none" />

          <div className="flex-1 flex flex-col gap-0.5">
            <span className="text-[9px] font-black text-purple-400 uppercase tracking-widest flex items-center gap-1">
              <Sparkles className="w-2.5 h-2.5" />
              Event Banners
            </span>
            <h3 className="text-xs font-black text-white uppercase tracking-tight">Event Draws Campaign</h3>
            <p className="text-[9.5px] text-slate-500 leading-relaxed max-w-[220px]">
              Spotlight pools unlock during special events. Draft legendary soccer star cards.
            </p>
          </div>

          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-purple-950/30 border border-purple-900/40 group-hover:border-purple-500/40 flex items-center justify-center transition-all">
              <ChevronRight className="w-3.5 h-3.5 text-purple-400" />
            </div>
            <span className="text-[6.5px] font-black text-purple-400/80 uppercase tracking-wider">Explore</span>
          </div>
        </button>
      </div>
    </PageContainer>
  );
};

export default Draw;
