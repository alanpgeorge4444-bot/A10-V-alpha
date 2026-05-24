import React from 'react';
import type { Card } from '@/types';
import { BallCard } from './BallCard';
import { BallSkeleton } from './BallSkeleton';
import { Shield } from 'lucide-react';

export interface GridCardItem {
  id: string; // The unique user_card row ID
  card: Card;
  level?: number;
  equipped?: boolean;
  locked?: boolean;
}

interface CollectionGridProps {
  items: GridCardItem[];
  onCardClick: (item: GridCardItem) => void;
  isLoading?: boolean;
  emptyState?: React.ReactNode;
  fullArt?: boolean;
}

export const CollectionGrid: React.FC<CollectionGridProps> = ({
  items,
  onCardClick,
  isLoading = false,
  emptyState,
  fullArt = false,
}) => {
  if (isLoading) {
    return (
      <div className="grid grid-cols-3 gap-3 w-full animate-pulse select-none">
        <BallSkeleton count={6} fullArt={fullArt} />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      emptyState || (
        <div className="w-full py-16 flex flex-col items-center justify-center gap-3 text-slate-500 text-center select-none bg-slate-950/20 border border-dashed border-slate-900 rounded-3xl p-5">
          <Shield className="w-12 h-12 stroke-[1.25] text-slate-650" />
          <div className="flex flex-col gap-1 max-w-[260px]">
            <span className="text-xs font-black uppercase text-slate-350 tracking-wider">No Matches Found</span>
            <span className="text-[10px] text-slate-450 leading-relaxed">
              Refine your filters, position slots, or query criteria to discover other catalog balls.
            </span>
          </div>
        </div>
      )
    );
  }

  return (
    <div className="grid grid-cols-3 gap-3 w-full page-fade-in pb-4">
      {items.map((item) => (
        <BallCard
          key={item.id}
          card={item.card}
          level={item.level}
          equipped={item.equipped}
          locked={item.locked}
          onClick={() => onCardClick(item)}
          hasSoundIndicator={!fullArt}
          fullArt={fullArt}
        />
      ))}
    </div>
  );
};

export default CollectionGrid;
