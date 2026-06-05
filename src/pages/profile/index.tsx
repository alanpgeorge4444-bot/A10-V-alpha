import React from 'react';
import { PageContainer } from '../../components/layout/AppLayout';
import { useUserStore } from '../../stores/useUserStore';
import { useUiStore } from '../../stores/useUiStore';
import { useAuthStore } from '../../stores/useAuthStore';
import { useReferrals } from '@/hooks/useReferrals';
import { useUserCards } from '@/hooks/useUserCards';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { ManagerProgressCard } from '@/components/profile/ManagerProgressCard';
import { InviteProgressPanel } from '@/components/profile/InviteProgressPanel';
import { ProfileStatsGrid } from '@/components/profile/ProfileStatsGrid';
import { ProfileEditSheet } from '@/components/profile/ProfileEditSheet';
import { BallCard } from '@/components/ball/BallCard';
import { Volume2, HelpCircle, Gift, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useProgressionStore } from '@/stores/useProgressionStore';
import { audioManager } from '@/utils/audioManager';
import type { UserProfile } from '@/types';

const ProfilePage: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const updateProfile = useUserStore((state) => state.updateProfile);
  const showToast = useUiStore((state) => state.showToast);
  const logout = useAuthStore((state) => state.logout);
  const navigate = useNavigate();
  
  const { streakCount, checkDailyStatus } = useProgressionStore();
  const status = checkDailyStatus();

  const handleNavigateToDailyRewards = () => {
    if (import.meta.env.DEV) {
      console.log('[DEV-DIAGNOSTIC] Reward route navigation triggered');
    }
    navigate('/daily-rewards');
  };
  
  const [isEditOpen, setIsEditOpen] = React.useState(false);
  const [isSelectorOpen, setIsSelectorOpen] = React.useState(false);
  const [isPlayingShout, setIsPlayingShout] = React.useState<string | null>(null);

  const activeProfile = profile;

  // Load user referrals for stats and invites ladders
  const { data: invites = [], refetch: refetchReferrals } = useReferrals(activeProfile?.id);

  // Load user inventory for favorite showcase
  const { data: userCards = [] } = useUserCards(activeProfile?.id);
  
  // Find currently selected favorite card
  const favoriteCard = React.useMemo(() => {
    if (!activeProfile?.favoriteCardId || userCards.length === 0) return null;
    const userCard = userCards.find(
      (uc) => uc.card_id === activeProfile.favoriteCardId || uc.card?.id === activeProfile.favoriteCardId
    );
    return userCard?.card || null;
  }, [activeProfile?.favoriteCardId, userCards]);

  const handleSaveProfile = async (updates: Partial<UserProfile>) => {
    if (activeProfile?.id) {
      try {
        await updateProfile(updates);
        showToast('Manager profile updated successfully!', 'success');
      } catch (err: any) {
        showToast(err.message || 'Error updating profile settings.', 'error');
      }
    }
  };

  const handleSetFavorite = async (cardId: string | null) => {
    if (activeProfile?.id) {
      try {
        await updateProfile({ favoriteCardId: cardId });
        setIsSelectorOpen(false);
        showToast('Showcased favorite Ball updated!', 'success');
      } catch (err: any) {
        showToast(err.message || 'Error updating showcased favorite Ball.', 'error');
      }
    }
  };

  const triggerShout = (cardName: string, soundPath: string) => {
    if (isPlayingShout || !soundPath) return;
    setIsPlayingShout(cardName);
    
    // Play audio using global audio manager
    audioManager.play(soundPath, 0.5).catch(() => {});

    showToast(`🔊 "${cardName.toUpperCase()}!!!" Shout Triggered!`, 'success');
    setTimeout(() => {
      setIsPlayingShout(null);
    }, 2200);
  };

  return (
    <PageContainer className="bg-radial-pitch flex flex-col gap-6">
      {/* Page Title */}
      <div className="flex flex-col gap-0.5 select-none">
        <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
          Club Office
        </span>
        <h1 className="text-2xl font-black text-white uppercase tracking-tight">
          Manager Profile
        </h1>
      </div>

      {activeProfile ? (
        <>
          {/* Header customizer block */}
          <ProfileHeader
            profile={activeProfile}
            isEditable={true}
            onEditClick={() => setIsEditOpen(true)}
          />

          {/* Daily Reward Check-in Entry */}
          <button
            onClick={handleNavigateToDailyRewards}
            className={`w-full py-3.5 px-4 rounded-2xl border flex items-center justify-between gap-3 transition-all hover:border-slate-800/80 active:scale-[0.98] cursor-pointer group outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 select-none ${
              status.canClaim 
                ? 'bg-emerald-950/20 border-emerald-500/50 hover:border-emerald-400 shadow-[0_0_15px_rgba(16,185,129,0.08)] animate-pulse' 
                : 'bg-slate-950/40 border-slate-900/60'
            }`}
          >
            <div className="flex items-center gap-3">
              <Gift className={`w-5 h-5 ${status.canClaim ? 'text-emerald-400' : 'text-slate-500'}`} />
              <div className="flex flex-col items-start gap-0.5">
                <span className="text-xs font-black text-white uppercase tracking-tight">Daily Habit Check-in</span>
                <span className="text-[9.5px] font-mono text-emerald-450">Streak: {streakCount} Days</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {status.canClaim ? (
                <span className="text-[8.5px] font-black uppercase bg-emerald-600/30 text-emerald-300 border border-emerald-500/35 px-2 py-0.5 rounded-full animate-bounce">
                  Claim Reward
                </span>
              ) : (
                <span className="text-[8.5px] font-bold text-slate-500 uppercase">
                  Streak Logged
                </span>
              )}
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
            </div>
          </button>

          {/* Manager Progress Section */}
          <ManagerProgressCard profile={activeProfile} />

          {/* Showcase Favorite Ball section */}
          <section className="flex flex-col gap-3">
            <div className="flex justify-between items-center px-1">
              <h2 className="text-xs font-black tracking-wider text-slate-350 uppercase">
                Featured Ball Showcase
              </h2>
              <button
                onClick={() => setIsSelectorOpen(!isSelectorOpen)}
                className="text-[10px] font-black text-emerald-450 hover:text-emerald-400 uppercase tracking-wider transition-colors outline-none cursor-pointer"
              >
                {isSelectorOpen ? 'Hide Vault' : 'Change Showcase'}
              </button>
            </div>

            {/* Selector Grid dropdown */}
            {isSelectorOpen && (
              <div className="bg-slate-950/60 border border-slate-900 p-3.5 rounded-2xl flex flex-col gap-3 page-fade-in">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest px-0.5">
                  Select a Ball from your inventory:
                </span>
                
                {userCards.length === 0 ? (
                  <div className="text-center p-4 border border-dashed border-slate-800 rounded-xl">
                    <span className="text-[10px] text-slate-500 font-bold uppercase">
                      No balls owned yet. Head to Draw Portal!
                    </span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2.5 max-h-[160px] overflow-y-auto scrollbar-none pr-1">
                    {userCards.map((uc) => {
                      const card = uc.card;
                      if (!card) return null;
                      const isSelected = activeProfile.favoriteCardId === card.id;
                      
                      return (
                        <button
                          key={uc.id}
                          onClick={() => handleSetFavorite(card.id)}
                          className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition-all text-center relative active:scale-95 ${
                            isSelected 
                              ? 'bg-emerald-950/30 border-emerald-500 shadow-md shadow-emerald-500/10' 
                              : 'bg-slate-900/40 border-slate-850 hover:border-slate-700'
                          }`}
                        >
                          <span className="text-[9px] font-black text-white truncate max-w-[80px] uppercase">
                            {card.name}
                          </span>
                          <span className={`text-[8px] font-black font-mono px-1 rounded uppercase ${
                            card.rarity === 'legend' 
                              ? 'bg-amber-500/10 text-amber-400' 
                              : card.rarity === 'black'
                                ? 'bg-purple-500/10 text-purple-400'
                                : 'bg-slate-500/15 text-slate-400'
                          }`}>
                            {card.rarity}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {favoriteCard ? (
              <div className="bg-slate-950/45 border border-slate-900 rounded-3xl p-6 flex flex-col items-center justify-center gap-5 shadow-2xl relative overflow-hidden group select-none">
                {/* Subtle thematic back-lighting */}
                <div className={`absolute inset-0 pointer-events-none opacity-20 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.1)_0%,transparent_70%)] ${
                  favoriteCard.rarity === 'legend' 
                    ? 'bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.15)_0%,transparent_70%)]' 
                    : favoriteCard.rarity === 'black'
                      ? 'bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.15)_0%,transparent_70%)]'
                      : ''
                }`} />

                {/* Large visual full-art Card */}
                <div className="relative z-10 flex justify-center w-full transform group-hover:scale-[1.01] transition-transform duration-300">
                  <BallCard
                    card={favoriteCard}
                    size="lg"
                    fullArt={true}
                  />
                </div>

                {/* Audio Shout Trigger */}
                <div className="w-full flex items-center justify-center gap-3.5 z-10 pt-1.5">
                  <button
                    onClick={() => {
                      const resolvedAudio = favoriteCard.audio_url ?? favoriteCard.audio ?? favoriteCard.sound_path ?? '';
                      triggerShout(favoriteCard.name, resolvedAudio);
                    }}
                    className={`px-5 py-2.5 rounded-xl border font-black text-[10px] uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer ${
                      isPlayingShout === favoriteCard.name
                        ? 'bg-emerald-600 border-emerald-500 text-white scale-105 shadow-md shadow-emerald-600/20'
                        : 'bg-slate-900 hover:bg-slate-850 border-slate-800 text-slate-350 hover:text-slate-100 hover:scale-102 active:scale-98'
                    }`}
                    aria-label="Play signature card shout sound"
                    disabled={!!isPlayingShout}
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>{isPlayingShout === favoriteCard.name ? 'Playing Shout...' : 'Play Shout'}</span>
                  </button>

                  {/* Soundwaves micro-animation */}
                  {isPlayingShout === favoriteCard.name && (
                    <div className="flex gap-0.5 items-end h-3">
                      <span className="w-0.5 h-3 bg-emerald-450 animate-soundwave-1" />
                      <span className="w-0.5 h-2 bg-emerald-450 animate-soundwave-2" />
                      <span className="w-0.5 h-3.5 bg-emerald-450 animate-soundwave-3" />
                      <span className="w-0.5 h-1.5 bg-emerald-450 animate-soundwave-4" />
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <button
                onClick={() => setIsSelectorOpen(true)}
                className="w-full py-6 bg-slate-950/20 border border-dashed border-slate-900 hover:border-slate-700/60 rounded-2xl flex flex-col items-center justify-center gap-2 text-center text-slate-500 hover:text-slate-350 transition-all active:scale-99 outline-none focus-visible:ring-1 focus-visible:ring-emerald-400 cursor-pointer"
              >
                <HelpCircle className="w-6 h-6 animate-pulse" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-black uppercase tracking-wider">Showcase Featured Ball</span>
                  <span className="text-[8px] font-bold">Select a favorite ball to display on your public manager profile.</span>
                </div>
              </button>
            )}
          </section>

          {/* Stats Dashboard Grid */}
          <section className="flex flex-col gap-3">
            <h2 className="text-xs font-black tracking-wider text-slate-355 uppercase px-1">
              Match Records & Collections
            </h2>
            <ProfileStatsGrid profile={activeProfile} invites={invites} />
          </section>

          {/* Club Invites Progression Section */}
          <InviteProgressPanel profile={activeProfile} invites={invites} refetchInvites={refetchReferrals} />

          {/* Log Out Action */}
          <button
            onClick={async () => {
              try {
                await logout();
                showToast('Club manager session ended.', 'success');
              } catch (err) {
                showToast('Failed to end session.', 'error');
              }
            }}
            className="w-full h-12 mt-2 rounded-2xl bg-rose-950/20 hover:bg-rose-900/30 text-rose-450 hover:text-rose-400 border border-rose-950/40 flex items-center justify-center font-black text-xs uppercase tracking-wider active:scale-95 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-rose-500 cursor-pointer"
          >
            Sign Out of Club
          </button>

          {/* Slide up settings drawer */}
          <ProfileEditSheet
            profile={activeProfile}
            isOpen={isEditOpen}
            onClose={() => setIsEditOpen(false)}
            onSave={handleSaveProfile}
          />
        </>
      ) : (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500">
          <HelpCircle className="w-8 h-8 animate-spin" />
          <span className="text-xs font-bold uppercase tracking-wider mt-2">Loading credentials...</span>
        </div>
      )}
    </PageContainer>
  );
};

export default ProfilePage;
