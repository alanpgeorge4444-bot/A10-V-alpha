import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { PageContainer } from '@/components/layout/AppLayout';
import { RouteLoadingFallback } from '@/components/ui/Fallbacks';
import { usePublicProfile } from '@/hooks/useProfile';
import { useCards } from '@/hooks/useCards';
import { useUiStore } from '@/stores/useUiStore';
import { ProfileHeader } from '@/components/profile/ProfileHeader';
import { SquadPowerCard } from '@/components/profile/SquadPowerCard';
import { ProfileStatsGrid } from '@/components/profile/ProfileStatsGrid';
import { BallCard } from '@/components/ball/BallCard';
import { Volume2, ShieldAlert, Users, Swords, ArrowLeft } from 'lucide-react';

export const PublicProfile: React.FC = () => {
  const { username } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const showToast = useUiStore((state) => state.showToast);
  
  const [isPlayingShout, setIsPlayingShout] = React.useState<string | null>(null);

  // Fetch public user details
  const { data: profile, isLoading, error } = usePublicProfile(username);
  
  // Fetch master catalog cards to resolve favorite card properties
  const { data: cards = [] } = useCards();

  const favoriteCard = React.useMemo(() => {
    if (!profile?.favoriteCardId || cards.length === 0) return null;
    return cards.find((c) => c.id === profile.favoriteCardId) || null;
  }, [profile?.favoriteCardId, cards]);

  const triggerShout = (cardName: string, soundPath: string) => {
    if (isPlayingShout) return;
    setIsPlayingShout(cardName);
    
    // Play HTML5 sound effect mock
    try {
      const audio = new Audio(soundPath);
      audio.volume = 0.5;
      audio.play().catch(() => {
        // Fallback silently if blocked
      });
    } catch (e) {
      // Fallback
    }

    showToast(`🔊 "${cardName.toUpperCase()}!!!" Shout Triggered!`, 'success');
    setTimeout(() => {
      setIsPlayingShout(null);
    }, 2200);
  };

  if (isLoading) {
    return <RouteLoadingFallback />;
  }

  // Handle errors or missing profiles
  if (error || !profile) {
    return (
      <PageContainer className="bg-radial-pitch flex flex-col items-center justify-center text-center p-6 gap-6">
        <div className="w-16 h-16 rounded-full bg-slate-900 border border-slate-800 flex items-center justify-center text-rose-500 shadow-lg">
          <ShieldAlert className="w-8 h-8" />
        </div>
        
        <div className="flex flex-col gap-2 max-w-[280px]">
          <h2 className="text-lg font-black text-white uppercase tracking-tight">
            Manager Not Found
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            The profile for manager "{username}" could not be resolved or does not exist in the league registry.
          </p>
        </div>

        <button
          onClick={() => navigate('/')}
          className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white text-xs rounded-xl shadow-lg active:scale-95 transition-all outline-none"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Pitch</span>
        </button>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="bg-radial-pitch flex flex-col gap-6">
      {/* Back button header */}
      <div className="flex items-center gap-2 select-none">
        <button
          onClick={() => navigate(-1)}
          className="p-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-450 hover:text-slate-200 active:scale-90 transition-transform outline-none"
          aria-label="Go Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="flex flex-col">
          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">A10 LEAGUE</span>
          <span className="text-xs font-black text-slate-300 uppercase tracking-wider">Public Card Showcase</span>
        </div>
      </div>

      {/* Non-editable Profile Header */}
      <ProfileHeader
        profile={profile}
        isEditable={false}
      />

      {/* Team Rating */}
      <SquadPowerCard
        totalPower={profile.squadPower}
        formation="4-3-3"
        rankPlaceholder="#1,248"
      />

      {/* Favorite Showcase Ball */}
      {favoriteCard && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xs font-black tracking-wider text-slate-350 uppercase px-1">
            Featured Ball Showcase
          </h2>
          <div className="bg-slate-950/50 border border-slate-900 rounded-2xl p-4 flex items-center justify-between shadow-lg relative overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.03)_0%,transparent_70%)]" />
            
            <div className="flex items-center gap-4 z-10">
              {/* Real Ball rendering with rarity styles */}
              <div className="shrink-0">
                <BallCard
                  card={favoriteCard}
                  size="sm"
                  hasSoundIndicator={true}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-black text-white uppercase">{favoriteCard.name}</span>
                  <span className={`text-[7px] font-black font-mono uppercase px-1 rounded ${
                    favoriteCard.rarity === 'legend' 
                      ? 'bg-amber-955/40 border border-amber-900/30 text-amber-400' 
                      : favoriteCard.rarity === 'black'
                        ? 'bg-purple-955/40 border border-purple-900/30 text-purple-400'
                        : 'bg-slate-900 border border-slate-800 text-slate-400'
                  }`}>
                    {favoriteCard.rarity}
                  </span>
                </div>
                
                <span className="text-[9px] text-slate-450 font-bold uppercase tracking-wider">
                  Position: {favoriteCard.position.toUpperCase()} | Collection: {favoriteCard.collection}
                </span>

                {isPlayingShout === favoriteCard.name && (
                  <div className="flex gap-0.5 items-end h-2 mt-1">
                    <span className="w-0.5 h-2 bg-emerald-450 animate-soundwave-1" />
                    <span className="w-0.5 h-1.5 bg-emerald-450 animate-soundwave-2" />
                    <span className="w-0.5 h-2.5 bg-emerald-450 animate-soundwave-3" />
                    <span className="w-0.5 h-1 bg-emerald-450 animate-soundwave-4" />
                  </div>
                )}
              </div>
            </div>

            <button
              onClick={() => {
                const resolvedAudio = favoriteCard.audio_url ?? favoriteCard.audio ?? favoriteCard.sound_path ?? '';
                triggerShout(favoriteCard.name, resolvedAudio);
              }}
              className={`p-3 rounded-xl border z-10 transition-all ${
                isPlayingShout === favoriteCard.name
                  ? 'bg-emerald-600 border-emerald-500 text-white scale-105 animate-pulse'
                  : 'bg-slate-900 hover:bg-slate-800 border-slate-800 text-slate-350 hover:text-slate-100 hover:scale-105 active:scale-95'
              }`}
              aria-label="Play signature card shout sound"
              disabled={!!isPlayingShout}
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* Stats Dashboard Grid */}
      <section className="flex flex-col gap-3">
        <h2 className="text-xs font-black tracking-wider text-slate-350 uppercase px-1">
          League Records & Achievements
        </h2>
        <ProfileStatsGrid profile={profile} />
      </section>

      {/* Social Extensibility Actions */}
      <section className="flex gap-3 border-t border-slate-900 pt-5 mt-1">
        <button
          onClick={() => showToast('Challenge request sent (Placeholder)!', 'info')}
          className="flex-1 h-12 bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-300 text-xs font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-transform"
        >
          <Swords className="w-4 h-4 text-emerald-450" />
          <span>Invite Match</span>
        </button>
        <button
          onClick={() => showToast('Friend request sent (Placeholder)!', 'info')}
          className="flex-1 h-12 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider rounded-2xl flex items-center justify-center gap-2 active:scale-95 transition-transform shadow-lg shadow-emerald-950/20"
        >
          <Users className="w-4 h-4" />
          <span>Add Friend</span>
        </button>
      </section>
    </PageContainer>
  );
};

export default PublicProfile;
