import React from 'react';
import { HelpCircle } from 'lucide-react';

interface BallRevealPlaceholderProps {
  onClick?: () => void;
  isRevealing?: boolean;
  className?: string;
}

export const BallRevealPlaceholder: React.FC<BallRevealPlaceholderProps> = ({
  onClick,
  isRevealing = false,
  className = '',
}) => {
  return (
    <button
      onClick={onClick}
      disabled={!onClick || isRevealing}
      className={`relative w-full aspect-[3/4] rounded-2xl border border-emerald-500/30 bg-gradient-to-b from-slate-900 via-emerald-950/20 to-slate-950 shadow-xl overflow-hidden flex flex-col items-center justify-between p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 transition-all select-none ${
        onClick && !isRevealing ? 'active:scale-95 hover:border-emerald-500/50 cursor-pointer' : ''
      } ${isRevealing ? 'animate-pulse scale-98 opacity-50' : ''} ${className}`}
    >
      {/* Decorative soccer grid overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(rgba(16,185,129,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.03)_1px,transparent_1px)] bg-[size:12px_12px] opacity-40 pointer-events-none" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.1)_0%,transparent_60%)] pointer-events-none" />

      {/* Card Back Logo Header */}
      <div className="w-full flex justify-between items-center z-10 opacity-60">
        <span className="text-[7px] font-black text-emerald-400 tracking-widest font-mono">A10 LEAGUE</span>
        <span className="text-[7px] font-black text-slate-500 tracking-widest font-mono">EST 2026</span>
      </div>

      {/* Center Shield Indicator */}
      <div className="relative flex items-center justify-center w-16 h-16 rounded-2xl bg-slate-950 border border-emerald-500/20 shadow-lg z-10 transform rotate-3">
        <HelpCircle className="w-8 h-8 text-emerald-500/80 animate-pulse" />
      </div>

      {/* Footer Branding */}
      <div className="flex flex-col items-center gap-0.5 z-10 opacity-75">
        <span className="text-[9px] font-black text-emerald-450 tracking-wider uppercase">
          REVEAL DRAFT
        </span>
        <span className="text-[7px] font-bold text-slate-500 uppercase tracking-widest leading-none">
          Click to Open Pack
        </span>
      </div>
    </button>
  );
};

export default BallRevealPlaceholder;
