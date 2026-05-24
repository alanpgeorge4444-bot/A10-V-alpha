import React from 'react';
import type { CardRarity, CardPosition } from '@/types';

interface RarityBadgeProps {
  rarity: CardRarity;
  className?: string;
}

export const BallRarityBadge: React.FC<RarityBadgeProps> = ({ rarity, className = '' }) => {
  const getStyles = () => {
    switch (rarity) {
      case 'legend':
        return 'bg-amber-950/80 text-amber-400 border-amber-500/40';
      case 'black':
        return 'bg-slate-900/90 text-slate-100 border-slate-700/60';
      case 'gold':
        return 'bg-yellow-950/80 text-yellow-400 border-yellow-500/45';
      case 'silver':
        return 'bg-slate-950/80 text-slate-300 border-slate-700/40';
      case 'bronze':
        return 'bg-amber-955/80 text-amber-600 border-amber-800/40';
      default:
        return 'bg-slate-950/60 text-slate-400 border-slate-800/30';
    }
  };

  return (
    <span className={`text-[8px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full border ${getStyles()} ${className}`}>
      {rarity}
    </span>
  );
};

interface PowerBadgeProps {
  power: number;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const BallPowerBadge: React.FC<PowerBadgeProps> = ({ power, size = 'md', className = '' }) => {
  const sizeClasses = {
    sm: 'text-[10px] w-6 h-6 rounded-md',
    md: 'text-xs w-7 h-7 rounded-lg',
    lg: 'text-base w-10 h-10 rounded-xl',
  };

  return (
    <div className={`flex items-center justify-center font-black font-mono bg-slate-950 border border-slate-850 text-emerald-400 shadow-md ${sizeClasses[size]} ${className}`}>
      {power}
    </div>
  );
};

interface PositionBadgeProps {
  position: CardPosition;
  className?: string;
}

export const BallPositionBadge: React.FC<PositionBadgeProps> = ({ position, className = '' }) => {
  const getStyles = () => {
    const pos = position.toLowerCase();
    if (pos === 'cf' || pos === 'lwf' || pos === 'rwf') {
      return 'bg-rose-955/40 text-rose-455 border-rose-900/30'; // Attack
    }
    if (pos === 'cmf' || pos === 'dmf') {
      return 'bg-cyan-955/40 text-cyan-455 border-cyan-900/30'; // Midfield
    }
    if (pos === 'gk') {
      return 'bg-yellow-955/40 text-yellow-455 border-yellow-900/30'; // Goalkeeper
    }
    return 'bg-emerald-955/40 text-emerald-455 border-emerald-900/30'; // Defense (LB, CB, RB)
  };

  return (
    <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 rounded border ${getStyles()} ${className}`}>
      {position}
    </span>
  );
};
