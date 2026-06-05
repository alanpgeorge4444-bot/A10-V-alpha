import React, { useState, useEffect } from 'react';
import type { Card } from '@/types';
import { BallCard } from './BallCard';
import { BallRarityBadge } from './Badges';
import { PreferredPositionBadge } from './PreferredPositionBadge';
import { X, Trash2, ChevronDown, ChevronUp, ArrowUpCircle } from 'lucide-react';
import { useUiStore } from '@/stores/useUiStore';
import { lockScroll, unlockScroll } from '@/utils/scrollLock';

interface BallDetailModalProps {
  card: Card | null;
  level?: number;
  equipped?: boolean;
  locked?: boolean;
  isOpen: boolean;
  onClose: () => void;
  onRelease?: () => void;
  isPlayingShout?: boolean;
  isPreview?: boolean;
}

export const BallDetailModal: React.FC<BallDetailModalProps> = ({
  card,
  level,
  equipped = false,
  locked = false,
  isOpen,
  onClose,
  onRelease,
  isPlayingShout = false,
  isPreview = false,
}) => {
  const showToast = useUiStore((state) => state.showToast);
  const [showStats, setShowStats] = useState(false);


  useEffect(() => {
    if (!isOpen) return;
    lockScroll();
    return () => {
      unlockScroll();
    };
  }, [isOpen]);

  if (!isOpen || !card) return null;

  const rarityDescriptions: Record<string, string> = {
    white: 'Starter Tier: Standard issue draft asset. Reliable core.',
    bronze: 'Bronze Tier: Upgraded stability parameters. Boosts defense.',
    silver: 'Silver Tier: Competitive profile. Excellent squad chemistry.',
    gold: 'Gold Tier: Top-class league asset. Shines in offensive linkups.',
    black: 'Elite Black Tier: High power OVR limits. Exceptional roster ratings.',
    legend: 'Legendary Pitch King: Exclusive draft. High synergy, maximum pitch power.',
  };

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-4 select-none">
      {/* 1. Backdrop overlay with extra blur and darkness */}
      <div 
        className="absolute inset-0 bg-slate-955/90 backdrop-blur-md transition-opacity duration-305 cursor-pointer" 
        onClick={onClose}
      />

      {/* 2. Cinematic centered presentation card */}
      <div className="relative w-full max-w-[420px] bg-slate-950/80 border border-slate-900/60 rounded-3xl p-5 flex flex-col items-center gap-5 shadow-2xl max-h-[96vh] overflow-y-auto scrollbar-none animate-slide-up z-10 backdrop-blur-md">
        
        {/* Floating Close Button */}
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-800/80 text-slate-404 hover:text-white transition-all duration-205 cursor-pointer outline-none z-40 shadow-lg active:scale-90"
          aria-label="Close details"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Cinematic Card Showcase */}
        <div className="relative flex flex-col items-center mt-6 w-full">
          {/* Subtle Ambient Rarity Aura behind card */}
          <div className="absolute inset-0 -m-8 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.08)_0%,transparent_70%)] blur-2xl pointer-events-none" />

          {/* Actual Card container */}
          <div className="relative transform hover:scale-[1.02] transition-transform duration-500 z-20">
            <BallCard
              card={card}
              level={level}
              equipped={equipped}
              locked={locked}
              size="lg"
              fullArt={true}
            />
            
            {isPlayingShout && (
              <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 bg-emerald-600/95 backdrop-blur-sm border border-emerald-500 rounded-full px-3 py-1 flex items-center gap-1.5 shadow-lg shadow-emerald-950/50 z-30 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                <span className="text-[9px] font-black text-white uppercase tracking-widest">Shouting...</span>
              </div>
            )}
          </div>
        </div>

        {/* Sleek Action Row */}
        {!isPreview && onRelease && (
          <div className="flex justify-center items-center gap-3.5 w-full mt-2 z-20">
            <button
              onClick={onRelease}
              className="w-full h-12 px-6 bg-red-950/40 hover:bg-red-900/25 border border-red-900/60 text-red-400 hover:text-red-300 font-black text-xs uppercase tracking-widest rounded-full flex items-center justify-center gap-2 transition-all active:scale-[0.95] outline-none cursor-pointer shadow-lg"
            >
              <Trash2 className="w-4 h-4" />
              <span>Release Card (+{(() => {
                switch (card.rarity.toLowerCase()) {
                  case 'white': return 50;
                  case 'bronze': return 75;
                  case 'silver': return 100;
                  case 'gold': return 150;
                  case 'black': return 200;
                  case 'legend': return 300;
                  default: return 0;
                }
              })()} Credits)</span>
            </button>
          </div>
        )}

        {/* Collapsible Stats Drawer */}
        {!isPreview && (
          <div className="w-full mt-2 border-t border-slate-900/65 pt-3 z-20 flex flex-col gap-2">
            <button
              onClick={() => setShowStats(!showStats)}
              className="flex items-center justify-between w-full py-1 text-slate-400 hover:text-white transition-colors cursor-pointer outline-none"
            >
              <span className="text-[10px] font-black uppercase tracking-wider">Technical Parameters</span>
              {showStats ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>

            {showStats && (
              <div className="flex flex-col gap-3.5 bg-slate-950/50 border border-slate-900/60 rounded-2xl p-4 mt-1 transition-all duration-300 animate-fade-in">
                <div className="flex justify-between items-start gap-4">
                  <div className="flex flex-col gap-0.5">
                    <h3 className="text-sm font-black text-white uppercase tracking-tight">{card.name}</h3>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider">
                        Role Slot:
                      </span>
                      <PreferredPositionBadge position={card.position} showLabel={false} />
                    </div>
                  </div>
                  <BallRarityBadge rarity={card.rarity} />
                </div>

                {/* Attributes block */}
                <div className="grid grid-cols-2 gap-2 text-[9px] font-bold text-slate-400 uppercase tracking-wide border-t border-slate-900/40 pt-3">
                  <div className="flex justify-between py-1 border-b border-slate-900/20">
                    <span>Roster OVR</span>
                    <span className="text-emerald-400 font-black font-mono">{card.power}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-900/20">
                    <span>Release Type</span>
                    <span className="text-slate-200 font-extrabold">{card.release_type}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-900/20">
                    <span>Attack (ATT)</span>
                    <span className="text-red-400 font-black font-mono">{card.attackingPower}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-900/20">
                    <span>Defense (DEF)</span>
                    <span className="text-blue-400 font-black font-mono">{card.defendingPower}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-900/20">
                    <span>Catalog Vault</span>
                    <span className="text-slate-200 truncate max-w-[90px]">{card.collection}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-slate-900/20">
                    <span>Starter Index</span>
                    <span className="text-amber-500 font-black">#0{card.slug.length}</span>
                  </div>
                </div>

                {/* Rarity & Lore Description */}
                <div className="flex flex-col gap-1 border-t border-slate-900/40 pt-3">
                  <span className="text-[7.5px] font-black text-slate-500 uppercase tracking-widest">Lore Profile</span>
                  <p className="text-[10px] text-slate-300 leading-relaxed font-medium">
                    {rarityDescriptions[card.rarity.toLowerCase()] || 'Starter collectible asset.'}
                  </p>
                </div>

                {/* Upgrade Button Action */}
                {!isPreview && (
                  <div className="flex gap-2 border-t border-slate-900/40 pt-3">
                    <button
                      onClick={() => showToast('Upgrades require Training XP token rewards (Stage 8 starter rewards).', 'info')}
                      className="flex-1 h-9 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-350 hover:text-white font-bold text-[9px] uppercase tracking-wider rounded-xl flex items-center justify-center gap-1.5 active:scale-95 transition-all outline-none cursor-pointer"
                    >
                      <ArrowUpCircle className="w-3.5 h-3.5" />
                      <span>Train Collectible</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
};

export default BallDetailModal;
