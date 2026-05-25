import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Edit2, Ban, CheckCircle, Database } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { ROUTES } from '@/constants';
import { cardsService } from '@/services/cards/cardsService';
import { BallCard } from '@/components/ball/BallCard';
import { LoadingSpinner } from '@/components/ui/Loading';
import { useUiStore } from '@/stores/useUiStore';
import type { Card } from '@/types';

const isDev = import.meta.env.DEV;

export const AdminCardList: React.FC = () => {
  const showToast = useUiStore((state) => state.showToast);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState('');
  const [filterRarity, setFilterRarity] = useState('all');
  const [filterPosition, setFilterPosition] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');

  // Mount Diagnostic Log
  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Admin catalog mounted');
    }
    fetchCards();
  }, []);

  // Fetch cards loader
  const fetchCards = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await cardsService.fetchCards();
      
      if (res.error) {
        throw new Error(res.error.message || 'Failed to fetch cards');
      }

      setCards(res.data || []);
      
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Hybrid card catalog loaded');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load card catalog.');
      showToast(err.message || 'Failed to load card catalog.', 'error');
    } finally {
      setLoading(false);
    }
  };

  // Safe Debounce for Catalog Search Input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchQuery(searchQuery);
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Catalog search updated');
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Filters Applied Diagnostic Log
  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Catalog filters applied');
    }
  }, [filterRarity, filterPosition, filterStatus]);

  // Compute Filtered and Sorted list
  const filteredCards = useMemo(() => {
    return cards.filter((card) => {
      // 1. Search Query (Name or Slug)
      const q = debouncedSearchQuery.trim().toLowerCase();
      if (q) {
        const nameMatch = card.name.toLowerCase().includes(q);
        const slugMatch = card.slug.toLowerCase().includes(q);
        if (!nameMatch && !slugMatch) return false;
      }

      // 2. Rarity filter
      if (filterRarity !== 'all' && card.rarity.toLowerCase() !== filterRarity.toLowerCase()) {
        return false;
      }

      // 3. Position filter
      if (filterPosition !== 'all' && card.position.toLowerCase() !== filterPosition.toLowerCase()) {
        return false;
      }

      // 4. Status filter (ACTIVE / DISABLED)
      if (filterStatus !== 'all') {
        const isActive = card.is_active !== false; // defaults to active/true
        if (filterStatus === 'active' && !isActive) return false;
        if (filterStatus === 'inactive' && isActive) return false;
      }

      return true;
    });
  }, [cards, debouncedSearchQuery, filterRarity, filterPosition, filterStatus]);

  const handleEditCard = (slug: string) => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Card management action triggered');
    }
    navigate(`/admin/cards/${slug}/edit`);
  };

  const handleToggleActiveCard = async (card: Card) => {
    const currentActive = card.is_active !== false;
    const confirmMessage = currentActive
      ? `Are you sure you want to disable "${card.name}"? Disabled cards will be hidden from gacha recruit pools.`
      : `Are you sure you want to enable "${card.name}"?`;

    if (!window.confirm(confirmMessage)) return;

    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Card management action triggered');
    }

    try {
      const res = await cardsService.updateCard(card.slug, { is_active: !currentActive });
      if (res.error) throw new Error(res.error.message || 'Failed to update status');

      queryClient.invalidateQueries({ queryKey: ['cards'] });

      if (isDev) {
        if (currentActive) {
          console.log('[DEV-DIAGNOSTIC] Card disabled');
        } else {
          console.log('[DEV-DIAGNOSTIC] Card enabled');
        }
        console.log('[DEV-DIAGNOSTIC] Hybrid runtime visibility updated');
        console.log('[DEV-DIAGNOSTIC] Optimistic state synchronized');
      }

      showToast(`"${card.name}" has been ${!currentActive ? 'enabled' : 'disabled'} successfully.`, 'success');
      fetchCards();
    } catch (err: any) {
      showToast(err.message || 'Failed to toggle status.', 'error');
    }
  };

  const rarities = ['all', 'white', 'bronze', 'silver', 'gold', 'black', 'legend'];
  const positions = ['all', 'gk', 'cb', 'lb', 'rb', 'dmf', 'cmf', 'amf', 'lwf', 'rwf', 'cf'];

  return (
    <div className="flex flex-col gap-5 page-fade-in max-w-full pb-10">
      {/* Top Header section */}
      <div className="flex items-center justify-between gap-4">
        <div className="flex flex-col">
          <span className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-indigo-400">
            Card Administration
          </span>
          <h2 className="text-xs font-black text-slate-100 uppercase tracking-tight">
            Master Catalog Registry
          </h2>
        </div>
        <Link 
          to={ROUTES.ADMIN_CARD_CREATE}
          className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 border border-indigo-500/30 text-[10px] font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5 active:scale-95 transition-all select-none shrink-0"
        >
          <Plus size={14} />
          <span>New Card</span>
        </Link>
      </div>

      {/* Search & Filters Panel */}
      <div className="p-3.5 rounded-xl border border-slate-900 bg-slate-950/60 flex flex-col gap-3">
        {/* Search Input bar */}
        <div className="relative">
          <span className="absolute inset-y-0 left-3 flex items-center text-slate-500">
            <Search size={14} />
          </span>
          <input
            type="text"
            placeholder="Search by card name or slug..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-4 rounded-lg border border-slate-900 bg-slate-950 text-xs text-slate-100 placeholder-slate-600 outline-none focus:border-indigo-500/50 transition-colors font-semibold"
          />
        </div>

        {/* Filter selects row */}
        <div className="grid grid-cols-3 gap-2">
          {/* Rarity selector */}
          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-mono font-extrabold uppercase tracking-wider text-slate-500 px-0.5">
              Rarity
            </label>
            <select
              value={filterRarity}
              onChange={(e) => setFilterRarity(e.target.value)}
              className="w-full h-8 rounded-lg border border-slate-900 bg-slate-950 px-2 text-[10px] font-bold text-slate-300 outline-none uppercase font-mono"
            >
              {rarities.map((r) => (
                <option key={r} value={r}>
                  {r === 'all' ? 'All Rarities' : r}
                </option>
              ))}
            </select>
          </div>

          {/* Position selector */}
          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-mono font-extrabold uppercase tracking-wider text-slate-500 px-0.5">
              Position
            </label>
            <select
              value={filterPosition}
              onChange={(e) => setFilterPosition(e.target.value)}
              className="w-full h-8 rounded-lg border border-slate-900 bg-slate-950 px-2 text-[10px] font-bold text-slate-300 outline-none uppercase font-mono"
            >
              {positions.map((p) => (
                <option key={p} value={p}>
                  {p === 'all' ? 'All Positions' : p}
                </option>
              ))}
            </select>
          </div>

          {/* Active status selector */}
          <div className="flex flex-col gap-1">
            <label className="text-[8px] font-mono font-extrabold uppercase tracking-wider text-slate-500 px-0.5">
              Status
            </label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full h-8 rounded-lg border border-slate-900 bg-slate-950 px-2 text-[10px] font-bold text-slate-300 outline-none uppercase font-mono"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Disabled</option>
            </select>
          </div>
        </div>
      </div>

      {/* Catalog Registry Display area */}
      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-3">
          <LoadingSpinner className="text-indigo-400" />
          <span className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-slate-500">
            Querying Master Catalog...
          </span>
        </div>
      ) : error ? (
        <div className="p-10 rounded-xl border border-rose-950/40 bg-rose-955/5 flex flex-col items-center justify-center text-center gap-3">
          <div className="text-rose-400 text-xs font-semibold">{error}</div>
          <button
            onClick={fetchCards}
            className="h-8 px-4 rounded-lg bg-rose-950/40 border border-rose-800/30 text-[9px] font-extrabold uppercase tracking-wider text-rose-300 active:scale-95 transition-all"
          >
            Retry
          </button>
        </div>
      ) : filteredCards.length === 0 ? (
        <div className="p-10 rounded-xl border border-dashed border-slate-900 bg-slate-950 flex flex-col items-center justify-center text-center gap-2">
          <Database size={20} className="text-slate-600 mb-1" />
          <span className="text-[10px] font-mono font-extrabold uppercase tracking-widest text-slate-400">
            No Cards Matched
          </span>
          <p className="text-[9px] text-slate-600 max-w-[200px] mx-auto">
            Try adjusting your search queries or filter categories.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Result counter summary banner */}
          <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-slate-500 px-1">
            Displaying {filteredCards.length} of {cards.length} Registered Collectibles
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 gap-4">
            {filteredCards.map((card) => {
              const isActive = card.is_active !== false;
              
              // Determine if static fallback card or custom db card
              const isStatic = card.image_url && !card.image_url.startsWith('http') && !card.image_url.startsWith('blob:');

              return (
                <div 
                  key={card.id}
                  className={`p-2.5 rounded-xl border flex flex-col gap-2.5 shadow-md hover:border-slate-800 transition-all group ${
                    isActive 
                      ? 'border-slate-900 bg-slate-950/40 backdrop-blur-sm' 
                      : 'border-rose-950/30 bg-rose-955/5 opacity-75'
                  }`}
                >
                  {/* Ball Card Preview container */}
                  <div className="w-full flex items-center justify-center bg-slate-950/20 rounded-lg py-1 relative">
                    <div className={`w-[120px] transition-transform duration-300 group-hover:scale-[1.02] ${
                      !isActive ? 'filter grayscale brightness-75' : ''
                    }`}>
                      <BallCard card={card} mode="full-art" size="md" />
                    </div>
                    {!isActive && (
                      <span className="absolute top-1.5 right-1.5 px-1 py-0.5 rounded bg-rose-950/80 border border-rose-800/40 text-[7px] font-mono font-bold text-rose-350 uppercase select-none tracking-wide">
                        Disabled
                      </span>
                    )}
                  </div>

                  {/* Metadata display drawer */}
                  <div className="flex flex-col gap-1.5 flex-1 min-w-0">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-black text-slate-200 truncate uppercase tracking-tight">
                        {card.name}
                      </span>
                      <span className="text-[7.5px] font-mono text-slate-600 truncate">
                        {card.slug}
                      </span>
                    </div>

                    {/* Status & Origin pill indicators */}
                    <div className="flex flex-wrap gap-1">
                      {/* Active Status Badge */}
                      {isActive ? (
                        <span className="text-[7px] font-mono font-extrabold uppercase bg-emerald-950/40 border border-emerald-900/30 text-emerald-400 px-1 py-0.5 rounded leading-none">
                          Active
                        </span>
                      ) : (
                        <span className="text-[7px] font-mono font-extrabold uppercase bg-rose-955/20 border border-rose-900/30 text-rose-450 px-1 py-0.5 rounded leading-none">
                          Disabled
                        </span>
                      )}

                      {/* Source Origin Badge */}
                      {isStatic ? (
                        <span className="text-[7px] font-mono font-extrabold uppercase bg-amber-955/20 border border-amber-900/20 text-amber-400 px-1 py-0.5 rounded leading-none" title="Static fallback asset">
                          Static
                        </span>
                      ) : (
                        <span className="text-[7px] font-mono font-extrabold uppercase bg-indigo-950/45 border border-indigo-900/30 text-indigo-400 px-1 py-0.5 rounded leading-none" title="Database uploaded asset">
                          Database
                        </span>
                      )}

                      {/* Position Pill */}
                      <span className="text-[7px] font-mono font-extrabold uppercase bg-slate-900 border border-slate-800 text-slate-400 px-1 py-0.5 rounded leading-none">
                        {card.position}
                      </span>

                      {/* Rarity Pill */}
                      <span className="text-[7px] font-mono font-extrabold uppercase bg-slate-900 border border-slate-850 text-slate-450 px-1 py-0.5 rounded leading-none">
                        {card.rarity}
                      </span>

                      {/* Recruit Pool Badges */}
                      {card.hidden_from_recruit === true ? (
                        <span className="text-[7px] font-mono font-extrabold uppercase bg-red-955/20 border border-red-900/30 text-red-400 px-1 py-0.5 rounded leading-none" title="Hidden from all recruit banners">
                          Hidden
                        </span>
                      ) : card.event_only === true ? (
                        <span className="text-[7px] font-mono font-extrabold uppercase bg-yellow-955/20 border border-yellow-800/35 text-yellow-400 px-1 py-0.5 rounded leading-none" title="Event only distribution">
                          Event
                        </span>
                      ) : (
                        <>
                          {card.available_in_standard_pool !== false && (
                            <span className="text-[7px] font-mono font-extrabold uppercase bg-blue-955/20 border border-blue-900/30 text-blue-400 px-1 py-0.5 rounded leading-none" title="Standard recruit pool eligible">
                              Standard
                            </span>
                          )}
                          {card.available_in_starter_pool === true && (
                            <span className="text-[7px] font-mono font-extrabold uppercase bg-teal-955/20 border border-teal-900/30 text-teal-405 px-1 py-0.5 rounded leading-none" title="Starter recruitment onboarding eligible">
                              Starter
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Technical stats breakdown panel */}
                    <div className="grid grid-cols-3 gap-1 text-center font-mono text-[9px] font-bold border-t border-slate-900/40 pt-1.5 mt-0.5 text-slate-500">
                      <div className="bg-slate-950/30 border border-slate-900/50 py-0.5 rounded" title="Overall Power Rating">
                        OVR {card.power}
                      </div>
                      <div className="bg-rose-950/20 border border-rose-900/20 text-rose-450 py-0.5 rounded animate-pulse" title="Attacking Ability">
                        ATT {card.attackingPower}
                      </div>
                      <div className="bg-blue-950/20 border border-blue-900/20 text-blue-450 py-0.5 rounded" title="Defending Ability">
                        DEF {card.defendingPower}
                      </div>
                    </div>
                  </div>

                  {/* Operational Management Actions */}
                  <div className="flex gap-1.5 pt-1.5 border-t border-slate-900/60">
                    <button
                      onClick={() => handleEditCard(card.slug)}
                      className="flex-1 h-7 rounded-lg border border-indigo-950/60 bg-indigo-955/10 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-900/20 font-mono text-[9px] uppercase font-bold flex items-center justify-center gap-1 active:scale-95 transition-all select-none"
                      title="Edit Card properties"
                    >
                      <Edit2 size={10} />
                      <span>Edit</span>
                    </button>
                    <button
                      onClick={() => handleToggleActiveCard(card)}
                      className={`flex-1 h-7 rounded-lg border font-mono text-[9px] uppercase font-bold flex items-center justify-center gap-1 active:scale-95 transition-all select-none ${
                        isActive
                          ? 'border-rose-950/50 bg-rose-955/5 text-rose-450 hover:text-rose-350 hover:bg-rose-900/10'
                          : 'border-emerald-950/50 bg-emerald-955/5 text-emerald-450 hover:text-emerald-350 hover:bg-emerald-900/10'
                      }`}
                      title={isActive ? 'Disable Card (Hide from roster recruits)' : 'Enable Card (Add to roster recruits)'}
                    >
                      {isActive ? (
                        <>
                          <Ban size={10} />
                          <span>Disable</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle size={10} />
                          <span>Enable</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminCardList;
