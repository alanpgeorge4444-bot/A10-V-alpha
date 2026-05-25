import React, { useEffect } from 'react';
import type { Card } from '@/types';
import { BallFrame } from './BallFrame';
import { BallImage } from './BallImage';
import { BallPositionBadge, BallPowerBadge } from './Badges';
import { Lock, Volume2, ShieldCheck } from 'lucide-react';
import { getResolvedCardImage, getResolvedCardAudio } from '@/services/cards/cardSchemaService';

interface BallCardProps {
  card: Card;
  level?: number;
  equipped?: boolean;
  locked?: boolean;
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  hasSoundIndicator?: boolean;
  fullArt?: boolean;
  mode?: 'full-art' | 'battle' | 'details' | 'admin';
}

export const BallCard: React.FC<BallCardProps> = ({
  card,
  level,
  equipped = false,
  locked = false,
  onClick,
  size = 'md',
  className = '',
  hasSoundIndicator = false,
  fullArt,
  mode,
}) => {
  const resolvedImage = getResolvedCardImage(card);
  // Trigger audio resolution diagnostics logging without triggering unused local warnings
  getResolvedCardAudio(card);

  const sizeClasses = {
    sm: {
      card: 'w-24 h-32 rounded-xl p-1',
      name: 'text-[9px] truncate max-w-[75px]',
      sub: 'text-[7px]',
      badges: 'gap-0.5',
      image: 'w-10 h-10',
    },
    md: {
      card: 'w-full aspect-[3/4] p-2',
      name: 'text-xs truncate max-w-[100px]',
      sub: 'text-[9px]',
      badges: 'gap-1',
      image: 'w-16 h-16',
    },
    lg: {
      card: 'w-52 h-72 p-3.5',
      name: 'text-base font-black truncate max-w-[170px]',
      sub: 'text-xs',
      badges: 'gap-1.5',
      image: 'w-28 h-28',
    },
  };

  const layout = sizeClasses[size];

  // Resolve the active mode:
  // - If mode is explicitly provided, use it.
  // - If fullArt is explicitly false, map to details mode.
  // - Otherwise, default to full-art.
  const activeMode = mode || (fullArt === false ? 'details' : 'full-art');

  // Trigger DEV-only diagnostics logging
  useEffect(() => {
    if (import.meta.env.DEV) {
      if (activeMode === 'full-art') {
        console.log('[DEV-DIAGNOSTIC] BallCard rendered in full-art mode');
        console.log('[DEV-DIAGNOSTIC] Metadata overlay suppressed');
      } else if (activeMode === 'battle') {
        console.log('[DEV-DIAGNOSTIC] Battle rendering mode active');
      } else if (activeMode === 'admin') {
        console.log('[DEV-DIAGNOSTIC] Admin rendering mode active');
      }
    }
  }, [activeMode]);

  // Full-art mode (default)
  if (activeMode === 'full-art') {
    return (
      <button
        onClick={onClick}
        disabled={!onClick}
        className={`block w-full text-left relative focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl transition-all duration-300 ${
          onClick ? 'active:scale-[0.97] hover:scale-[1.01] cursor-pointer' : ''
        } ${className}`}
        aria-label={`${card.name}, position ${card.position}, rarity ${card.rarity}.`}
      >
        <BallFrame rarity={card.rarity} className={layout.card} isShining={size !== 'sm'} fullArt={true}>
          {/* Subtle lock & equipped indicators in corners */}
          <div className="absolute inset-x-2 top-2 flex justify-between items-center z-30 pointer-events-none">
            {equipped ? (
              <span className="p-0.5 rounded-md bg-emerald-950/80 text-emerald-400 border border-emerald-500/30 backdrop-blur-sm shadow-md" title="Equipped in Squad">
                <ShieldCheck className="w-3.5 h-3.5" />
              </span>
            ) : <div />}
            {locked ? (
              <span className="p-0.5 rounded-md bg-slate-950/80 text-slate-400 border border-slate-800/40 backdrop-blur-sm shadow-md" title="Locked item">
                <Lock className="w-3.5 h-3.5" />
              </span>
            ) : <div />}
          </div>

          {/* Full Art Image representation */}
          <div className="w-full h-full overflow-hidden rounded-xl bg-slate-950/20">
            <BallImage
              name={card.name}
              imagePath={resolvedImage}
              rarity={card.rarity}
              className="w-full h-full"
              objectFit="cover"
            />
          </div>
        </BallFrame>
      </button>
    );
  }

  // Details mode (old default layout)
  if (activeMode === 'details') {
    return (
      <button
        onClick={onClick}
        disabled={!onClick}
        className={`block w-full text-left relative focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl transition-all duration-300 ${
          onClick ? 'active:scale-[0.97] hover:scale-[1.01] cursor-pointer' : ''
        } ${className}`}
        aria-label={`${card.name}, power ${card.power}, position ${card.position}, rarity ${card.rarity}.`}
      >
        <BallFrame rarity={card.rarity} className={layout.card} isShining={size !== 'sm'}>
          {/* Top badges row */}
          <div className={`flex justify-between items-center z-10 ${layout.badges}`}>
            <div className="flex items-center gap-1">
              <BallPositionBadge position={card.position} />
              {hasSoundIndicator && size !== 'sm' && (
                <span className="p-0.5 rounded bg-slate-950/40 text-slate-400">
                  <Volume2 className="w-2.5 h-2.5" />
                </span>
              )}
            </div>
            
            <BallPowerBadge power={card.power} size={size === 'sm' ? 'sm' : 'md'} />
          </div>

          {/* Center avatar representation */}
          <div className="flex-1 flex items-center justify-center py-2">
            <BallImage
              name={card.name}
              imagePath={resolvedImage}
              rarity={card.rarity}
              className={layout.image}
            />
          </div>

          {/* Footer info text */}
          <div className="flex flex-col gap-0.5 z-10 border-t border-slate-900/40 pt-1.5 mt-0.5">
            <span className={`font-black text-white uppercase tracking-tight ${layout.name}`}>
              {card.name}
            </span>
            <div className="flex justify-between items-center text-slate-450 uppercase font-black tracking-wide">
              <span className={layout.sub}>
                {level !== undefined ? `LVL ${level}` : card.collection}
              </span>
              <div className="flex items-center gap-1">
                {equipped && (
                  <span className="p-0.5 rounded bg-emerald-950/45 text-emerald-400 border border-emerald-900/30" title="Equipped in Squad">
                    <ShieldCheck className="w-2.5 h-2.5" />
                  </span>
                )}
                {locked && (
                  <span className="p-0.5 rounded bg-slate-950/60 text-slate-500" title="Locked item">
                    <Lock className="w-2.5 h-2.5" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </BallFrame>
      </button>
    );
  }

  // Battle mode: overlays stats for active clashes (shows OVR power, Position badge, ATT rating, DEF rating)
  if (activeMode === 'battle') {
    return (
      <button
        onClick={onClick}
        disabled={!onClick}
        className={`block w-full text-left relative focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl transition-all duration-300 ${
          onClick ? 'active:scale-[0.97] hover:scale-[1.01] cursor-pointer' : ''
        } ${className}`}
        aria-label={`${card.name}, power ${card.power}, position ${card.position}, rarity ${card.rarity}, attack ${card.attackingPower}, defense ${card.defendingPower}.`}
      >
        <BallFrame rarity={card.rarity} className={layout.card} isShining={size !== 'sm'}>
          {/* Top badges row */}
          <div className={`flex justify-between items-center z-10 ${layout.badges}`}>
            <div className="flex items-center gap-1">
              <BallPositionBadge position={card.position} />
            </div>
            <BallPowerBadge power={card.power} size={size === 'sm' ? 'sm' : 'md'} />
          </div>

          {/* Center avatar representation */}
          <div className="flex-1 flex items-center justify-center py-2">
            <BallImage
              name={card.name}
              imagePath={resolvedImage}
              rarity={card.rarity}
              className={layout.image}
            />
          </div>

          {/* Footer info text with ATT/DEF overlays */}
          <div className="flex flex-col gap-0.5 z-10 border-t border-slate-900/40 pt-1.5 mt-0.5">
            <span className={`font-black text-white uppercase tracking-tight ${layout.name}`}>
              {card.name}
            </span>
            <div className="flex justify-between items-center text-[8.5px] font-black tracking-wide font-mono mt-0.5">
              <span className="text-rose-400 bg-rose-950/40 border border-rose-900/30 px-1 rounded">ATT {card.attackingPower}</span>
              <span className="text-blue-400 bg-blue-950/40 border border-blue-900/30 px-1 rounded">DEF {card.defendingPower}</span>
            </div>
          </div>
        </BallFrame>
      </button>
    );
  }

  // Admin mode: overlays stats alongside collection descriptors
  if (activeMode === 'admin') {
    return (
      <button
        onClick={onClick}
        disabled={!onClick}
        className={`block w-full text-left relative focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl transition-all duration-300 ${
          onClick ? 'active:scale-[0.97] hover:scale-[1.01] cursor-pointer' : ''
        } ${className}`}
        aria-label={`Admin: ${card.name}, power ${card.power}, position ${card.position}, rarity ${card.rarity}.`}
      >
        <BallFrame rarity={card.rarity} className={layout.card} isShining={size !== 'sm'}>
          {/* Top badges row */}
          <div className={`flex justify-between items-center z-10 ${layout.badges}`}>
            <div className="flex items-center gap-1">
              <BallPositionBadge position={card.position} />
            </div>
            <BallPowerBadge power={card.power} size={size === 'sm' ? 'sm' : 'md'} />
          </div>

          {/* Center avatar representation */}
          <div className="flex-1 flex items-center justify-center py-2">
            <BallImage
              name={card.name}
              imagePath={resolvedImage}
              rarity={card.rarity}
              className={layout.image}
            />
          </div>

          {/* Footer info text with detailed stats */}
          <div className="flex flex-col gap-0.5 z-10 border-t border-slate-900/40 pt-1.5 mt-0.5 font-mono">
            <span className={`font-black text-white uppercase tracking-tight ${layout.name}`}>
              {card.name}
            </span>
            <div className="flex justify-between items-center text-[7.5px] font-black tracking-wide">
              <span className="text-rose-400">A {card.attackingPower}</span>
              <span className="text-slate-500 truncate max-w-[40px]">{card.collection}</span>
              <span className="text-blue-400">D {card.defendingPower}</span>
            </div>
          </div>
        </BallFrame>
      </button>
    );
  }

  return null;
};

export default BallCard;
