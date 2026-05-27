import React from 'react';
import { Award, Folder, Target, Users, Zap, Percent } from 'lucide-react';
import { useReferrals } from '@/hooks/useReferrals';
import { useCards } from '@/hooks/useCards';
import type { UserProfile } from '@/types';

interface ProfileStatsGridProps {
  profile: UserProfile;
}

export const ProfileStatsGrid: React.FC<ProfileStatsGridProps> = ({ profile }) => {
  const { data: invites = [] } = useReferrals(profile.id);
  const verifiedCount = invites.filter((r) => r.verified === true).length;
  const { data: cards = [] } = useCards();

  const winRate = React.useMemo(() => {
    const total = profile.wins + profile.losses;
    if (total === 0) return 0;
    return Math.round((profile.wins / total) * 100);
  }, [profile.wins, profile.losses]);

  // Dynamically calculate catalog size for progression tracking
  const catalogCompletionPercentage = React.useMemo(() => {
    const totalCatalogCount = cards.length || 1; // Fallback to 1 to avoid division by zero
    return Math.min(100, Math.round((profile.collectionCount / totalCatalogCount) * 100));
  }, [profile.collectionCount, cards.length]);

  const stats = [
    {
      label: 'Matches Won',
      value: profile.wins,
      icon: Award,
      color: 'text-emerald-450',
      bg: 'bg-emerald-950/20 border-emerald-900/30',
    },
    {
      label: 'Matches Lost',
      value: profile.losses,
      icon: Target,
      color: 'text-rose-450',
      bg: 'bg-rose-950/20 border-rose-900/30',
    },
    {
      label: 'Win Percentage',
      value: `${winRate}%`,
      icon: Percent,
      color: 'text-cyan-450',
      bg: 'bg-cyan-950/20 border-cyan-900/30',
    },
    {
      label: 'Balls Owned',
      value: profile.collectionCount,
      icon: Folder,
      color: 'text-amber-450',
      bg: 'bg-amber-950/20 border-amber-900/30',
    },
    {
      label: 'Collection Progress',
      value: `${catalogCompletionPercentage}%`,
      icon: Zap,
      color: 'text-yellow-400',
      bg: 'bg-yellow-950/20 border-yellow-900/30',
    },
    {
      label: 'Club Invites',
      value: `${verifiedCount} Verified`,
      icon: Users,
      color: 'text-purple-400',
      bg: 'bg-purple-950/20 border-purple-900/30',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 w-full page-fade-in">
      {stats.map((stat, index) => {
        const Icon = stat.icon;
        return (
          <div
            key={index}
            className={`p-4 rounded-2xl border ${stat.bg} flex flex-col gap-1.5 justify-between shadow-md transition-all hover:scale-[1.02] duration-200 select-none`}
          >
            <div className="flex justify-between items-center">
              <span className="text-[9px] font-black text-slate-450 uppercase tracking-widest leading-none">
                {stat.label}
              </span>
              <Icon className={`w-4 h-4 ${stat.color} opacity-80`} />
            </div>
            
            <span className="text-xl font-black text-white font-mono leading-none mt-1">
              {stat.value}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default ProfileStatsGrid;
