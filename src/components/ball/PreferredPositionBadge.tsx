import React from 'react';
import type { CardPosition } from '@/types';

interface PreferredPositionBadgeProps {
  position: CardPosition;
  className?: string;
  showLabel?: boolean;
}

export const PreferredPositionBadge: React.FC<PreferredPositionBadgeProps> = ({
  position,
  className = '',
  showLabel = true,
}) => {
  const getStyles = () => {
    const pos = position.toLowerCase();
    if (pos === 'cf' || pos === 'lwf' || pos === 'rwf') {
      return 'bg-rose-950/60 text-rose-400 border-rose-500/30'; // Attack
    }
    if (pos === 'cmf' || pos === 'dmf') {
      return 'bg-cyan-950/60 text-cyan-400 border-cyan-500/30'; // Midfield
    }
    if (pos === 'gk') {
      return 'bg-yellow-950/60 text-yellow-400 border-yellow-500/30'; // Goalkeeper
    }
    return 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30'; // Defense (LB, CB, RB)
  };

  return (
    <span className={`inline-flex items-center text-[10px] font-black uppercase px-2 py-0.5 rounded border tracking-wide font-mono ${getStyles()} ${className}`}>
      {showLabel ? `REC: ${position}` : position}
    </span>
  );
};

export default PreferredPositionBadge;
