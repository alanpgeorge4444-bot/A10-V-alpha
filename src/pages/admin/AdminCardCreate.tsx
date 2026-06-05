import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Upload, Music, Trash2, Save } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { useUiStore } from '@/stores/useUiStore';
import { cardsService } from '@/services/cards/cardsService';
import { storageService } from '@/services/storage/storageService';
import { BallCard } from '@/components/ball/BallCard';
import { LoadingSpinner } from '@/components/ui/Loading';
import type { Card, CardRarity, CardPosition } from '@/types';
import { audioManager } from '@/utils/audioManager';

const isDev = import.meta.env.DEV;

export const AdminCardCreate: React.FC = () => {
  const navigate = useNavigate();
  const showToast = useUiStore((state) => state.showToast);
  const queryClient = useQueryClient();

  // Form States
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [rarity, setRarity] = useState<CardRarity>('bronze');
  const [position, setPosition] = useState<CardPosition>('cb');
  const [overall, setOverall] = useState<number>(50);
  const [attackingPower, setAttackingPower] = useState<number>(50);
  const [defendingPower, setDefendingPower] = useState<number>(50);
  const [details, setDetails] = useState('');
  const [availableInStandard, setAvailableInStandard] = useState(true);
  const [availableInStarter, setAvailableInStarter] = useState(false);
  const [hiddenFromRecruit, setHiddenFromRecruit] = useState(false);
  const [eventOnly, setEventOnly] = useState(false);

  // Synchronize starter pool availability with card rarity (default to true for white ball rarity)
  useEffect(() => {
    setAvailableInStarter(rarity === 'white');
  }, [rarity]);

  // Asset Upload States
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState(''); // Public database URL
  const [imagePreviewUrl, setImagePreviewUrl] = useState(''); // Local Object URL
  const [isImageUploading, setIsImageUploading] = useState(false);

  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState(''); // Public database URL
  const [audioPreviewUrl, setAudioPreviewUrl] = useState(''); // Local Object URL
  const [isAudioUploading, setIsAudioUploading] = useState(false);

  // Form submitting state
  const [isSaving, setIsSaving] = useState(false);

  // Drag and Drop dragover state indicators
  const [isImageDragOver, setIsImageDragOver] = useState(false);
  const [isAudioDragOver, setIsAudioDragOver] = useState(false);

  // Track all generated local Object URLs to clean them up on unmount
  const generatedPreviewUrls = useRef<string[]>([]);

  // Log component mount
  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] AdminCardCreate mounted');
    }
    return () => {
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] AdminCardCreate unmounted. Cleaning up preview URLs:', generatedPreviewUrls.current);
      }
      // Revoke all preview URLs on unmount to prevent memory leaks
      generatedPreviewUrls.current.forEach((url) => {
        storageService.revokePreviewUrl(url);
      });
    };
  }, []);

  // Automatic Name-to-Slug lowercased/hyphenated transformation
  useEffect(() => {
    const computedSlug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-') // Replace spaces and special characters with hyphens
      .replace(/(^-|-$)/g, '');    // Strip leading/trailing hyphens

    setSlug(computedSlug);

    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Slug auto-generated:', { name, computedSlug });
    }
  }, [name]);

  // Log preview updates when form values modify
  useEffect(() => {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Preview Card state updated:', {
        name,
        slug,
        rarity,
        position,
        overall,
        attackingPower,
        defendingPower,
        details,
        imagePreviewUrl,
        audioPreviewUrl,
      });
    }
  }, [name, slug, rarity, position, overall, attackingPower, defendingPower, details, imagePreviewUrl, audioPreviewUrl]);

  // Track generated object url in clean up ref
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
      setter(0); // Allow clearing field temporarily while editing
      return;
    }
    
    let num = parseInt(valStr, 10);
    if (isNaN(num)) return;

    if (num < 1) {
      if (isDev) console.log(`[DEV-DIAGNOSTIC] Stat ${label} clamped to 1`);
      setter(1);
      showToast(`${label} stat must be between 1 and 99`, 'info');
    } else if (num > 99) {
      if (isDev) console.log(`[DEV-DIAGNOSTIC] Stat ${label} clamped to 99`);
      setter(99);
      showToast(`${label} stat must be between 1 and 99`, 'info');
    } else {
      setter(num);
    }
  };

  // Handles clamping validation on blur (guarantees empty fields get reset to 50)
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
    if (!slug) {
      showToast('Please enter a card name first to generate a slug path.', 'error');
      return;
    }

    const validation = storageService.validateAssetFile(file, 'image');
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid image file.', 'error');
      return;
    }

    setIsImageUploading(true);
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Image upload started for:', file.name);
    }

    try {
      const response = await storageService.uploadCardImage(file, slug);
      if (response.error || !response.data) {
        throw new Error(response.error?.message || 'Upload failed');
      }

      const { url, previewUrl } = response.data;
      
      // Cleanup previous preview if any
      if (imagePreviewUrl) {
        storageService.revokePreviewUrl(imagePreviewUrl);
      }

      setImageFile(file);
      setImageUrl(url);
      setImagePreviewUrl(previewUrl);
      trackPreviewUrl(previewUrl);

      showToast('Card image uploaded successfully', 'success');
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Image upload resolved:', { url, previewUrl });
      }
    } catch (err: any) {
      showToast(err.message || 'Image upload simulation failed.', 'error');
      if (isDev) {
        console.error('[DEV-DIAGNOSTIC] Image upload failed error:', err);
      }
    } finally {
      setIsImageUploading(false);
    }
  };

  // Audio Upload handler
  const handleAudioFile = async (file: File) => {
    if (!slug) {
      showToast('Please enter a card name first to generate a slug path.', 'error');
      return;
    }

    const validation = storageService.validateAssetFile(file, 'audio');
    if (!validation.isValid) {
      showToast(validation.error || 'Invalid audio file.', 'error');
      return;
    }

    setIsAudioUploading(true);
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Audio upload started for:', file.name);
    }

    try {
      const response = await storageService.uploadCardAudio(file, slug);
      if (response.error || !response.data) {
        throw new Error(response.error?.message || 'Upload failed');
      }

      const { url, previewUrl } = response.data;

      // Cleanup previous preview if any
      if (audioPreviewUrl) {
        storageService.revokePreviewUrl(audioPreviewUrl);
      }

      setAudioFile(file);
      setAudioUrl(url);
      setAudioPreviewUrl(previewUrl);
      trackPreviewUrl(previewUrl);

      showToast('Card audio uploaded successfully', 'success');
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Audio upload resolved:', { url, previewUrl });
      }
    } catch (err: any) {
      showToast(err.message || 'Audio upload simulation failed.', 'error');
      if (isDev) {
        console.error('[DEV-DIAGNOSTIC] Audio upload failed error:', err);
      }
    } finally {
      setIsAudioUploading(false);
    }
  };

  const removeImage = () => {
    if (imagePreviewUrl) {
      storageService.revokePreviewUrl(imagePreviewUrl);
    }
    setImageFile(null);
    setImageUrl('');
    setImagePreviewUrl('');
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Image removed by user');
    }
  };

  const removeAudio = () => {
    if (audioPreviewUrl) {
      storageService.revokePreviewUrl(audioPreviewUrl);
    }
    setAudioFile(null);
    setAudioUrl('');
    setAudioPreviewUrl('');
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Audio removed by user');
    }
  };

  // Submit form handler
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isSaving) return;

    // 1. Validation check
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

    const payload = {
      slug,
      name: name.trim(),
      rarity,
      position,
      power: cleanOverall,
      overall: cleanOverall,
      image_path: imageUrl || imagePreviewUrl,
      image_url: imageUrl || imagePreviewUrl,
      sound_path: audioUrl || audioPreviewUrl || '',
      audio_url: audioUrl || audioPreviewUrl || null,
      collection: 'Standard',
      limited: false,
      release_type: 'standard' as const,
      attackingPower: cleanAttacking,
      defendingPower: cleanDefending,
      details: details.trim() || null,
      is_active: true,
      available_in_standard_pool: availableInStandard,
      available_in_starter_pool: availableInStarter,
      hidden_from_recruit: hiddenFromRecruit,
      event_only: eventOnly,
    };

    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Saving new card payload:', payload);
    }

    try {
      const response = await cardsService.createCard(payload);
      
      if (response.error) {
        throw new Error(response.error.message);
      }

      queryClient.invalidateQueries({ queryKey: ['cards'] });

      showToast('Card saved successfully!', 'success');
      
      if (isDev) {
        console.log('[DEV-DIAGNOSTIC] Card saved successfully in database:', response.data);
        console.log('[DEV-DIAGNOSTIC] Optimistic state synchronized');
      }

      // Navigate back to the admin cards catalog manager list page
      navigate('/admin/cards');
    } catch (err: any) {
      showToast(err.message || 'Failed to save the card.', 'error');
      if (isDev) {
        console.error('[DEV-DIAGNOSTIC] Saving card failed error:', err);
      }
    } finally {
      setIsSaving(false);
    }
  };

  // Construct a normalized Card object for real-time live preview panel
  const previewCard: Card = {
    id: 'preview-id',
    slug,
    name: name.trim() || 'Player Name',
    rarity,
    power: overall || 50,
    overall: overall || 50,
    position,
    image_path: imagePreviewUrl || '',
    image_url: imagePreviewUrl || '',
    sound_path: audioPreviewUrl || '',
    audio_url: audioPreviewUrl || null,
    collection: 'Standard',
    limited: false,
    release_type: 'standard',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    attackingPower: attackingPower || 50,
    defendingPower: defendingPower || 50,
    details: details.trim() || null,
    is_active: true,
    available_in_standard_pool: availableInStandard,
    available_in_starter_pool: availableInStarter,
    hidden_from_recruit: hiddenFromRecruit,
    event_only: eventOnly,
  };

  const rarities: { value: CardRarity; label: string; color: string; border: string; bg: string }[] = [
    { value: 'white', label: 'White', color: 'text-slate-100', border: 'border-slate-300/40', bg: 'bg-slate-300/5 hover:bg-slate-300/10' },
    { value: 'bronze', label: 'Bronze', color: 'text-amber-500', border: 'border-amber-600/30', bg: 'bg-amber-600/5 hover:bg-amber-600/10' },
    { value: 'silver', label: 'Silver', color: 'text-slate-300', border: 'border-slate-400/30', bg: 'bg-slate-400/5 hover:bg-slate-400/10' },
    { value: 'gold', label: 'Gold', color: 'text-yellow-400', border: 'border-yellow-500/30', bg: 'bg-yellow-500/5 hover:bg-yellow-500/10' },
    { value: 'black', label: 'Black', color: 'text-slate-200', border: 'border-slate-700/50', bg: 'bg-slate-800/10 hover:bg-slate-800/20' },
    { value: 'legend', label: 'Legend', color: 'text-orange-400', border: 'border-orange-500/40', bg: 'bg-orange-500/10 hover:bg-orange-500/15' },
  ];

  const positions: CardPosition[] = ['gk', 'lb', 'cb', 'rb', 'dmf', 'cmf', 'lwf', 'cf', 'rwf'];

  return (
    <div className="flex flex-col gap-5 page-fade-in max-w-full pb-10">
      {/* Top Header back strip */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => navigate('/admin/cards')}
          className="w-7 h-7 rounded-lg border border-slate-900 bg-slate-950 flex items-center justify-center text-slate-500 hover:text-slate-300 active:scale-95 transition-all"
          title="Back to Catalog"
        >
          <ArrowLeft size={14} />
        </button>
        <div className="flex flex-col">
          <span className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-indigo-400">
            Card Catalog / Create
          </span>
          <h2 className="text-xs font-black text-slate-100 uppercase tracking-tight">
            New Card Configurator
          </h2>
        </div>
      </div>

      {/* Main Grid: Preview & Form */}
      <div className="flex flex-col gap-6">
        {/* Real-time Interactive Card Preview Box */}
        <div className="p-4 rounded-xl border border-indigo-950/60 bg-slate-950/40 backdrop-blur-sm flex flex-col items-center gap-3">
          <div className="text-[9px] font-mono font-extrabold uppercase tracking-widest text-slate-500 flex items-center gap-1.5 self-start">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
            <span>Interactive Real-time Preview</span>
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
              <span className="text-[8.5px] text-slate-600 font-mono mt-0.5">
                Auto-generated Slug: <span className="text-slate-450">{slug || '...'}</span>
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
                          ? 'border-indigo-700/60 bg-indigo-950/30 text-indigo-400 ring-1 ring-indigo-500/30'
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
                placeholder="e.g. Masterful target-man with extreme penalty box instinct..."
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                className="w-full rounded-lg border border-slate-900 bg-slate-950 p-2.5 text-xs text-slate-150 placeholder-slate-600 outline-none focus:border-indigo-500/50 transition-colors font-medium resize-none"
              />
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
                  <span className="text-[8px] text-slate-550 font-mono">
                    Combines overall stats weight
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
                  <span className="text-[8px] text-slate-550 font-mono">
                    Offensive clash capability value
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
                  <span className="text-[8px] text-slate-550 font-mono">
                    Defensive block resolution rating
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
              3. Visual & Audio Assets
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
                  <span className="text-[8px] text-slate-600 font-mono">
                    Max size: 3MB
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
                        {imageFile?.name || 'Uploaded File'}
                      </span>
                      <span className="text-[8px] text-slate-500 font-mono">
                        {imageFile ? `${(imageFile.size / 1024).toFixed(1)} KB` : 'Local preview cached'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={removeImage}
                    className="w-7 h-7 rounded bg-rose-955/20 border border-rose-900/30 text-rose-450 flex items-center justify-center hover:bg-rose-900/20 active:scale-90 transition-all"
                  >
                    <Trash2 size={12} />
                  </button>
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
                  className={`border border-dashed p-6 rounded-lg bg-slate-950/50 flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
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
                  <span className="text-[8px] text-slate-600 font-mono">
                    Max size: 5MB
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-lg border border-slate-900 bg-slate-950 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded bg-indigo-955/20 border border-indigo-900/30 text-indigo-400 flex items-center justify-center">
                      <Music size={14} />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="text-[10px] font-bold text-slate-300 truncate max-w-[150px]">
                        {audioFile?.name || 'Uploaded Audio'}
                      </span>
                      <span className="text-[8px] text-slate-550 font-mono">
                        {audioFile ? `${(audioFile.size / (1024 * 1024)).toFixed(2)} MB` : 'Local preview cached'}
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
                      Test Play
                    </button>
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
              onClick={() => navigate('/admin/cards')}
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
                  <span>Saving Card...</span>
                </>
              ) : (
                <>
                  <Save size={13} />
                  <span>Save Card</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AdminCardCreate;
