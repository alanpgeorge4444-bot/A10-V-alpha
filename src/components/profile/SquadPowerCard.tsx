import React, { useEffect, useState } from 'react';
import { Shield, Sparkles } from 'lucide-react';

interface SquadPowerCardProps {
  totalPower: number;
  formation?: string;
  rankPlaceholder?: string;
  /** When true, suppresses Formation and Rank labels — used on Profile page for a clean collectible-first OVR tile */
  minimal?: boolean;
}

export const SquadPowerCard: React.FC<SquadPowerCardProps> = ({
  totalPower,
  formation = '4-3-3',
  rankPlaceholder = 'UNRANKED',
  minimal = false,
}) => {
  const [displayPower, setDisplayPower] = useState(0);

  // Smooth, lightweight counter transition using requestAnimationFrame
  useEffect(() => {
    let active = true;
    const target = totalPower;
    const duration = 600; // milliseconds
    const startTime = performance.now();

    const step = (now: number) => {
      if (!active) return;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      
      // Ease out quad formula for pleasant momentum slowdown
      const easedProgress = progress * (2 - progress);
      const currentPower = Math.floor(easedProgress * target);

      setDisplayPower(currentPower);

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);

    return () => {
      active = false;
    };
  }, [totalPower]);

  // Determine power color theme (e.g., standard, epic, legendary OVR levels)
  const getPowerTier = () => {
    if (totalPower >= 120) return { text: 'text-amber-400', glow: 'shadow-amber-500/20 border-amber-500/30 bg-amber-950/20', label: 'LEGEND TIER' };
    if (totalPower >= 90) return { text: 'text-purple-400', glow: 'shadow-purple-500/20 border-purple-500/30 bg-purple-950/20', label: 'ELITE' };
    if (totalPower >= 70) return { text: 'text-emerald-400', glow: 'shadow-emerald-500/20 border-emerald-500/30 bg-emerald-950/20', label: 'COMPETITIVE' };
    return { text: 'text-slate-400', glow: 'shadow-slate-500/10 border-slate-800 bg-slate-900/30', label: 'CHALLENGER' };
  };

  const tier = getPowerTier();

  return (
    <div className={`w-full px-5 py-4 rounded-3xl border ${tier.glow} shadow-xl flex items-center justify-between relative overflow-hidden backdrop-blur-md`}>
      {/* Subtle ambient pitch gradient */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.05)_0%,transparent_65%)] pointer-events-none" />

      {/* Left — Squad identity */}
      <div className="flex flex-col gap-2 z-10">
        <div className="flex items-center gap-1.5">
          <Shield className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[10px] font-black text-slate-450 uppercase tracking-widest">Squad Rating</span>
        </div>

        {!minimal && (
          <>
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Formation</span>
              <span className="text-sm font-black text-white font-mono uppercase tracking-wide">{formation}</span>
            </div>

            <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">
              Rank: <span className="text-slate-300 font-extrabold">{rankPlaceholder}</span>
            </span>
          </>
        )}

        {minimal && (
          <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">Active Lineup</span>
        )}
      </div>

      {/* Right — Animated OVR orb */}
      <div className="relative flex flex-col items-center justify-center min-w-[80px] h-[80px] z-10">
        {/* Glowing halo */}
        <div className="absolute inset-0 rounded-full bg-emerald-500/5 blur-md animate-pulse" />
        {/* Rings */}
        <div className="absolute w-[72px] h-[72px] rounded-full border border-slate-800/70 flex items-center justify-center">
          <div className="w-14 h-14 rounded-full border border-emerald-500/15" />
        </div>

        <span className={`text-4xl font-black font-mono leading-none tracking-tighter ${tier.text}`}>
          {displayPower}
        </span>
        <span className="text-[7px] font-black text-slate-500 tracking-widest uppercase mt-1">
          {tier.label}
        </span>

        <Sparkles className="absolute top-0.5 right-1.5 w-3 h-3 text-amber-400/50 animate-bounce" />
      </div>
    </div>
  );
};

export default SquadPowerCard;
