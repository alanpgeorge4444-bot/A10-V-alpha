import React from 'react';
import type { UserProfile } from '@/types';
import { getXpNeededForLevel } from '@/stores/useUserStore';
import { Award, CheckCircle2, Lock } from 'lucide-react';

interface ManagerProgressCardProps {
  profile: UserProfile;
}

export const ManagerProgressCard: React.FC<ManagerProgressCardProps> = ({ profile }) => {
  const currentLevel = profile.level;
  const currentXp = profile.xp;
  const targetXp = getXpNeededForLevel(currentLevel);
  const progressPercent = Math.min(100, Math.max(0, (currentXp / targetXp) * 100));

  const milestones = [
    { level: 2, label: 'LVL 2 Reward', reward: '+100 Credits' },
    { level: 3, label: 'LVL 3 Reward', reward: '1 Recruit Ticket' },
    { level: 5, label: 'LVL 5 Reward', reward: 'Guaranteed Gold Ball' },
  ];

  return (
    <div className="bg-slate-950/40 border border-slate-900 rounded-2xl p-4 flex flex-col gap-4 shadow-xl select-none">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-950/40 border border-emerald-800/30 flex items-center justify-center text-emerald-450 shadow-inner">
            <Award className="w-5.5 h-5.5" />
          </div>
          <div className="flex flex-col">
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest leading-none">
              Identity Status
            </span>
            <span className="text-sm font-black text-white uppercase tracking-tight mt-1 leading-none">
              Manager Progression
            </span>
          </div>
        </div>
        <div className="flex items-end flex-col">
          <span className="text-xl font-black text-white font-mono leading-none">
            LVL {currentLevel}
          </span>
          <span className="text-[9px] font-bold text-slate-500 mt-1 uppercase">
            XP Rank Tier
          </span>
        </div>
      </div>

      {/* Progress Bar Container */}
      <div className="flex flex-col gap-1.5 mt-1">
        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400 font-mono">
          <span>{currentXp} / {targetXp} XP</span>
          <span>{Math.round(progressPercent)}%</span>
        </div>
        <div className="w-full h-3 rounded-full bg-slate-950 border border-slate-900 p-0.5 overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-emerald-500 via-emerald-450 to-teal-400 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.4)] transition-all duration-500" 
            style={{ width: `${progressPercent}%` }} 
          />
        </div>
      </div>

      {/* Reward roadmap timeline */}
      <div className="flex flex-col gap-2 pt-1 border-t border-slate-900/60 mt-2">
        <span className="text-[9px] font-black text-slate-550 uppercase tracking-widest">
          Promotion Milestones
        </span>
        <div className="grid grid-cols-3 gap-2 mt-0.5">
          {milestones.map((milestone) => {
            const isUnlocked = currentLevel >= milestone.level;
            return (
              <div 
                key={milestone.level}
                className={`p-2.5 rounded-xl border flex flex-col gap-1.5 transition-all text-center relative ${
                  isUnlocked 
                    ? 'bg-emerald-950/15 border-emerald-900/40 text-slate-200' 
                    : 'bg-slate-900/30 border-slate-900/50 text-slate-500'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5">
                  {isUnlocked ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-450" />
                  ) : (
                    <Lock className="w-3 h-3 text-slate-600" />
                  )}
                  <span className={`text-[9px] font-black uppercase tracking-wider ${
                    isUnlocked ? 'text-emerald-450' : 'text-slate-500'
                  }`}>
                    Lvl {milestone.level}
                  </span>
                </div>
                
                <div className="flex flex-col gap-0.5 mt-0.5">
                  <span className={`text-[8px] font-bold leading-tight ${
                    isUnlocked ? 'text-slate-350' : 'text-slate-650 font-medium'
                  }`}>
                    {milestone.reward}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
