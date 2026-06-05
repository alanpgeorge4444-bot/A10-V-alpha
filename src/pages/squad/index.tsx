import React, { useState, useMemo, useEffect, useRef } from 'react';
import { PageContainer } from '../../components/layout/AppLayout';
import { Users, ShieldAlert, Sparkles, RefreshCw, Trash2, Plus, X, Search } from 'lucide-react';
import { useUiStore } from '../../stores/useUiStore';
import { useUserStore } from '../../stores/useUserStore';
import { useSquad } from '../../hooks/useSquad';
import { useUserCards, useUpdateUserCard } from '../../hooks/useUserCards';
import { lockScroll, unlockScroll } from '@/utils/scrollLock';
import { validateSquadAssignment, isBallIdentityAlreadyUsed } from '../../utils/squadValidator';
import { BallImage } from '../../components/ball/BallImage';
import type { Squad, UserCard } from '../../types';
import type { Database } from '../../types/database';

type SquadUpdate = Database['public']['Tables']['squads']['Update'];
type PositionSlot = 'gk' | 'lb' | 'cb1' | 'cb2' | 'rb' | 'dmf' | 'cmf1' | 'cmf2' | 'lwf' | 'cf' | 'rwf';

const SLOT_TO_POSITION_MAP: Record<PositionSlot, string> = {
  gk: 'gk',
  lb: 'lb',
  cb1: 'cb',
  cb2: 'cb',
  rb: 'rb',
  dmf: 'dmf',
  cmf1: 'cmf',
  cmf2: 'cmf',
  lwf: 'lwf',
  cf: 'cf',
  rwf: 'rwf',
};

const SQUAD_LAYOUT = [
  {
    rowName: 'Attackers',
    slots: [
      { id: 'lwf' as PositionSlot, label: 'LWF' },
      { id: 'cf' as PositionSlot, label: 'CF' },
      { id: 'rwf' as PositionSlot, label: 'RWF' },
    ],
  },
  {
    rowName: 'Midfielders',
    slots: [
      { id: 'cmf1' as PositionSlot, label: 'CMF' },
      { id: 'dmf' as PositionSlot, label: 'DMF' },
      { id: 'cmf2' as PositionSlot, label: 'CMF' },
    ],
  },
  {
    rowName: 'Defenders',
    slots: [
      { id: 'lb' as PositionSlot, label: 'LB' },
      { id: 'cb1' as PositionSlot, label: 'CB' },
      { id: 'cb2' as PositionSlot, label: 'CB' },
      { id: 'rb' as PositionSlot, label: 'RB' },
    ],
  },
  {
    rowName: 'Goalkeeper',
    slots: [
      { id: 'gk' as PositionSlot, label: 'GK' },
    ],
  },
];

const SquadPage: React.FC = () => {
  const profile = useUserStore((state) => state.profile);
  const showToast = useUiStore((state) => state.showToast);

  // Active slot selected for assignment (vault selector)
  const [activeSlot, setActiveSlot] = useState<PositionSlot | null>(null);
  
  // Quick Swap source slot selection
  const [swapSourceSlot, setSwapSourceSlot] = useState<PositionSlot | null>(null);

  // Lock background scroll when selector drawer is active
  useEffect(() => {
    if (activeSlot) {
      lockScroll();
      return () => {
        unlockScroll();
      };
    }
  }, [activeSlot]);
  
  const [selectorSearch, setSelectorSearch] = useState<string>('');

  // TanStack queries
  const { squad, isLoading: isSquadLoading, saveSquad, isSaving } = useSquad(profile?.id);
  const { data: userCards = [], isLoading: isCardsLoading } = useUserCards(profile?.id);
  const updateUserCardMutation = useUpdateUserCard();

  const isLoading = isSquadLoading || isCardsLoading;

  // 1. OVR Animated Count-Up Rating
  const [animatedOvr, setAnimatedOvr] = useState<number>(0);
  const animatedOvrRef = useRef<number>(0);

  // 2. Autosave indicator states
  const [showSavedCheck, setShowSavedCheck] = useState<boolean>(false);

  // 3. Chemistry changes feedback
  const [chemChange, setChemChange] = useState<{ diff: number; key: number } | null>(null);

  // Calculate total power
  const calculateTotalPower = (squadObj: Partial<Squad>, cards: UserCard[]): number => {
    const slots: PositionSlot[] = ['gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf'];
    let sum = 0;
    for (const slot of slots) {
      const cardId = squadObj[slot];
      if (cardId) {
        const uCard = cards.find(uc => uc.id === cardId);
        if (uCard?.card) {
          sum += uCard.card.power;
        }
      }
    }
    return sum;
  };

  // Memoized squad stats
  const squadStats = useMemo(() => {
    if (!squad) return { power: 0, ovr: 0, chemistry: 0, count: 0 };
    
    const slots: PositionSlot[] = ['gk', 'lb', 'cb1', 'cb2', 'rb', 'dmf', 'cmf1', 'cmf2', 'lwf', 'cf', 'rwf'];
    let power = 0;
    let matchingCount = 0;
    let equippedCount = 0;

    for (const slot of slots) {
      const cardId = squad[slot];
      if (cardId) {
        const uc = userCards.find((c) => c.id === cardId);
        if (uc?.card) {
          equippedCount++;
          power += uc.card.power;
          
          // Recommendation match validation
          const preferred = uc.card.position.toLowerCase();
          const target = SLOT_TO_POSITION_MAP[slot];
          if (preferred === target) {
            matchingCount++;
          }
        }
      }
    }

    const ovr = equippedCount > 0 ? Math.round(power / equippedCount) : 0;
    const chemistry = equippedCount === 0 ? 0 : Math.min(100, 10 + (matchingCount * 9));

    return {
      power,
      ovr,
      chemistry,
      count: equippedCount,
    };
  }, [squad, userCards]);

  // Handle OVR Interpolation
  useEffect(() => {
    const startVal = animatedOvrRef.current;
    const endVal = squadStats.ovr;
    if (startVal === endVal) return;

    let startTimestamp: number | null = null;
    const duration = 500; // 500ms transition

    const step = (timestamp: number) => {
      if (!startTimestamp) startTimestamp = timestamp;
      const progress = Math.min((timestamp - startTimestamp) / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3); // easeOutCubic
      const currentVal = Math.round(startVal + easeProgress * (endVal - startVal));
      
      setAnimatedOvr(currentVal);
      animatedOvrRef.current = currentVal;
      
      if (progress < 1) {
        window.requestAnimationFrame(step);
      }
    };

    const animFrame = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(animFrame);
  }, [squadStats.ovr]);

  // Handle Autosave checkmark animation
  useEffect(() => {
    if (isSaving) {
      setShowSavedCheck(false);
    } else if (squad) {
      setShowSavedCheck(true);
      const timer = setTimeout(() => {
        setShowSavedCheck(false);
      }, 2500);
      return () => clearTimeout(timer);
    }
  }, [isSaving, squad]);

  // Handle Chemistry feedback tracking
  const prevChemRef = useRef<number>(0);
  useEffect(() => {
    const prevChem = prevChemRef.current;
    const currChem = squadStats.chemistry;
    
    // Ignore initial mount check when previous chemistry is 0
    if (prevChem !== currChem && prevChem > 0 && currChem > 0) {
      const diff = currChem - prevChem;
      setChemChange({ diff, key: Math.random() });
    }
    prevChemRef.current = currChem;
  }, [squadStats.chemistry]);

  // Drawer grouping sections (Sticky header-capable)
  const drawerSections = useMemo(() => {
    if (!activeSlot) return { recommended: [], equippedElsewhere: [], available: [], identityBlocked: [] };

    const targetPreferred = SLOT_TO_POSITION_MAP[activeSlot];

    const filtered = userCards.filter((uc) => {
      if (!uc.card) return false;
      const query = selectorSearch.toLowerCase();
      return (
        uc.card.name.toLowerCase().includes(query) ||
        uc.card.collection.toLowerCase().includes(query)
      );
    });

    const recommended: UserCard[] = [];
    const equippedElsewhere: Array<UserCard & { currentSlot: string }> = [];
    const available: UserCard[] = [];
    // Cards whose Ball character identity is already in the lineup (different instance)
    const identityBlocked: UserCard[] = [];

    for (const uc of filtered) {
      if (!uc.card) continue;

      // Find if this exact instance is equipped elsewhere in the active lineup
      const currentSlot = Object.keys(squad || {}).find(
        (key) => key !== activeSlot && squad?.[key as keyof Squad] === uc.id
      );

      if (currentSlot) {
        equippedElsewhere.push({ ...uc, currentSlot });
      } else if (isBallIdentityAlreadyUsed(squad ?? null, activeSlot, uc, userCards)) {
        // Same character identity already occupies another slot (different inventory instance)
        identityBlocked.push(uc);
      } else if (uc.card.position.toLowerCase() === targetPreferred) {
        recommended.push(uc);
      } else {
        // Exclude cards currently in the active slot from "available"
        if (squad?.[activeSlot] !== uc.id) {
          available.push(uc);
        }
      }
    }

    const sortByPower = (arr: UserCard[]) => [...arr].sort((a, b) => (b.card?.power || 0) - (a.card?.power || 0));

    return {
      recommended: sortByPower(recommended),
      equippedElsewhere: equippedElsewhere.sort((a, b) => (b.card?.power || 0) - (a.card?.power || 0)),
      available: sortByPower(available),
      identityBlocked: sortByPower(identityBlocked),
    };
  }, [activeSlot, userCards, squad, selectorSearch]);

  // Empty slot suggestions generator
  const getSlotSuggestions = (slotId: PositionSlot) => {
    if (squad?.[slotId]) return null; // Slot already occupied

    const targetPreferred = SLOT_TO_POSITION_MAP[slotId];
    
    // Find owned unequipped cards matching position
    const candidates = userCards.filter((uc) => {
      if (!uc.card || uc.card.position.toLowerCase() !== targetPreferred) return false;
      
      // 1. Skip if this exact instance is already equipped in another slot
      const isEquippedElsewhere = Object.values(squad || {}).some(equippedId => equippedId === uc.id);
      if (isEquippedElsewhere) return false;

      // 2. Skip if the same Ball character identity is already in the lineup
      //    (handles players who own 3x Rajamanikyam — only 1 can be in squad)
      if (isBallIdentityAlreadyUsed(squad ?? null, slotId, uc, userCards)) return false;

      return true;
    });

    if (candidates.length === 0) return null;

    // Take highest power candidate
    const sorted = [...candidates].sort((a, b) => (b.card?.power || 0) - (a.card?.power || 0));
    return sorted[0];
  };

  // Direct equip trigger for empty slot suggestions
  const handleSelectCardDirectly = async (slotId: PositionSlot, userCardId: string) => {
    if (!squad) return;

    // Guard: run full validation (ownership + instance duplicate + identity duplicate)
    // This ensures quick-equip badges are subject to the same fairness rules as the drawer
    const validation = validateSquadAssignment(squad, userCardId, slotId, userCards);
    if (!validation.isValid) {
      showToast(validation.error || 'Cannot equip: squad validation failed.', 'error');
      return;
    }

    const updates = { ...squad };
    const prevCardId = squad[slotId];
    updates[slotId] = userCardId;

    const newPower = calculateTotalPower(updates, userCards);
    const savePayload: SquadUpdate = {
      gk: updates.gk || null,
      lb: updates.lb || null,
      cb1: updates.cb1 || null,
      cb2: updates.cb2 || null,
      rb: updates.rb || null,
      dmf: updates.dmf || null,
      cmf1: updates.cmf1 || null,
      cmf2: updates.cmf2 || null,
      lwf: updates.lwf || null,
      cf: updates.cf || null,
      rwf: updates.rwf || null,
      total_power: newPower,
    };

    try {
      await saveSquad({ squadId: squad.id, updates: savePayload });

      // Update equipped status of cards
      await updateUserCardMutation.mutateAsync({
        userCardId,
        updates: { equipped: true },
      });

      if (prevCardId) {
        await updateUserCardMutation.mutateAsync({
          userCardId: prevCardId,
          updates: { equipped: false },
        });
      }

      const cardName = userCards.find(c => c.id === userCardId)?.card?.name || '';
      showToast(`Equipped ${cardName} instantly from recommendations!`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to equip recommended card.', 'error');
    }
  };

  // Quick Swap logic
  const handleQuickSwap = async (source: PositionSlot, target: PositionSlot) => {
    if (!squad) return;

    const updates = { ...squad };
    const sourceCardId = squad[source];
    const targetCardId = squad[target];

    // Swap position coordinates
    updates[source] = targetCardId;
    updates[target] = sourceCardId;

    const newPower = calculateTotalPower(updates, userCards);
    const savePayload: SquadUpdate = {
      gk: updates.gk || null,
      lb: updates.lb || null,
      cb1: updates.cb1 || null,
      cb2: updates.cb2 || null,
      rb: updates.rb || null,
      dmf: updates.dmf || null,
      cmf1: updates.cmf1 || null,
      cmf2: updates.cmf2 || null,
      lwf: updates.lwf || null,
      cf: updates.cf || null,
      rwf: updates.rwf || null,
      total_power: newPower,
    };

    try {
      await saveSquad({ squadId: squad.id, updates: savePayload });
      
      const sourceName = userCards.find(c => c.id === sourceCardId)?.card?.name || source.toUpperCase();
      const targetName = userCards.find(c => c.id === targetCardId)?.card?.name || target.toUpperCase();
      
      if (sourceCardId && targetCardId) {
        showToast(`Swapped layout positions between ${sourceName} and ${targetName}!`, 'success');
      } else if (sourceCardId) {
        showToast(`Moved ${sourceName} to ${target.toUpperCase()} slot.`, 'success');
      } else if (targetCardId) {
        showToast(`Moved ${targetName} to ${source.toUpperCase()} slot.`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to complete quick swap.', 'error');
    } finally {
      setSwapSourceSlot(null);
    }
  };

  // Selector card click handler (supporting instant drawer swaps)
  const handleSelectFromDrawer = async (userCardId: string) => {
    if (!activeSlot) return;

    // Check if player is equipped in another slot
    const currentSlot = Object.keys(squad || {}).find(
      (key) => key !== activeSlot && squad?.[key as keyof Squad] === userCardId
    );

    if (currentSlot) {
      // Perform instant swap directly from the selection drawer!
      await handleQuickSwap(activeSlot, currentSlot as PositionSlot);
      setActiveSlot(null);
      return;
    }

    // Normal assignment
    await handleSelectCard(userCardId);
  };

  // Master card assignment handler
  const handleSelectCard = async (userCardId: string | null) => {
    if (!squad || !activeSlot) return;

    const updates: Partial<Squad> = { ...squad };
    const prevCardId = squad[activeSlot];

    if (userCardId === null) {
      // Clear position assignment
      updates[activeSlot] = null;
      
      const newPower = calculateTotalPower(updates, userCards);
      const savePayload: SquadUpdate = {
        gk: updates.gk || null,
        lb: updates.lb || null,
        cb1: updates.cb1 || null,
        cb2: updates.cb2 || null,
        rb: updates.rb || null,
        dmf: updates.dmf || null,
        cmf1: updates.cmf1 || null,
        cmf2: updates.cmf2 || null,
        lwf: updates.lwf || null,
        cf: updates.cf || null,
        rwf: updates.rwf || null,
        total_power: newPower,
      };

      try {
        await saveSquad({ squadId: squad.id, updates: savePayload });
        
        if (prevCardId) {
          await updateUserCardMutation.mutateAsync({
            userCardId: prevCardId,
            updates: { equipped: false },
          });
        }
        showToast(`Cleared slot ${activeSlot.toUpperCase()}.`, 'success');
      } catch (err: any) {
        showToast(err.message || 'Failed to update squad.', 'error');
      } finally {
        setActiveSlot(null);
        setSelectorSearch('');
      }
      return;
    }

    // Validate
    const validation = validateSquadAssignment(squad, userCardId, activeSlot, userCards);
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid squad assignment.', 'error');
      return;
    }

    updates[activeSlot] = userCardId;
    const newPower = calculateTotalPower(updates, userCards);
    const savePayload: SquadUpdate = {
      gk: updates.gk || null,
      lb: updates.lb || null,
      cb1: updates.cb1 || null,
      cb2: updates.cb2 || null,
      rb: updates.rb || null,
      dmf: updates.dmf || null,
      cmf1: updates.cmf1 || null,
      cmf2: updates.cmf2 || null,
      lwf: updates.lwf || null,
      cf: updates.cf || null,
      rwf: updates.rwf || null,
      total_power: newPower,
    };

    try {
      await saveSquad({ squadId: squad.id, updates: savePayload });

      await updateUserCardMutation.mutateAsync({
        userCardId,
        updates: { equipped: true },
      });

      if (prevCardId && prevCardId !== userCardId) {
        await updateUserCardMutation.mutateAsync({
          userCardId: prevCardId,
          updates: { equipped: false },
        });
      }

      if (validation.isRecommendationMatch) {
        showToast(`Equipped ${userCards.find(c => c.id === userCardId)?.card?.name} in preferred role! (+9 Chemistry)`, 'success');
      } else {
        showToast(`Equipped player in ${activeSlot.toUpperCase()} slot.`, 'success');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to save lineup.', 'error');
    } finally {
      setActiveSlot(null);
      setSelectorSearch('');
    }
  };

  const handleFormationClick = () => {
    showToast('Formation is locked to 4-3-3 to match relational DB columns (gk, lb, cb1, cb2, rb, dmf, cmf1, cmf2, lwf, cf, rwf) in Stage 7D.', 'info');
  };

  const handleSlotClick = (slotId: PositionSlot) => {
    // If not in swap mode, or tapping same slot: toggle select for swap source
    if (swapSourceSlot === null) {
      if (squad?.[slotId]) {
        // Occupied: start swap source selection
        setSwapSourceSlot(slotId);
        showToast(`Selected ${slotId.toUpperCase()}. Tap another position to Swap/Move, or tap again to change player.`, 'info');
      } else {
        // Empty: directly open selection drawer
        setActiveSlot(slotId);
      }
    } else {
      if (swapSourceSlot === slotId) {
        // Clicked same slot: cancel swap source and open drawer
        setSwapSourceSlot(null);
        setActiveSlot(slotId);
      } else {
        // Clicked different slot: complete swap
        handleQuickSwap(swapSourceSlot, slotId);
      }
    }
  };

  const getRarityGlow = (rarity?: string) => {
    switch (rarity) {
      case 'legend':
        return 'border-amber-500 bg-amber-950/30 text-amber-400 shadow-rarity-legend';
      case 'black':
        return 'border-slate-600 bg-slate-900 text-slate-200 shadow-md';
      case 'gold':
        return 'border-yellow-500 bg-yellow-950/25 text-yellow-400 shadow-rarity-gold';
      case 'silver':
        return 'border-slate-500 bg-slate-900/80 text-slate-300';
      case 'bronze':
        return 'border-amber-800 bg-amber-950/20 text-amber-600';
      default:
        return 'border-slate-800 bg-slate-900/60 text-slate-400';
    }
  };

  if (isLoading) {
    return (
      <PageContainer className="flex items-center justify-center bg-radial-pitch">
        <div className="flex flex-col items-center gap-3">
          <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
          <span className="text-xs font-black text-slate-400 uppercase tracking-widest">
            Loading Pitch Lineups...
          </span>
        </div>
      </PageContainer>
    );
  }

  return (
    <PageContainer className="bg-radial-pitch flex flex-col gap-4 select-none pb-[calc(1rem+env(safe-area-inset-bottom))]">
      {/* 1. Dynamic Header */}
      <div className="flex justify-between items-center select-none">
        <div className="flex flex-col gap-0.5">
          <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
            Tactical Pitch
            {swapSourceSlot && (
              <span className="px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-700 text-cyan-400 text-[8px] animate-pulse">
                Swap Mode: {swapSourceSlot.toUpperCase()}
              </span>
            )}
          </span>
          <h1 className="text-2xl font-black text-white uppercase tracking-tight">
            Squad Builder
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {/* Autosave sync status */}
          <div className="text-[9px] font-black uppercase tracking-wider h-6 flex items-center px-2 bg-slate-950/40 border border-slate-900 rounded-lg">
            {isSaving ? (
              <span className="flex items-center gap-1 text-amber-500 animate-pulse">
                <span className="w-1 h-1 rounded-full bg-amber-500 animate-ping" />
                Saving...
              </span>
            ) : showSavedCheck ? (
              <span className="text-emerald-400">
                Saved ✓
              </span>
            ) : (
              <span className="text-slate-500">
                Synced
              </span>
            )}
          </div>

          <button
            onClick={handleFormationClick}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/60 border border-slate-900 text-xs font-bold text-slate-300 hover:text-emerald-400 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            4-3-3
          </button>
        </div>
      </div>

      {/* 2. Future Preset Selector (Preview UI) */}
      <div className="flex gap-2 bg-slate-950/40 border border-slate-900/50 p-2 rounded-xl items-center select-none overflow-x-auto scrollbar-none">
        <span className="text-[8px] font-black uppercase text-slate-500 tracking-widest pl-1 whitespace-nowrap">
          Squad Presets:
        </span>
        {['Attack Squad', 'Legend Squad', 'Meme Squad'].map((pName) => (
          <button
            key={pName}
            disabled
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/40 border border-slate-850 text-[8.5px] font-black uppercase text-slate-500 cursor-not-allowed opacity-60 whitespace-nowrap"
            title="Lineup presets will unlock via future progression rewards"
          >
            <span className="w-1 h-1 rounded-full bg-slate-700" />
            {pName}
          </button>
        ))}
      </div>

      {/* 3. Chemistry & Roster Summary */}
      <div className="bg-slate-950/50 border border-slate-800/80 backdrop-blur-md rounded-2xl p-4 shadow-xl grid grid-cols-3 gap-2 relative select-none">
        <div className="flex flex-col gap-0.5 items-center text-center border-r border-slate-900">
          <span className="text-[8px] uppercase font-black text-slate-400 tracking-wider">
            Squad Rating
          </span>
          <span className="text-lg font-black text-emerald-400 font-mono">
            {animatedOvr} <span className="text-[10px] font-bold">OVR</span>
          </span>
        </div>
        <div className="flex flex-col gap-0.5 items-center text-center border-r border-slate-900 relative">
          <span className="text-[8px] uppercase font-black text-slate-400 tracking-wider">
            Team Chemistry
          </span>
          <div className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-current animate-pulse" />
            <span className="text-lg font-black text-amber-500 font-mono">
              {squadStats.chemistry} <span className="text-[10px] font-bold">/ 100</span>
            </span>
          </div>
          {/* Floating chemistry feedback animation */}
          {chemChange && (
            <span
              key={chemChange.key}
              className={`absolute -top-6 left-1/2 -translate-x-1/2 text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded shadow-lg animate-float-fade z-30 ${
                chemChange.diff > 0
                  ? 'bg-emerald-950 border border-emerald-500 text-emerald-400'
                  : 'bg-rose-950 border border-rose-500 text-rose-400'
              }`}
            >
              {chemChange.diff > 0 ? `+${chemChange.diff}` : chemChange.diff} Chem
            </span>
          )}
        </div>
        <div className="flex flex-col gap-0.5 items-center text-center">
          <span className="text-[8px] uppercase font-black text-slate-400 tracking-wider">
            Equipped Cards
          </span>
          <span className="text-lg font-black text-white font-mono">
            {squadStats.count} <span className="text-[10px] text-slate-400">/ 11</span>
          </span>
        </div>
      </div>

      {/* 4. Stylized Football Pitch Layout Container */}
      <div className="flex-1 bg-gradient-to-b from-emerald-950/40 to-slate-950/80 border border-emerald-900/30 rounded-3xl p-4 shadow-2xl relative overflow-hidden flex flex-col justify-between min-h-[460px]">
        {/* Pitch Tactical Line Art Overlays */}
        <div className="absolute inset-x-5 top-0 bottom-1/2 border-b-2 border-emerald-500/10 flex items-end justify-center pointer-events-none">
          <div className="w-24 h-24 rounded-full border-2 border-emerald-500/10 translate-y-12" />
        </div>
        <div className="absolute top-5 left-1/2 -translate-x-1/2 w-48 h-20 border-x-2 border-b-2 border-emerald-500/10 pointer-events-none" />
        <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-48 h-20 border-x-2 border-t-2 border-emerald-500/10 pointer-events-none" />

        {/* Squad Empty State overlay (non-intrusive) */}
        {squadStats.count === 0 && (
          <div className="absolute inset-0 bg-slate-950/30 backdrop-blur-[1px] flex flex-col items-center justify-center text-center p-6 z-20 pointer-events-none select-none animate-pulse-slow">
            <div className="p-4 rounded-full bg-slate-900/80 border border-slate-800 text-slate-500 mb-3">
              <Users className="w-8 h-8" />
            </div>
            <h3 className="text-sm font-black text-white uppercase tracking-tight">Build your starting XI</h3>
            <p className="text-[8.5px] text-slate-450 uppercase tracking-widest mt-1 max-w-[200px] leading-relaxed">
              Tap any empty slot on the tactical pitch to assign roster balls from your collection vault.
            </p>
          </div>
        )}

        {/* 11 position slots in 4-3-3 layout rows */}
        <div className="flex flex-col justify-between gap-4 z-10 w-full h-full my-auto">
          {SQUAD_LAYOUT.map((row) => (
            <div key={row.rowName} className="grid grid-cols-12 gap-1 w-full justify-items-center">
              {row.slots.map((slot) => {
                const assignedUserCard = userCards.find((uc) => uc.id === squad?.[slot.id]);
                const card = assignedUserCard?.card;
                const isRecommendedMatch =
                  card && card.position.toLowerCase() === SLOT_TO_POSITION_MAP[slot.id];

                // Active highlights
                const isSwapSource = swapSourceSlot === slot.id;
                const isDrawerTarget = activeSlot === slot.id;

                const suggestedCard = getSlotSuggestions(slot.id);

                return (
                  <div
                    key={slot.id}
                    className={`${
                      row.slots.length === 3
                        ? 'col-span-4'
                        : row.slots.length === 4
                        ? 'col-span-3'
                        : 'col-span-12'
                    } flex flex-col items-center justify-center`}
                  >
                    {/* Compact Interactive Slot Circle */}
                    <button
                      type="button"
                      onClick={() => handleSlotClick(slot.id)}
                      aria-label={`${slot.label} slot. ${card ? `Occupied by ${card.name}, Power ${card.power}` : 'Empty position. Tap to assign a card.'}`}
                      className={`relative w-[52px] h-[52px] rounded-full border-2 flex flex-col items-center justify-center active:scale-95 hover:scale-[1.03] transition-all duration-200 select-none shadow-md overflow-hidden outline-none ${
                        isSwapSource
                          ? 'ring-4 ring-cyan-400 ring-offset-2 ring-offset-slate-950 border-cyan-400 animate-pulse'
                          : isDrawerTarget
                          ? 'ring-4 ring-yellow-400 ring-offset-2 ring-offset-slate-950 border-yellow-400 animate-pulse'
                          : getRarityGlow(card?.rarity)
                      }`}
                    >
                      {card ? (
                        <>
                          <BallImage
                            name={card.name}
                            imagePath={card.image_url ?? card.image ?? card.image_path ?? '/assets/cards/placeholder.png'}
                            rarity={card.rarity}
                            className="w-8 h-8 object-contain"
                          />
                          <div className="absolute -top-0.5 -right-0.5 bg-slate-950 border border-slate-900 text-emerald-400 text-[9px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center font-mono">
                            {card.power}
                          </div>
                        </>
                      ) : (
                        <Plus className="w-4.5 h-4.5 text-slate-500 opacity-60" />
                      )}
                    </button>
                    
                    {/* Player/Slot Label */}
                    <span className="text-[9px] font-black text-white mt-1 truncate max-w-[65px] text-center">
                      {card ? card.name : slot.label}
                    </span>
                    
                    {/* Recommendation Tag overlay */}
                    {card && (
                      <div className="flex items-center gap-0.5 mt-0.5">
                        <span className="text-[7.5px] font-bold text-slate-400 uppercase leading-none">
                          {slot.label}
                        </span>
                        {isRecommendedMatch ? (
                          <span className="text-[7px] text-emerald-450 font-black leading-none" title="Matching role recommendation!">(REC)</span>
                        ) : (
                          <span className="text-[7px] text-amber-500 font-black leading-none" title={`Preferred Role: ${card.position.toUpperCase()}`}>
                            ({card.position.toUpperCase()})
                          </span>
                        )}
                      </div>
                    )}

                    {/* Empty Slot 1-Click Suggestion Badge */}
                    {!card && suggestedCard && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation(); // Avoid triggering slot clicks
                          handleSelectCardDirectly(slot.id, suggestedCard.id);
                        }}
                        className="mt-1 px-1 py-0.5 rounded bg-slate-950/80 border border-emerald-500/20 hover:border-emerald-500/50 text-[7px] text-emerald-400 font-black uppercase active:scale-95 transition-all select-none leading-none animate-pulse-slow max-w-[65px] truncate"
                        title={`Quick-equip recommended ${suggestedCard.card?.name}`}
                      >
                        + {suggestedCard.card?.name}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* 5. Safety Info Notice */}
      <div className="flex items-center gap-2 bg-slate-950/60 border border-slate-900 p-2.5 rounded-xl text-[10px] text-slate-450 select-none">
        <ShieldAlert className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
        <span>Tap an equipped player, then tap another slot to swap instantly. Tap suggestions to quick-equip.</span>
      </div>

      {/* 6. bottom Sheet Roster Selector Drawer */}
      {activeSlot && (
        <div className="fixed inset-0 z-50 flex items-end justify-center select-none">
          {/* Backdrop overlay */}
          <div
            className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity"
            onClick={() => {
              setActiveSlot(null);
              setSelectorSearch('');
            }}
          />

          {/* Drawer container */}
          <div className="relative w-full max-w-[480px] bg-slate-950 border-t border-slate-900 rounded-t-3xl p-5 flex flex-col gap-3 shadow-2xl max-h-[75vh] z-10 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            {/* Sticky Header Wrapper */}
            <div className="flex flex-col gap-3 pb-2 border-b border-slate-900">
              <div className="flex justify-between items-center">
                <div className="flex flex-col">
                  <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none">
                    Roster Vault Selector
                  </span>
                  <span className="text-xs font-black text-white uppercase tracking-wider mt-0.5">
                    Select player for {activeSlot.toUpperCase()} slot
                  </span>
                </div>
                <button
                  onClick={() => {
                    setActiveSlot(null);
                    setSelectorSearch('');
                  }}
                  className="p-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 active:scale-90 transition-transform cursor-pointer outline-none"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Clear position slot option */}
              {squad?.[activeSlot] && (
                <button
                  onClick={() => handleSelectCard(null)}
                  className="w-full py-2.5 rounded-xl border border-rose-900/30 bg-rose-950/10 hover:bg-rose-900/20 text-rose-400 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-1.5 transition-colors outline-none"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Assignment
                </button>
              )}

              {/* Sticky Search Box */}
              <div className="relative w-full">
                <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  value={selectorSearch}
                  onChange={(e) => setSelectorSearch(e.target.value)}
                  placeholder="Search vault cards..."
                  className="w-full h-9 pl-9 pr-4 bg-slate-900 border border-slate-850 rounded-xl text-xs font-bold text-white placeholder-slate-500 outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            {/* Scrollable drawer list */}
            <div className="flex-1 overflow-y-auto scrollbar-none pb-2 flex flex-col gap-4">
              
              {/* Group A: Recommended (BEST FIT) */}
              {drawerSections.recommended.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-emerald-400" />
                    Recommended (Best Fit - {drawerSections.recommended.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {drawerSections.recommended.map((uc) => {
                      const card = uc.card!;
                      return (
                        <button
                          key={uc.id}
                          onClick={() => handleSelectFromDrawer(uc.id)}
                          className="relative flex flex-col p-3 rounded-xl border text-left outline-none transition-all bg-emerald-950/15 hover:bg-emerald-950/25 border-emerald-500/30 hover:border-emerald-500/80 active:scale-[0.98] shadow-sm shadow-emerald-950/20"
                        >
                          <div className="flex justify-between items-start gap-1.5 w-full">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[9.5px] font-black text-white uppercase truncate max-w-[100px]">
                                {card.name}
                              </span>
                              <span className="text-[8px] font-bold uppercase text-slate-400">
                                OVR: <span className="text-emerald-400 font-mono font-black">{card.power}</span>
                              </span>
                            </div>
                            <span className="text-[6.5px] font-black uppercase bg-emerald-500 text-slate-950 px-1 py-0.5 rounded leading-none shadow-sm shadow-emerald-400/20 animate-pulse">
                              Best Fit
                            </span>
                          </div>

                          <div className="flex justify-between items-center mt-3 border-t border-emerald-900/30 pt-2 w-full">
                            <span className="text-[8.5px] font-black text-emerald-400 uppercase leading-none">
                              {card.position.toUpperCase()}
                            </span>
                            <span className="text-[7.5px] font-black uppercase text-slate-350 bg-slate-950/40 px-1.5 py-0.5 rounded leading-none">
                              Equip
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Group B: Equipped Elsewhere */}
              {drawerSections.equippedElsewhere.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest">
                    Active In Lineup (Click to Swap - {drawerSections.equippedElsewhere.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {drawerSections.equippedElsewhere.map((uc) => {
                      const card = uc.card!;
                      return (
                        <button
                          key={uc.id}
                          onClick={() => handleSelectFromDrawer(uc.id)}
                          className="relative flex flex-col p-3 rounded-xl border border-slate-850 hover:border-amber-500/40 bg-slate-900/40 hover:bg-slate-900/70 text-left outline-none transition-all active:scale-[0.98]"
                        >
                          <div className="flex justify-between items-start gap-1.5 w-full">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[9.5px] font-black text-white uppercase truncate max-w-[100px]">
                                {card.name}
                              </span>
                              <span className="text-[8px] font-bold uppercase text-slate-450">
                                OVR: <span className="text-slate-300 font-mono font-black">{card.power}</span>
                              </span>
                            </div>
                            <span className="text-[7px] font-black uppercase bg-amber-955/30 text-amber-400 border border-amber-900/40 px-1 py-0.5 rounded leading-none">
                              IN: {uc.currentSlot.toUpperCase()}
                            </span>
                          </div>

                          <div className="flex justify-between items-center mt-3 border-t border-slate-950/60 pt-2 w-full">
                            <span className="text-[8.5px] font-black text-slate-400 uppercase leading-none">
                              {card.position.toUpperCase()}
                            </span>
                            <span className="text-[7.5px] font-black uppercase text-amber-550 leading-none">
                              Swap
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Group C: Available Balls */}
              {drawerSections.available.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">
                    Available Vault Cards ({drawerSections.available.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {drawerSections.available.map((uc) => {
                      const card = uc.card!;
                      return (
                        <button
                          key={uc.id}
                          onClick={() => handleSelectFromDrawer(uc.id)}
                          className="relative flex flex-col p-3 rounded-xl border border-slate-900 hover:border-slate-800 bg-slate-900/60 hover:bg-slate-900 text-left outline-none transition-all active:scale-[0.98]"
                        >
                          <div className="flex justify-between items-start gap-1.5 w-full">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[9.5px] font-black text-white uppercase truncate max-w-[110px]">
                                {card.name}
                              </span>
                              <span className="text-[8px] font-bold uppercase text-slate-450">
                                OVR: <span className="text-emerald-400/80 font-mono font-black">{card.power}</span>
                              </span>
                            </div>
                          </div>

                          <div className="flex justify-between items-center mt-3 border-t border-slate-950/65 pt-2 w-full">
                            <span className="text-[8.5px] font-black text-slate-450 uppercase leading-none">
                              {card.position.toUpperCase()}
                            </span>
                            <span className="text-[7.5px] font-black uppercase text-slate-450 bg-slate-950/50 px-1.5 py-0.5 rounded leading-none">
                              Select
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Group D: Identity Blocked — same character already in squad */}
              {drawerSections.identityBlocked.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[8px] font-black text-rose-400/70 uppercase tracking-widest flex items-center gap-1">
                    <ShieldAlert className="w-3 h-3" />
                    Already In Squad — Duplicate Identity ({drawerSections.identityBlocked.length})
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {drawerSections.identityBlocked.map((uc) => {
                      const card = uc.card!;
                      return (
                        <div
                          key={uc.id}
                          title={`${card.name} is already assigned to this squad. Each Ball character can only appear once.`}
                          className="relative flex flex-col p-3 rounded-xl border border-slate-900/60 bg-slate-950/40 text-left opacity-45 cursor-not-allowed select-none"
                        >
                          <div className="flex justify-between items-start gap-1.5 w-full">
                            <div className="flex flex-col gap-0.5">
                              <span className="text-[9.5px] font-black text-slate-400 uppercase truncate max-w-[100px]">
                                {card.name}
                              </span>
                              <span className="text-[8px] font-bold uppercase text-slate-500">
                                OVR: <span className="text-slate-500 font-mono font-black">{card.power}</span>
                              </span>
                            </div>
                            <span className="text-[6.5px] font-black uppercase bg-rose-950/60 text-rose-400/80 border border-rose-900/40 px-1 py-0.5 rounded leading-none whitespace-nowrap">
                              In Squad
                            </span>
                          </div>

                          <div className="flex justify-between items-center mt-3 border-t border-slate-900/40 pt-2 w-full">
                            <span className="text-[8.5px] font-black text-slate-500 uppercase leading-none">
                              {card.position.toUpperCase()}
                            </span>
                            <span className="text-[7px] font-black uppercase text-rose-400/60 leading-none">
                              Ball already assigned
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Empty state inside selector drawer */}
              {drawerSections.recommended.length === 0 &&
               drawerSections.equippedElsewhere.length === 0 &&
               drawerSections.available.length === 0 &&
               drawerSections.identityBlocked.length === 0 && (
                <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                  <Users className="w-8 h-8 text-slate-700" />
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    No matching vault cards found
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </PageContainer>
  );
};

export default SquadPage;
