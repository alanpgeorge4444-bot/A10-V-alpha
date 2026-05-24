import React from 'react';
import type { UserProfile } from '@/types';
import { AVATAR_PRESETS, BANNER_PRESETS } from '@/constants/presets';
import { calculateLevelData } from '@/utils/progression';

interface ProfileHeaderProps {
  profile: UserProfile;
  isEditable?: boolean;
  onEditClick?: () => void;
}

export const ProfileHeader: React.FC<ProfileHeaderProps> = ({
  profile,
  isEditable = false,
  onEditClick,
}) => {
  try {
    const avatarPreset = AVATAR_PRESETS.find((p) => p.id === profile.avatarType) || AVATAR_PRESETS[0];
    const bannerPreset = BANNER_PRESETS.find((p) => p.id === profile.bannerType) || BANNER_PRESETS[0];
    const levelData = calculateLevelData(profile.xp);

    return (
      <div className="w-full bg-slate-950/60 border border-slate-900 rounded-3xl p-5 shadow-2xl relative flex flex-col gap-2 text-white">
        <div className="font-extrabold text-sm uppercase tracking-wider text-emerald-400">Manager Profile Details</div>
        <div className="text-xs">Username: @{profile.username}</div>
        <div className="text-xs">Display Name: {profile.displayName || 'None'}</div>
        <div className="text-xs">Banner: {bannerPreset.name} ({bannerPreset.gradient})</div>
        <div className="text-xs">Avatar: {avatarPreset.name}</div>
        <div className="text-xs">Level: {levelData.level}</div>
        {isEditable && onEditClick && (
          <button 
            onClick={onEditClick}
            className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-wider px-4 py-2 rounded-xl active:scale-95 transition-transform mt-2 self-start cursor-pointer"
          >
            Customize
          </button>
        )}
      </div>
    );
  } catch (err: any) {
    return (
      <div className="w-full bg-orange-950/40 border border-orange-900 rounded-2xl p-4 text-xs font-mono text-orange-200">
        ⚠️ ProfileHeader Render Crash: {err.message || String(err)}
      </div>
    );
  }
};

export default ProfileHeader;
