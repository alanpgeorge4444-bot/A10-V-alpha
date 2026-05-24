import React from 'react';
import type { CardRarity } from '@/types';

interface BallFrameProps {
  rarity: CardRarity;
  children: React.ReactNode;
  className?: string;
  isShining?: boolean;
  fullArt?: boolean;
}

export const BallFrame: React.FC<BallFrameProps> = ({
  rarity,
  children,
  className = '',
  isShining = true,
  fullArt = false,
}) => {
  const getFrameStyles = () => {
    switch (rarity) {
      case 'legend':
        return {
          border: 'border-amber-500 bg-gradient-to-b from-slate-900 via-purple-950/30 to-amber-950/40 shadow-rarity-legend',
          glow: 'after:absolute after:inset-0 after:rounded-2xl after:border after:border-amber-500/20 after:animate-pulse-slow',
          shimmer: 'before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/10 before:to-transparent before:-translate-x-full before:animate-card-shine before:z-20',
          overlay: 'bg-[radial-gradient(circle_at_center,rgba(245,158,11,0.06)_0%,transparent_75%)]',
        };
      case 'black':
        return {
          border: 'border-slate-750 bg-gradient-to-b from-slate-900 to-zinc-950 shadow-xl',
          glow: '',
          shimmer: '',
          overlay: 'bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.02)_0%,transparent_60%)]',
        };
      case 'gold':
        return {
          border: 'border-yellow-500 bg-gradient-to-b from-slate-900 via-amber-950/20 to-yellow-950/20 shadow-rarity-gold',
          glow: 'after:absolute after:inset-0 after:rounded-2xl after:border after:border-yellow-500/10',
          shimmer: 'before:absolute before:inset-0 before:bg-gradient-to-r before:from-transparent before:via-white/5 before:to-transparent before:-translate-x-full before:animate-card-shine before:z-20',
          overlay: 'bg-[radial-gradient(circle_at_center,rgba(234,179,8,0.04)_0%,transparent_70%)]',
        };
      case 'silver':
        return {
          border: 'border-slate-500/60 bg-gradient-to-b from-slate-900 to-slate-950/60',
          glow: '',
          shimmer: '',
          overlay: '',
        };
      case 'bronze':
        return {
          border: 'border-amber-700/60 bg-gradient-to-b from-slate-900 to-amber-955/20',
          glow: '',
          shimmer: '',
          overlay: '',
        };
      default: // white
        return {
          border: 'border-slate-800 bg-slate-900/40',
          glow: '',
          shimmer: '',
          overlay: '',
        };
    }
  };

  const styles = getFrameStyles();

  return (
    <div className={`rounded-2xl border flex flex-col justify-between aspect-[3/4] relative overflow-hidden transition-all duration-300 ${
      fullArt ? 'p-0.5' : 'p-2'
    } ${styles.border} ${className}`}>
      {/* 1. Holographic Shine animations */}
      {isShining && styles.shimmer && (
        <div className={`${styles.shimmer} pointer-events-none`} />
      )}

      {/* 2. Rarity glows */}
      {styles.glow && (
        <div className={`${styles.glow} pointer-events-none`} />
      )}

      {/* 3. Radial ambient lighting */}
      {styles.overlay && (
        <div className={`absolute inset-0 ${styles.overlay} pointer-events-none`} />
      )}

      {/* 4. Content */}
      <div className={`flex flex-col flex-1 justify-between z-10 ${fullArt ? 'h-full w-full' : ''}`}>
        {children}
      </div>
    </div>
  );
};

export default BallFrame;
