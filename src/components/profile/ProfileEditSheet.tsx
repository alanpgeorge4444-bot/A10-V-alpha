import React from 'react';
import { X, Check } from 'lucide-react';
import type { UserProfile } from '@/types';
import { AVATAR_PRESETS, BANNER_PRESETS } from '@/constants/presets';
import { validateDisplayName, validateBio } from '@/utils/profileValidator';
import { validateProfileUsername, normalizeUsername } from '@/utils/validators';

interface ProfileEditSheetProps {
  profile: UserProfile;
  isOpen: boolean;
  onClose: () => void;
  onSave: (updates: Partial<UserProfile>) => Promise<void>;
}

export const ProfileEditSheet: React.FC<ProfileEditSheetProps> = ({
  profile,
  isOpen,
  onClose,
  onSave,
}) => {
  const [username, setUsername] = React.useState(profile.username || '');
  const [displayName, setDisplayName] = React.useState(profile.displayName || '');
  const [bio, setBio] = React.useState(profile.bio || '');
  const [avatarType, setAvatarType] = React.useState(profile.avatarType);
  const [bannerType, setBannerType] = React.useState(profile.bannerType);
  const [isSaving, setIsSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<{ displayName?: string; bio?: string; username?: string }>({});

  // Synchronize initial state when sheet opens
  React.useEffect(() => {
    if (isOpen) {
      setUsername(profile.username || '');
      setDisplayName(profile.displayName || '');
      setBio(profile.bio || '');
      setAvatarType(profile.avatarType);
      setBannerType(profile.bannerType);
      setErrors({});
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Run validation checks
    const nameVal = validateDisplayName(displayName || profile.username);
    const bioVal = validateBio(bio);

    // Check username if it changed
    const usernameChanged = username.trim().toLowerCase() !== (profile.username || '').trim().toLowerCase();
    let usernameVal: { isValid: boolean; message?: string } = { isValid: true };
    if (usernameChanged) {
      usernameVal = validateProfileUsername(username);
    }

    if (!nameVal.isValid || !bioVal.isValid || !usernameVal.isValid) {
      setErrors({
        displayName: nameVal.message || undefined,
        bio: bioVal.message || undefined,
        username: usernameVal.message || undefined,
      });
      return;
    }

    setIsSaving(true);
    try {
      const updates: Partial<UserProfile> = {
        displayName: displayName.trim() || null,
        bio: bio.trim() || null,
        avatarType,
        bannerType,
      };

      if (usernameChanged) {
        updates.username = normalizeUsername(username);
      }

      await onSave(updates);
      onClose();
    } catch (err) {
      // Handled by hook error handlers
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center select-none">
      {/* Backdrop overlay */}
      <div 
        className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Slide up content card */}
      <div className="relative w-full max-w-[480px] bg-slate-950 border-t border-slate-900 rounded-t-3xl p-5 flex flex-col gap-4 shadow-2xl max-h-[90vh] overflow-y-auto scrollbar-none animate-slide-up pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        {/* Drag handle header bar */}
        <div className="flex justify-between items-center border-b border-slate-900 pb-3">
          <h3 className="text-sm font-black text-white uppercase tracking-wider">
            Edit Manager Card
          </h3>
          <button 
            onClick={onClose}
            className="p-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 active:scale-90 transition-transform"
            aria-label="Close customizer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Username Input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-0.5">
              Manager Username (Above 8 chars)
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => {
                const val = normalizeUsername(e.target.value);
                setUsername(val);
                if (errors.username) setErrors((prev) => ({ ...prev, username: undefined }));
              }}
              placeholder="e.g., manager_new"
              maxLength={15}
              className="w-full h-11 px-3.5 bg-slate-900 border border-slate-850 rounded-xl text-xs font-bold text-white placeholder-slate-650 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 transition-all font-mono"
            />
            {errors.username && (
              <span className="text-[9px] font-bold text-rose-400 px-0.5 mt-0.5 uppercase tracking-wide">
                {errors.username}
              </span>
            )}
          </div>

          {/* Display Name Input */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-0.5">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => {
                setDisplayName(e.target.value);
                if (errors.displayName) setErrors((prev) => ({ ...prev, displayName: undefined }));
              }}
              placeholder={profile.username}
              maxLength={25}
              className="w-full h-11 px-3.5 bg-slate-900 border border-slate-850 rounded-xl text-xs font-bold text-white placeholder-slate-600 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 transition-all"
            />
            {errors.displayName && (
              <span className="text-[9px] font-bold text-rose-400 px-0.5 mt-0.5 uppercase tracking-wide">
                {errors.displayName}
              </span>
            )}
          </div>

          {/* Bio Input */}
          <div className="flex flex-col gap-1.5">
            <div className="flex justify-between items-center px-0.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Manager Bio
              </label>
              <span className="text-[8px] font-bold text-slate-500 font-mono">
                {bio.length} / 160
              </span>
            </div>
            <textarea
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                if (errors.bio) setErrors((prev) => ({ ...prev, bio: undefined }));
              }}
              placeholder="Tell other managers about your club rules, recruitment focus, or tactical styles..."
              maxLength={160}
              rows={3}
              className="w-full p-3 bg-slate-900 border border-slate-850 rounded-xl text-xs font-bold text-slate-200 placeholder-slate-600 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500/20 transition-all resize-none leading-relaxed"
            />
            {errors.bio && (
              <span className="text-[9px] font-bold text-rose-400 px-0.5 mt-0.5 uppercase tracking-wide">
                {errors.bio}
              </span>
            )}
          </div>

          {/* Avatar Selector */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-0.5">
              Select Avatar Badge
            </label>
            <div className="grid grid-cols-5 gap-2">
              {AVATAR_PRESETS.map((preset) => {
                const AvatarIcon = preset.icon;
                const isSelected = avatarType === preset.id;
                
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setAvatarType(preset.id)}
                    className={`aspect-square rounded-xl bg-gradient-to-br ${preset.gradient} border-2 ${
                      isSelected ? 'border-emerald-500 scale-105 shadow-md shadow-emerald-500/10' : 'border-slate-800 opacity-60 hover:opacity-90'
                    } flex items-center justify-center ${preset.textColor} transition-all relative active:scale-95`}
                    title={preset.name}
                  >
                    <AvatarIcon className="w-6 h-6" />
                    {isSelected && (
                      <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                        <Check className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Banner Selector */}
          <div className="flex flex-col gap-2 mt-1">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-0.5">
              Select Card Banner
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              {BANNER_PRESETS.map((preset) => {
                const isSelected = bannerType === preset.id;
                
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setBannerType(preset.id)}
                    className={`h-12 rounded-xl bg-gradient-to-r ${preset.gradient} relative overflow-hidden border ${
                      isSelected ? 'border-emerald-500 ring-2 ring-emerald-500/20 scale-102' : 'border-slate-850 opacity-60 hover:opacity-90'
                    } flex items-center px-3 justify-between transition-all active:scale-98`}
                  >
                    <div className={`absolute inset-0 ${preset.overlayClass || ''} opacity-20`} />
                    <span className="text-[10px] font-extrabold text-white uppercase z-10">
                      {preset.name}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-emerald-400 z-10" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 border-t border-slate-900 pt-4 mt-1">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="flex-1 h-11 bg-slate-900 border border-slate-850 hover:bg-slate-800 text-slate-450 hover:text-slate-200 text-xs font-black uppercase tracking-wider rounded-xl transition-all disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 h-11 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider rounded-xl transition-all disabled:opacity-50 shadow-lg shadow-emerald-950/20 flex items-center justify-center gap-1.5"
            >
              {isSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProfileEditSheet;
