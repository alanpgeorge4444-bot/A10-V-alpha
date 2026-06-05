import React from 'react';
import { X } from 'lucide-react';
import type { UserProfile } from '@/types';
import { lockScroll, unlockScroll } from '@/utils/scrollLock';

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

  const [isSaving, setIsSaving] = React.useState(false);
  const [errors, setErrors] = React.useState<{ displayName?: string; bio?: string; username?: string }>({});

  // Synchronize scroll locking when sheet opens/closes
  React.useEffect(() => {
    if (isOpen) {
      lockScroll();
      return () => {
        unlockScroll();
      };
    }
  }, [isOpen]);

  // Synchronize initial state when sheet opens
  React.useEffect(() => {
    if (isOpen) {
      setUsername(profile.username || '');
      setDisplayName(profile.displayName || '');
      setBio(profile.bio || '');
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
    <div className="absolute inset-0 z-50 flex items-end justify-center select-none">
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
