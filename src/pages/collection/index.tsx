import React, { useState, useMemo, useEffect } from 'react';
import { PageContainer } from '../../components/layout/AppLayout';
import { useUserStore } from '../../stores/useUserStore';
import { useUiStore } from '../../stores/useUiStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { useUserCards, useUpdateUserCard } from '@/hooks/useUserCards';
import { CollectionGrid } from '@/components/ball/CollectionGrid';
import type { GridCardItem } from '@/components/ball/CollectionGrid';
import { BallDetailModal } from '@/components/ball/BallDetailModal';
import { EmptyCollection } from '@/components/ui/EmptyStates';

import { Search, Grid, ListFilter } from 'lucide-react';
import { logger } from '@/utils/logger';
import { audioManager } from '@/utils/audioManager';


const CollectionPage: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const showToast = useUiStore((state) => state.showToast);

  // Increment Open Collection mission progress on page mount
  useEffect(() => {
    useProgressionStore.getState().incrementMissionProgress('open_collection', 1);
  }, []);

  // Filter and Sorting state
  const [rarityFilter, setRarityFilter] = useState<string>('all');
  const [positionFilter, setPositionFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<string>('power_desc');
  
  // Modal focus state - store user_card.id instead of card catalog details
  const [selectedUserCardId, setSelectedUserCardId] = useState<string | null>(null);
  const [isPlayingShout, setIsPlayingShout] = useState<string | null>(null);

  // TanStack queries for user inventory cards
  const { data: userCards = [], isLoading } = useUserCards(profile?.id);

  // Diagnostic log for legacy-owned disabled cards preservation
  useEffect(() => {
    const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                  (typeof import.meta !== 'undefined' && import.meta.env?.DEV);
    if (isDev && userCards.length > 0) {
      const disabledOwned = userCards.filter(uc => uc.card && uc.card.is_active === false);
      if (disabledOwned.length > 0) {
        console.log('[DEV-DIAGNOSTIC] Legacy-owned disabled card preserved');
      }
    }
  }, [userCards]);

  // TanStack mutation for locking or equipping cards
  const updateUserCardMutation = useUpdateUserCard();

  // Find user card metadata matching the selected user card ID reactively
  const selectedUserCard = useMemo(() => {
    if (!selectedUserCardId) return null;
    return userCards.find((uc) => uc.id === selectedUserCardId) || null;
  }, [selectedUserCardId, userCards]);

  const selectedCard = selectedUserCard?.card || null;

  // Helper matching individual player positions to group filters
  const matchPositionGroup = (position: string, group: string) => {
    if (group === 'all') return true;
    const pos = position.toLowerCase();
    if (group === 'gk') return pos === 'gk';
    if (group === 'df') return pos === 'lb' || pos === 'cb' || pos === 'rb';
    if (group === 'mf') return pos === 'dmf' || pos === 'cmf';
    if (group === 'fw') return pos === 'lwf' || pos === 'cf' || pos === 'rwf';
    return false;
  };

  // Perform search, filter, and sorting
  const filteredAndSortedItems = useMemo(() => {
    const mapped = userCards
      .map((uc) => ({
        id: uc.id,
        card: uc.card!,
        equipped: uc.equipped,
        locked: uc.locked,
      }))
      .filter((item) => {
        if (!item.card) return false;
        
        // Rarity filter
        const matchesRarity = rarityFilter === 'all' || item.card.rarity === rarityFilter;
        
        // Position filter
        const matchesPosition = matchPositionGroup(item.card.position, positionFilter);
        
        // Search query
        const matchesSearch = item.card.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                              item.card.collection.toLowerCase().includes(searchQuery.toLowerCase());
        
        return matchesRarity && matchesPosition && matchesSearch;
      });

    // Sorting logic
    return mapped.sort((a, b) => {
      if (!a.card || !b.card) return 0;
      
      if (sortBy === 'power_desc') {
        return b.card.power - a.card.power;
      }
      if (sortBy === 'power_asc') {
        return a.card.power - b.card.power;
      }
      if (sortBy === 'rarity_desc') {
        const rarityWeights = { legend: 5, black: 4, gold: 3, silver: 2, bronze: 1, white: 0 };
        const weightA = rarityWeights[a.card.rarity] || 0;
        const weightB = rarityWeights[b.card.rarity] || 0;
        return weightB - weightA;
      }
      return 0;
    });
  }, [userCards, rarityFilter, positionFilter, searchQuery, sortBy]);

  const handleToggleLock = async () => {
    if (selectedUserCard) {
      const nextLock = !selectedUserCard.locked;
      await updateUserCardMutation.mutateAsync({
        userCardId: selectedUserCard.id,
        updates: { locked: nextLock },
      });
      showToast(nextLock ? 'Asset locked in vault.' : 'Asset unlocked.', 'success');
    }
  };

  const handleToggleEquip = async () => {
    if (selectedUserCard) {
      const nextEquip = !selectedUserCard.equipped;
      await updateUserCardMutation.mutateAsync({
        userCardId: selectedUserCard.id,
        updates: { equipped: nextEquip },
      });
      showToast(nextEquip ? 'Assigned to pitch squad!' : 'Removed from pitch squad.', 'success');
    }
  };

  const handleCardClick = (item: GridCardItem) => {
    // 0. Stop any currently playing audio before switching card context
    audioManager.stopAndClear();
    setIsPlayingShout(null);

    // 1. Open details modal instantly by selecting the unique instance ID
    setSelectedUserCardId(item.id);
    useUiStore.getState().setDetailModalOpen(true);

    // 2. Play sound instantly with protection against replay spam if same sound already active
    if (item.card) {
      const resolvedAudio = item.card.audio_url ?? item.card.audio ?? item.card.sound_path ?? '';
      if (resolvedAudio) {
        audioManager.play(resolvedAudio).catch(() => {});
      }
    }
  };

  const handlePlayShout = async () => {
    if (!selectedCard || isPlayingShout) return;

    const resolvedAudio = selectedCard.audio_url ?? selectedCard.audio ?? selectedCard.sound_path ?? '';
    if (!resolvedAudio) {
      showToast(`No voice preview registered for ${selectedCard.name}.`, 'info');
      return;
    }

    // Ignore if same sound already active to prevent replay spam
    if (audioManager.isPlaying(resolvedAudio)) {
      return;
    }

    setIsPlayingShout(selectedCard.name);
    showToast(`🔊 "${selectedCard.name.toUpperCase()}!!!" Shout preview playing.`, 'success');
    
    try {
      await audioManager.play(resolvedAudio);
    } catch (e: any) {
      logger.error('UX', `Unexpected exception playing sound asset for player "${selectedCard.name}":`, e);
    }

    setTimeout(() => {
      setIsPlayingShout(null);
    }, 2200);
  };

  return (
    <>
      <PageContainer className="bg-radial-pitch flex flex-col gap-6">
        {/* 1. Page Title */}
        <div className="flex justify-between items-end select-none">
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">
              Roster Vault
            </span>
            <h1 className="text-2xl font-black text-white uppercase tracking-tight">
              My Card Vault
            </h1>
            <p className="text-[10px] font-bold text-slate-400 mt-1 flex items-center gap-1.5 animate-pulse">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981]" />
              Tap any Ball to preview voice & details
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-950/60 border border-slate-900 flex items-center justify-center text-emerald-400 shadow-inner">
            <Grid className="w-4 h-4" />
          </div>
        </div>

        {/* Check if user actually owns anything. If completely empty, show catalog empty state */}
        {!isLoading && userCards.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-4">
            <EmptyCollection
              title="Roster Vault Empty"
              description="You don't own any Balls yet. Head to the Draw Portal to draft your first squad players!"
              actionText="Head to Draw"
              onActionClick={() => showToast('Navigate to Draw Portal to obtain cards.', 'info')}
            />
          </div>
        ) : (
          <>
            {/* 2. Search & Sort toolbar */}
            <div className="flex flex-col gap-2 select-none">
              {/* Search Input */}
              <div className="relative w-full">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <Search className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search card by name or collection..."
                  className="w-full h-11 pl-9 pr-4 bg-slate-950/60 border border-slate-900 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 transition-all"
                />
              </div>

              {/* Filters Row */}
              <div className="flex gap-2">
                {/* Position selector */}
                <div className="flex-1 flex gap-1 overflow-x-auto scrollbar-none pb-0.5">
                  {[
                    { id: 'all', label: 'All Roles' },
                    { id: 'gk', label: 'REC: GK' },
                    { id: 'df', label: 'REC: DF' },
                    { id: 'mf', label: 'REC: MF' },
                    { id: 'fw', label: 'REC: FW' },
                  ].map((pos) => (
                    <button
                      key={pos.id}
                      onClick={() => setPositionFilter(pos.id)}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider whitespace-nowrap border transition-all cursor-pointer ${
                        positionFilter === pos.id
                          ? 'bg-emerald-650/20 text-emerald-450 border-emerald-500/40 shadow-sm'
                          : 'bg-slate-950/40 text-slate-450 border-slate-900/60 hover:text-slate-300'
                      }`}
                    >
                      {pos.label}
                    </button>
                  ))}
                </div>

                {/* Sorting selector */}
                <div className="relative min-w-[100px]">
                  <span className="absolute inset-y-0 left-2.5 flex items-center text-slate-550 pointer-events-none">
                    <ListFilter className="w-3.5 h-3.5" />
                  </span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full h-7 pl-7 pr-2 bg-slate-950/80 border border-slate-900 text-[9px] font-black uppercase tracking-wider text-slate-350 rounded-lg outline-none cursor-pointer focus:border-emerald-500"
                  >
                    <option value="power_desc">OVR High</option>
                    <option value="power_asc">OVR Low</option>
                    <option value="rarity_desc">Rarity</option>
                  </select>
                </div>
              </div>

              {/* Rarity filter pills container */}
              <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-none mt-1">
                {['all', 'legend', 'black', 'gold', 'silver', 'bronze', 'white'].map((rarity) => (
                  <button
                    key={rarity}
                    onClick={() => setRarityFilter(rarity)}
                    className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest whitespace-nowrap transition-all border cursor-pointer ${
                      rarityFilter === rarity
                        ? 'bg-emerald-650 text-white border-emerald-500 shadow-md shadow-emerald-950/25'
                        : 'bg-slate-950/60 text-slate-400 border-slate-900/60 hover:text-slate-300'
                    }`}
                  >
                    {rarity}
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Primary Card Grid Canvas */}
            <CollectionGrid
              items={filteredAndSortedItems}
              onCardClick={handleCardClick}
              isLoading={isLoading}
              fullArt={true}
            />
          </>
        )}
      </PageContainer>

      {/* 4. Inspection Detail Modal Sheet */}
      <BallDetailModal
        card={selectedCard}
        equipped={selectedUserCard?.equipped}
        locked={selectedUserCard?.locked}
        isOpen={!!selectedUserCardId}
        onClose={() => {
          // Stop all audio immediately on ANY modal exit path
          // (X button, backdrop click, ESC, swipe — all funnel through this prop)
          audioManager.stopAndClear();
          setSelectedUserCardId(null);
          setIsPlayingShout(null);
          useUiStore.getState().setDetailModalOpen(false);
        }}
        onToggleLock={handleToggleLock}
        onToggleEquip={handleToggleEquip}
        isPlayingShout={isPlayingShout === selectedCard?.name}
        onPlayShout={handlePlayShout}
      />
    </>
  );
};

export default CollectionPage;
