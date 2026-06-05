import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Upload, Music, Trash2, Save, AlertTriangle } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useUiStore } from '@/stores/useUiStore';
import { cardsService } from '@/services/cards/cardsService';
import { storageService } from '@/services/storage/storageService';
import { BallCard } from '@/components/ball/BallCard';
import { LoadingSpinner } from '@/components/ui/Loading';
import type { Card, CardRarity, CardPosition } from '@/types';
import { audioManager } from '@/utils/audioManager';

const isDev = import.meta.env.DEV;

export const AdminCardEdit: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const showToast = useUiStore((state) => state.showToast);
  const queryClient = useQueryClient();

  // Card Loading States
  const [card, setCard] = useState<Card | null>(null);
  const [loading, setLoading] = useState(true);

  // Form States
  const [name, setName] = useState('');
  const [rarity, setRarity] = useState<CardRarity>('bronze');
  const [position, setPosition] = useState<CardPosition>('cb');
  const [overall, setOverall] = useState<number>(50);
  const [attackingPower, setAttackingPower] = useState<number>(50);
  const [defendingPower, setDefendingPower] = useState<number>(50);
  const [details, setDetails] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [availableInStandard, setAvailableInStandard] = useState(true);
  const [availableInStarter, setAvailableInStarter] = useState(false);
  const [hiddenFromRecruit, setHiddenFromRecruit] = useState(false);
  const [eventOnly, setEventOnly] = useState(false);

  // Asset Upload States
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState(''); // Public database URL
  const [imagePreviewUrl, setImagePreviewUrl] = useState(''); // Local Object URL or existing URL
  const [isImageUploading, setIsImageUploading] = useState(false);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState(''); // Public database URL
  const [audioPreviewUrl, setAudioPreviewUrl] = useState(''); // Local Object URL or existing URL
  const [isAudioUploading, setIsAudioUploading] = useState(false);

  // Form submitting state
  const [isSaving, setIsSaving] = useState(false);

  // Drag and Drop dragover state indicators
  const [isImageDragOver, setIsImageDragOver] = useState(false);
  const [isAudioDragOver, setIsAudioDragOver] = useState(false);

  // Track all generated local Object URLs to clean them up on unmount
  const generatedPreviewUrls = useRef<string[]>([]);

  // Mount Diagnostic Log & Card Fetching
  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Edit card page mounted');
    }

    const loadCardData = async () => {
      try {
        setLoading(true);
        const res = await cardsService.fetchCards();
        
        if (res.error) {
          throw new Error(res.error.message || 'Failed to fetch cards');
        }

        const found = res.data?.find((c) => c.slug === slug);
        if (!found) {
          throw new Error(`Card "${slug}" not found in catalog.`);
        }

        setCard(found);

        // Prefill form inputs
        setName(found.name);
        setRarity(found.rarity);
        setPosition(found.position);
        setOverall(found.power);
        setAttackingPower(found.attackingPower);
        setDefendingPower(found.defendingPower);
        setDetails(found.details || '');
        setIsActive(found.is_active !== false);
        setAvailableInStandard(found.available_in_standard_pool !== false);
        setAvailableInStarter(found.available_in_starter_pool === true);
        setHiddenFromRecruit(found.hidden_from_recruit === true);
        setEventOnly(found.event_only === true);

        // Prefill assets
        const initialImg = found.image_url ?? found.image ?? found.image_path ?? '';
        const initialAud = found.audio_url ?? found.audio ?? found.sound_path ?? '';
        
        setImageUrl(initialImg);
        setImagePreviewUrl(initialImg);
        setAudioUrl(initialAud);
        setAudioPreviewUrl(initialAud);

        if (isDev) {
          console.log('[DEV-DIAGNOSTIC] Card loaded for editing');
        }
      } catch (err: any) {
        showToast(err.message || 'Error loading card details.', 'error');
        navigate('/admin/cards');
      } finally {
        setLoading(false);
      }
    };

    loadCardData();

    return () => {
      // Revoke all created local blob URLs to avoid memory leaks
      generatedPreviewUrls.current.forEach((url) => {
        storageService.revokePreviewUrl(url);
      });
    };
  }, [slug]);

  // Dirty State Checker
  const isDirty = useMemo(() => {
    if (!card) return false;
    
    const initialImg = card.image_url ?? card.image ?? card.image_path ?? '';
    const initialAud = card.audio_url ?? card.audio ?? card.sound_path ?? '';

    return (
      name !== card.name ||
      rarity !== card.rarity ||
      position !== card.position ||
      overall !== card.power ||
      attackingPower !== card.attackingPower ||
      defendingPower !== card.defendingPower ||
      details !== (card.details || '') ||
      isActive !== (card.is_active !== false) ||
      availableInStandard !== (card.available_in_standard_pool !== false) ||
      availableInStarter !== (card.available_in_starter_pool === true) ||
      hiddenFromRecruit !== (card.hidden_from_recruit === true) ||
      eventOnly !== (card.event_only === true) ||
      imagePreviewUrl !== initialImg ||
      audioPreviewUrl !== initialAud
    );
  }, [card, name, rarity, position, overall, attackingPower, defendingPower, details, isActive, availableInStandard, availableInStarter, hiddenFromRecruit, eventOnly, imagePreviewUrl, audioPreviewUrl]);

  // Browser Exit Warning (BeforeUnload)
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Log metadata modifications in dev
  useEffect(() => {
    if (isDev && card) {
      console.log('[DEV-DIAGNOSTIC] Card metadata updated');
    }
  }, [name, rarity, position, overall, attackingPower, defendingPower, details, isActive]);

  const trackPreviewUrl = (url: string) => {
    if (url && url.startsWith('blob:')) {
      generatedPreviewUrls.current.push(url);
    }
  };

  // Clamp helper for stats (1-99)
  const handleStatChange = (
    valStr: string,
    setter: React.Dispatch<React.SetStateAction<number>>,
    label: string
  ) => {
    if (valStr === '') {
      setter(0);
      return;
    }
    
    let num = parseInt(valStr, 10);
    if (isNaN(num)) return;

    if (num < 1) {
      setter(1);
      showToast(`${label} stat must be between 1 and 99`, 'info');
    } else if (num > 99) {
      setter(99);
      showToast(`${label} stat must be between 1 and 99`, 'info');
    } else {
      setter(num);
    }
  };

  const handleStatBlur = (
    value: number,
    setter: React.Dispatch<React.SetStateAction<number>>
  ) => {
    if (!value || value < 1) {
      setter(50);
    }
  };

  // Image Upload handler
  const handleImageFile = async (file: File) => {
    if (!slug) return;

    const validation = storageService.validateAssetFile(file, 'image');
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid image file.', 'error');
      return;
    }

    setIsImageUploading(true);
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Card asset replacement initialized');
    }

    try {
      const response = await storageService.uploadCardImage(file, slug);
      if (response.error || !response.data) {
        throw new Error(response.error?.message || 'Upload failed');
      }

      const { url, previewUrl } = response.data;
      
      // Cleanup previous blob URL if created in this session
      if (imagePreviewUrl.startsWith('blob:')) {
        storageService.revokePreviewUrl(imagePreviewUrl);
      }

      setImageFile(file);
      setImageUrl(url);
      setImagePreviewUrl(previewUrl);
      trackPreviewUrl(previewUrl);

      showToast('Card artwork replaced successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Image replacement simulation failed.', 'error');
    } finally {
      setIsImageUploading(false);
    }
  };

  // Audio Upload handler
  const handleAudioFile = async (file: File) => {
    if (!slug) return;

    const validation = storageService.validateAssetFile(file, 'audio');
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid audio file.', 'error');
      return;
    }

    setIsAudioUploading(true);
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Card asset replacement initialized');
    }

    try {
      const response = await storageService.uploadCardAudio(file, slug);
      if (response.error || !response.data) {
        throw new Error(response.error?.message || 'Upload failed');
      }

      const { url, previewUrl } = response.data;

      // Cleanup previous blob URL if created in this session
      if (audioPreviewUrl.startsWith('blob:')) {
        storageService.revokePreviewUrl(audioPreviewUrl);
      }

      setAudioFile(file);
      setAudioUrl(url);
      setAudioPreviewUrl(previewUrl);
      trackPreviewUrl(previewUrl);

      showToast('Card audio replaced successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Audio replacement simulation failed.', 'error');
    } finally {
      setIsAudioUploading(false);
    }
  };

  const removeImage = () => {
    if (imagePreviewUrl.startsWith('blob:')) {
      storageService.revokePreviewUrl(imagePreviewUrl);
    }
    setImageFile(null);
    setImageUrl('');
    setImagePreviewUrl('');
  };

  const removeAudio = () => {
    if (audioPreviewUrl.startsWith('blob:')) {
      storageService.revokePreviewUrl(audioPreviewUrl);
    }
    setAudioFile(null);
    setAudioUrl('');
    setAudioPreviewUrl('');
  };

  // Safe Cancel handler with Dirty confirm checks
  const handleCancel = () => {
    if (isDirty) {
      const confirmDiscard = window.confirm(
        'You have unsaved changes on this card configurator. Discard changes?'
      );
      if (!confirmDiscard) return;
    }
    navigate('/admin/cards');
  };

  // Submit edits
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSaving || !card) return;

    if (!name.trim()) {
      showToast('Please complete all required fields: Name is missing.', 'error');
      return;
    }

    if (!imagePreviewUrl) {
      showToast('Please complete all required fields: Card Image is required.', 'error');
      return;
    }

    const cleanOverall = overall < 1 || overall > 99 ? 50 : overall;
    const cleanAttacking = attackingPower < 1 || attackingPower > 99 ? 50 : attackingPower;
    const cleanDefending = defendingPower < 1 || defendingPower > 99 ? 50 : defendingPower;

    setIsSaving(true);

    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Card normalization completed');
    }

    const payload = {
      name: name.trim(),
      rarity,
      position,
      power: cleanOverall,
      overall: cleanOverall,
      image_path: imageUrl || imagePreviewUrl,
      image_url: imageUrl || imagePreviewUrl,
      sound_path: audioUrl || audioPreviewUrl || '',
      audio_url: audioUrl || audioPreviewUrl || null,
      attackingPower: cleanAttacking,
      defendingPower: cleanDefending,
      details: details.trim() || null,
      is_active: isActive,
      available_in_standard_pool: availableInStandard,
      available_in_starter_pool: availableInStarter,
      hidden_from_recruit: hiddenFromRecruit,
      event_only: eventOnly,
    };

    try {
      const response = await cardsService.updateCard(slug!, payload);
      
      if (response.error) {
        throw new Error(response.error.message);
      }

      queryClient.invalidateQueries({ queryKey: ['cards'] });

      showToast('Card updated successfully!', 'success');
      
      if (isDev) {
        if (
          availableInStandard !== (card.available_in_standard_pool !== false) ||
          availableInStarter !== (card.available_in_starter_pool === true) ||
          hiddenFromRecruit !== (card.hidden_from_recruit === true) ||
          eventOnly !== (card.event_only === true)
        ) {
          console.log('[DEV-DIAGNOSTIC] Recruit pool metadata updated');
        }
        if ((card.is_active !== false) !== isActive) {
          if (!isActive) {
            console.log('[DEV-DIAGNOSTIC] Card disabled');
          } else {
            console.log('[DEV-DIAGNOSTIC] Card enabled');
          }
          console.log('[DEV-DIAGNOSTIC] Hybrid runtime visibility updated');
        }
        console.log('[DEV-DIAGNOSTIC] Optimistic state synchronized');
        console.log('[DEV-DIAGNOSTIC] Card update completed');
      }

      navigate('/admin/cards');
    } catch (err: any) {
      showToast(err.message || 'Failed to update card.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Construct a normalized Card object for real-time live preview panel
  const previewCard: Card = useMemo(() => {
    return {
      id: card?.id || 'preview-id',
      slug: slug || '',
      name: name.trim() || 'Player Name',
      rarity,
      power: overall || 50,
      overall: overall || 50,
      position,
      image_path: imagePreviewUrl || '',
      image_url: imagePreviewUrl || '',
      sound_path: audioPreviewUrl || '',
      audio_url: audioPreviewUrl || null,
      collection: card?.collection || 'Standard',
      limited: card?.limited ?? false,
      release_type: card?.release_type || 'standard',
      created_at: card?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
      attackingPower: attackingPower || 50,
      defendingPower: defendingPower || 50,
      details: details.trim() || null,
      is_active: isActive,
      available_in_standard_pool: availableInStandard,
      available_in_starter_pool: availableInStarter,
      hidden_from_recruit: hiddenFromRecruit,
      event_only: eventOnly,
    };
  }, [card, slug, name, rarity, position, overall, attackingPower, defendingPower, details, imagePreviewUrl, audioPreviewUrl, isActive, availableInStandard, availableInStarter, hiddenFromRecruit, eventOnly]);

  const rarities: { value: CardRarity; label: string; color: string; border: string; bg: string }[] = [
    { value: 'white', label: 'White', color: 'text-slate-100', border: 'border-slate-300/40', bg: 'bg-slate-300/5 hover:bg-slate-300/10' },
    { value: 'bronze', label: 'Bronze', color: 'text-amber-500', border: 'border-amber-600/30', bg: 'bg-amber-600/5 hover:bg-amber-600/10' },
    { value: 'silver', label: 'Silver', color: 'text-slate-300', border: 'border-slate-400/30', bg: 'bg-slate-400/5 hover:bg-slate-400/10' },
    { value: 'gold', label: 'Gold', color: 'text-yellow-400', border: 'border-yellow-500/30', bg: 'bg-yellow-500/5 hover:bg-yellow-500/10' },
    { value: 'black', label: 'Black', color: 'text-slate-200', border: 'border-slate-800/20', bg: 'bg-slate-800/10 hover:bg-slate-800/20' },
    { value: 'legend', label: 'Legend', color: 'text-orange-400', border: 'border-orange-500/40', bg: 'bg-orange-500/10 hover:bg-orange-500/15' },
  ];

  const positions: CardPosition[] = ['gk', 'lb', 'cb', 'rb', 'dmf', 'cmf', 'lwf', 'cf', 'rwf'];

  if (loading) {
    return (
      <div className="p-16 flex flex-col items-center justify-center gap-3">
        <LoadingSpinner className="text-indigo-400" />
        <span className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-slate-500">
          Loading Card Configuration...
        </span>
      </div>
    );
  }

  // Determine if static fallback card being modified
  const isStatic = card?.image_url && !card.image_url.startsWith('http') && !card.image_url.startsWith('blob:');

  return (
    <div className="flex flex-col gap-5 page-fade-in max-w-full pb-10">
      {/* Top Header back strip */}
      <div className="flex items-center gap-2">
        <button
          onClick={handleCancel}
          className="w-7 h-7 rounded-lg border border-slate-900 bg-slate-955 flex items-center justify-center text-slate-500 hover:text-slate-300 active:scale-95 transition-all"
          title="Back to Catalog"
        >
          <ArrowLeft size={14} />
        </button>
        <div className="flex flex-col">
          <span className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-indigo-400">
            Card Catalog / Edit
          </span>
          <h2 className="text-xs font-black text-slate-100 uppercase tracking-tight">
            Modify Card: {card?.name}
          </h2>
        </div>
      </div>

      {/* Static override warning banner */}
      {isStatic && (
        <div className="p-3.5 rounded-xl border border-amber-800/40 bg-amber-955/10 flex items-start gap-3">
          <span className="text-amber-450 mt-0.5 shrink-0">
            <AlertTriangle size={15} />
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-extrabold text-amber-300 uppercase tracking-wide">
              Static Fallback Override Warning
            </span>
            <p className="text-[9px] text-amber-500/80 font-medium">
              This is a static asset. Saving edits will instantiate a database row with the same slug (`{slug}`), override-hydrating the card automatically in collections and recruits.
            </p>
          </div>
        </div>
      )}

      {/* Main Grid: Preview & Form */}
      <div className="flex flex-col gap-6">
        {/* Real-time Interactive Card Preview Box */}
        <div className="p-4 rounded-xl border border-indigo-950/60 bg-slate-955/40 backdrop-blur-sm flex flex-col items-center gap-3">
          <div className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-slate-500 flex items-center gap-1.5 self-start">
            <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-ping" />
            <span>Interactive Edit Preview</span>
          </div>
          
          <div className="w-[170px] drop-shadow-[0_0_20px_rgba(99,102,241,0.15)] transition-all">
            <BallCard card={previewCard} size="md" hasSoundIndicator={!!audioPreviewUrl} />
          </div>

          <div className="text-[9.5px] text-slate-500 text-center font-mono max-w-[280px]">
            {previewCard.rarity.toUpperCase()} Card | {previewCard.position.toUpperCase()} | OVR: {previewCard.overall} | ATT: {previewCard.attackingPower} | DEF: {previewCard.defendingPower}
          </div>
        </div>

        {/* Builder Form Panel */}
        <form onSubmit={handleSave} className="flex flex-col gap-4">
          
          {/* Identity Parameters Box */}
          <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/60 flex flex-col gap-4">
            <h3 className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-900 pb-1.5">
              1. Tactical Identity
            </h3>

            {/* Name */}
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <span>Player Name</span>
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={40}
                placeholder="e.g. Bilal John Kurishingal"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-900 bg-slate-950 px-3 text-xs text-slate-100 placeholder-slate-600 outline-none focus:border-indigo-500/50 transition-colors font-semibold"
              />
            </div>

            {/* Readonly Slug */}
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-500">
                Identity Slug Key (Protected)
              </label>
              <input
                type="text"
                disabled
                value={slug}
                className="w-full h-9 rounded-lg border border-slate-900/60 bg-slate-900/40 px-3 text-xs text-slate-500 outline-none font-mono select-none cursor-not-allowed"
              />
              <span className="text-[8px] text-slate-600 font-mono mt-0.5">
                Mutations are disabled to prevent breaking roster and collection references.
              </span>
            </div>

            {/* Rarity Chips Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-400">
                Card Rarity
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {rarities.map((r) => {
                  const isSelected = rarity === r.value;
                  return (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => setRarity(r.value)}
                      className={`h-8 px-2 rounded-lg border text-[9.5px] font-black uppercase tracking-wider transition-all flex items-center justify-center select-none ${r.border} ${r.bg} ${
                        isSelected 
                          ? `${r.color} bg-indigo-950/40 border-indigo-700/60 shadow-[0_0_12px_rgba(99,102,241,0.15)] ring-1 ring-indigo-500/30` 
                          : 'text-slate-500'
                      }`}
                    >
                      {r.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Position Chips Select */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-400">
                Tactical Position
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {positions.map((pos) => {
                  const isSelected = position === pos;
                  return (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPosition(pos)}
                      className={`h-8 rounded-lg border text-[9.5px] font-mono font-black uppercase transition-all flex items-center justify-center select-none ${
                        isSelected
                          ? 'border-indigo-700/60 bg-indigo-955/30 text-indigo-400 ring-1 ring-indigo-500/30'
                          : 'border-slate-900 bg-slate-950/40 text-slate-500 hover:text-slate-400'
                      }`}
                    >
                      {pos}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Details Description */}
            <div className="flex flex-col gap-1">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-400">
                Player Details / Biography (Optional)
              </label>
              <textarea
                rows={3}
                maxLength={200}
                placeholder="e.g. Masterful striker..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full rounded-lg border border-slate-900 bg-slate-950 p-2.5 text-xs text-slate-150 placeholder-slate-600 outline-none focus:border-indigo-500/50 transition-colors font-medium resize-none"
              />
            </div>

            {/* Active Status toggle switch */}
            <div className="flex items-center justify-between gap-4 border-t border-slate-900/60 pt-3 mt-1">
              <div className="flex flex-col gap-0.5">
                <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                  Card Activation Status
                </span>
                <span className="text-[8px] text-slate-550 font-mono">
                  Disabled cards do not roll in gacha pools
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsActive(!isActive)}
                className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-255 outline-none cursor-pointer ${
                  isActive ? 'bg-indigo-650' : 'bg-slate-800'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-255 ${
                    isActive ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Recruit Pool Eligibility Section */}
            <div className="border-t border-slate-900/60 pt-3 mt-2 flex flex-col gap-3">
              <h4 className="text-[8.5px] font-mono font-extrabold uppercase tracking-wider text-indigo-400">
                Recruit Pool Eligibility Settings
              </h4>

              {/* Standard Pool Toggle */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Standard Recruit Pool
                  </span>
                  <span className="text-[8px] text-slate-550 font-mono">
                    Available in standard recruit gacha banner draws
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAvailableInStandard(!availableInStandard)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-255 outline-none cursor-pointer ${
                    availableInStandard ? 'bg-indigo-650' : 'bg-slate-800'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-255 ${
                      availableInStandard ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Starter Pool Toggle */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Starter Onboarding Pool
                  </span>
                  <span className="text-[8px] text-slate-550 font-mono">
                    Available for starter team recruitment onboarding draws
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setAvailableInStarter(!availableInStarter)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-255 outline-none cursor-pointer ${
                    availableInStarter ? 'bg-indigo-650' : 'bg-slate-800'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-255 ${
                      availableInStarter ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Event Only Toggle */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Event Only Card
                  </span>
                  <span className="text-[8px] text-slate-550 font-mono">
                    Reserved exclusively for special event rewards or distributions
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setEventOnly(!eventOnly)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-255 outline-none cursor-pointer ${
                    eventOnly ? 'bg-indigo-650' : 'bg-slate-800'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-255 ${
                      eventOnly ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* Hidden from Recruit Toggle */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Hidden From Recruit
                  </span>
                  <span className="text-[8px] text-slate-550 font-mono">
                    Completely hide and exclude card from all standard/starter banners
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setHiddenFromRecruit(!hiddenFromRecruit)}
                  className={`w-12 h-6 rounded-full p-0.5 transition-colors duration-255 outline-none cursor-pointer ${
                    hiddenFromRecruit ? 'bg-indigo-650' : 'bg-slate-800'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow-md transform transition-transform duration-255 ${
                      hiddenFromRecruit ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Stats Box */}
          <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/60 flex flex-col gap-4">
            <h3 className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-900 pb-1.5">
              2. Ability Parameters (Bounds: 1-99)
            </h3>

            <div className="flex flex-col gap-3">
              {/* OVR Power */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Overall Power (OVR)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="range"
                    min="1"
                    max="99"
                    value={overall || ''}
                    onChange={(e) => setOverall(Number(e.target.value))}
                    className="w-24 h-1.5 rounded-lg bg-slate-900 appearance-none cursor-pointer accent-indigo-500"
                  />
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={overall || ''}
                    onChange={(e) => handleStatChange(e.target.value, setOverall, 'Overall (OVR)')}
                    onBlur={() => handleStatBlur(overall, setOverall)}
                    className="w-12 h-8 rounded-lg border border-slate-900 bg-slate-950 text-center font-mono text-xs text-indigo-400 font-extrabold"
                  />
                </div>
              </div>

              {/* Attacking Power */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Attacking Rating (ATT)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="range"
                    min="1"
                    max="99"
                    value={attackingPower || ''}
                    onChange={(e) => setAttackingPower(Number(e.target.value))}
                    className="w-24 h-1.5 rounded-lg bg-slate-900 appearance-none cursor-pointer accent-rose-500"
                  />
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={attackingPower || ''}
                    onChange={(e) => handleStatChange(e.target.value, setAttackingPower, 'Attacking (ATT)')}
                    onBlur={() => handleStatBlur(attackingPower, setAttackingPower)}
                    className="w-12 h-8 rounded-lg border border-slate-900 bg-slate-950 text-center font-mono text-xs text-rose-450 font-extrabold"
                  />
                </div>
              </div>

              {/* Defending Power */}
              <div className="flex items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-350">
                    Defending Rating (DEF)
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    type="range"
                    min="1"
                    max="99"
                    value={defendingPower || ''}
                    onChange={(e) => setDefendingPower(Number(e.target.value))}
                    className="w-24 h-1.5 rounded-lg bg-slate-900 appearance-none cursor-pointer accent-emerald-500"
                  />
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={defendingPower || ''}
                    onChange={(e) => handleStatChange(e.target.value, setDefendingPower, 'Defending (DEF)')}
                    onBlur={() => handleStatBlur(defendingPower, setDefendingPower)}
                    className="w-12 h-8 rounded-lg border border-slate-900 bg-slate-950 text-center font-mono text-xs text-emerald-450 font-extrabold"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Media Assets Box */}
          <div className="p-4 rounded-xl border border-slate-900 bg-slate-950/60 flex flex-col gap-4">
            <h3 className="text-[10px] font-mono font-extrabold uppercase tracking-wider text-slate-400 border-b border-slate-900 pb-1.5">
              3. Visual & Audio Assets Replacement
            </h3>

            {/* Card Image Dropzone */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <span>Card Image Asset</span>
                <span className="text-red-500">*</span>
              </label>

              {!imagePreviewUrl ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsImageDragOver(true);
                  }}
                  onDragLeave={() => setIsImageDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsImageDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleImageFile(file);
                  }}
                  className={`border border-dashed p-6 rounded-lg bg-slate-950/50 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                    isImageDragOver
                      ? 'border-indigo-500 bg-indigo-950/10'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                  onClick={() => document.getElementById('image-file-input')?.click()}
                >
                  <input
                    id="image-file-input"
                    type="file"
                    accept="image/png, image/jpeg, image/jpg, image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleImageFile(file);
                    }}
                  />
                  {isImageUploading ? (
                    <LoadingSpinner size="sm" className="text-indigo-400" />
                  ) : (
                    <Upload size={18} className="text-slate-500" />
                  )}
                  <span className="text-[9px] font-bold text-slate-450 uppercase tracking-wide">
                    {isImageUploading ? 'Simulating File Upload...' : 'Drag & Drop PNG/JPG/WEBP'}
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg border border-slate-900 bg-slate-950 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img 
                      src={imagePreviewUrl} 
                      alt="Thumbnail preview" 
                      className="w-10 h-10 object-cover rounded bg-slate-900 border border-slate-800"
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-bold text-slate-300 truncate max-w-[150px]">
                        {imageFile?.name || 'Current Asset'}
                      </span>
                      <span className="text-[8px] text-slate-500 font-mono">
                        {imageFile ? `${(imageFile.size / 1024).toFixed(1)} KB` : 'Dynamic Image Link'}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => document.getElementById('image-file-input-replace')?.click()}
                      className="h-7 px-2.5 rounded bg-slate-900 border border-slate-850 hover:bg-slate-800 text-[8.5px] font-mono font-bold uppercase text-slate-300"
                    >
                      Replace
                    </button>
                    <input
                      id="image-file-input-replace"
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageFile(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={removeImage}
                      className="w-7 h-7 rounded bg-rose-955/20 border border-rose-900/30 text-rose-450 flex items-center justify-center hover:bg-rose-900/20 active:scale-90 transition-all"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Card Sound Dropzone (Optional) */}
            <div className="flex flex-col gap-1.5">
              <label className="text-[9px] font-mono font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <span>Soundboard Clip</span>
                <span className="text-slate-550 font-mono font-medium">(Optional)</span>
              </label>

              {!audioPreviewUrl ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsAudioDragOver(true);
                  }}
                  onDragLeave={() => setIsAudioDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsAudioDragOver(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) handleAudioFile(file);
                  }}
                  className={`border border-dashed p-6 rounded-lg bg-slate-955/50 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                    isAudioDragOver
                      ? 'border-indigo-500 bg-indigo-950/10'
                      : 'border-slate-800 hover:border-slate-700'
                  }`}
                  onClick={() => document.getElementById('audio-file-input')?.click()}
                >
                  <input
                    id="audio-file-input"
                    type="file"
                    accept="audio/mpeg, audio/mp3, audio/wav"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleAudioFile(file);
                    }}
                  />
                  {isAudioUploading ? (
                    <LoadingSpinner size="sm" className="text-indigo-400" />
                  ) : (
                    <Music size={18} className="text-slate-500" />
                  )}
                  <span className="text-[9px] font-bold text-slate-450 uppercase tracking-wide">
                    {isAudioUploading ? 'Simulating File Upload...' : 'Drag & Drop MP3/WAV'}
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg border border-slate-900 bg-slate-950 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded bg-indigo-955/20 border border-indigo-900/30 text-indigo-400 flex items-center justify-center shrink-0">
                      <Music size={14} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-bold text-slate-300 truncate max-w-[150px]">
                        {audioFile?.name || 'Current Audio'}
                      </span>
                      <span className="text-[8px] text-slate-550 font-mono">
                        {audioFile ? `${(audioFile.size / (1024 * 1024)).toFixed(2)} MB` : 'Dynamic Soundboard Link'}
                      </span>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        audioManager.play(audioPreviewUrl).catch(err => console.warn('Audio play block:', err));
                      }}
                      className="h-7 px-2 rounded bg-indigo-955/20 border border-indigo-900/30 text-indigo-400 text-[8px] font-bold uppercase tracking-wider hover:bg-indigo-900/20 active:scale-95 transition-all"
                    >
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() => document.getElementById('audio-file-input-replace')?.click()}
                      className="h-7 px-2 rounded bg-slate-900 border border-slate-850 hover:bg-slate-800 text-[8px] font-mono font-bold uppercase text-slate-300"
                    >
                      Replace
                    </button>
                    <input
                      id="audio-file-input-replace"
                      type="file"
                      accept="audio/mpeg, audio/mp3, audio/wav"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleAudioFile(file);
                      }}
                    />
                    <button
                      type="button"
                      onClick={removeAudio}
                      className="w-7 h-7 rounded bg-rose-955/20 border border-rose-900/30 text-rose-450 flex items-center justify-center hover:bg-rose-900/20 active:scale-90 transition-all"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Row buttons */}
          <div className="flex items-center gap-3 mt-2">
            <button
              type="button"
              onClick={handleCancel}
              className="flex-1 h-10 rounded-xl border border-slate-900 bg-slate-950 hover:bg-slate-900 text-slate-400 hover:text-slate-350 text-[10px] font-bold uppercase tracking-wider active:scale-[0.98] transition-all select-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving || isImageUploading || isAudioUploading}
              className="flex-2 h-10 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800/40 text-white disabled:text-indigo-400/40 font-extrabold text-[10px] uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-950/20 active:scale-[0.98] disabled:active:scale-100 transition-all select-none"
            >
              {isSaving ? (
                <>
                  <LoadingSpinner size="sm" className="border-white" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Save size={12} />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminCardEdit;
