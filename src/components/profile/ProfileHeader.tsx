import React from 'react';
import { ShieldCheck, Calendar, Shield } from 'lucide-react';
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
    const AvatarIcon = avatarPreset.icon || Shield;

    // Evaluate online state: active within past 5 minutes
    let isOnline = false;
    if (profile.lastActiveAt && !isNaN(new Date(profile.lastActiveAt).getTime())) {
      const diffMs = Date.now() - new Date(profile.lastActiveAt).getTime();
      isOnline = diffMs < 5 * 60 * 1000; // 5 minutes
    }

    let formattedLastActive = 'OFFLINE';
    if (isOnline) {
      formattedLastActive = 'ACTIVE NOW';
    } else if (profile.lastActiveAt && !isNaN(new Date(profile.lastActiveAt).getTime())) {
      const date = new Date(profile.lastActiveAt);
      formattedLastActive = `LAST ACTIVE: ${date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })}`;
    }

    return (
      <div className="w-full bg-slate-950/60 border border-slate-900 rounded-3xl overflow-hidden shadow-2xl relative flex flex-col">
        {/* 1. Profile Banner Header Background */}
        <div className={`w-full h-32 bg-gradient-to-r ${bannerPreset.gradient} relative overflow-hidden flex items-end justify-between px-5 pb-3`}>
          {/* Decorative Grid Patterns */}
          <div className={`absolute inset-0 ${bannerPreset.overlayClass || ''} opacity-30`} />
          
          {/* Soft Radial Ambient Lighting */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.05)_0%,transparent_50%)]" />

          {/* Dynamic Activity/Online Glow Indicator */}
          <div className="absolute top-4 right-4 flex items-center gap-1.5 bg-slate-950/70 border border-slate-800/80 px-2.5 py-1 rounded-full backdrop-blur-sm">
            <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500 shadow-[0_0_8px_#10b981]' : 'bg-slate-500'}`} />
            <span className="text-[9px] font-black text-slate-300 uppercase tracking-widest">{formattedLastActive}</span>
          </div>

          {/* Edit Profile Button Overlay */}
          {isEditable && onEditClick && (
            <button
              onClick={onEditClick}
              className="absolute top-4 left-4 text-[10px] font-black uppercase tracking-wider bg-slate-950/80 hover:bg-slate-900 border border-slate-800 text-slate-300 hover:text-slate-100 px-3 py-1.5 rounded-xl transition-all hover:scale-105 active:scale-95 cursor-pointer outline-none focus-visible:ring-1 focus-visible:ring-emerald-400"
            >
              Customize
            </button>
          )}
        </div>

        {/* 2. Profile Details & Avatar section */}
        <div className="px-5 pt-0 pb-5 relative flex flex-col">
          {/* Floating Avatar */}
          <div className="flex justify-between items-end -translate-y-9 h-6 px-1 mb-3">
            <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${avatarPreset.gradient} border-4 ${avatarPreset.borderColor} flex items-center justify-center ${avatarPreset.textColor} shadow-lg shadow-black/50 transform rotate-3 hover:rotate-0 transition-transform duration-300`}>
              <AvatarIcon className="w-10 h-10 drop-shadow-[0_2px_5px_rgba(0,0,0,0.5)]" />
            </div>

            {/* Quick Info Badges */}
            <div className="flex gap-2.5">
              <div className="bg-slate-900/80 border border-slate-850 rounded-xl px-3 py-1.5 text-center flex flex-col justify-center min-w-[64px]">
                <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">OVR Power</span>
                <span className="text-sm font-black text-emerald-400 leading-none">{profile.squadPower}</span>
              </div>
              <div className="bg-slate-900/80 border border-slate-850 rounded-xl px-3 py-1.5 text-center flex flex-col justify-center min-w-[64px]">
                <span className="text-[8px] font-bold text-slate-500 uppercase tracking-widest">Vault Balls</span>
                <span className="text-sm font-black text-amber-500 leading-none">{profile.collectionCount}</span>
              </div>
            </div>
          </div>

          {/* Display name and username */}
          <div className="flex flex-col mb-4">
            <div className="flex items-center gap-1.5">
              <h2 className="text-xl font-black text-white uppercase tracking-tight leading-tight">
                {profile.displayName || profile.username}
              </h2>
              {ShieldCheck ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400 drop-shadow-[0_0_3px_rgba(16,185,129,0.3)]" />
              ) : (
                <span className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 font-extrabold text-[8px]">✓</span>
              )}
            </div>
            <span className="text-xs text-slate-400 font-medium">@{profile.username}</span>
            
            {profile.bio && (
              <p className="text-[11px] text-slate-350 leading-relaxed mt-2 border-l border-slate-800 pl-2 max-w-[90%]">
                {profile.bio}
              </p>
            )}
          </div>

          {/* Progression tracker */}
          <div className="flex flex-col gap-1.5 border-t border-slate-900 pt-3">
            <div className="flex justify-between items-center text-[10px] font-black text-slate-400 uppercase tracking-wider">
              <span className="text-emerald-400 font-extrabold bg-emerald-950/30 px-2 py-0.5 rounded border border-emerald-900/30">
                LEVEL {levelData.level}
              </span>
              <span className="font-mono text-slate-500">
                {levelData.xpInCurrentLevel} / {levelData.xpNeededForNextLevel} XP
              </span>
            </div>

            <div className="w-full h-2.5 rounded-full bg-slate-950 border border-slate-900 p-0.5 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full transition-all duration-500 shadow-[0_0_6px_#10b981]"
                style={{ width: `${levelData.percentage}%` }}
              />
            </div>
          </div>

          {/* Account age info footer */}
          <div className="flex items-center gap-1 text-[9px] text-slate-500 font-bold uppercase tracking-wider mt-3">
            {Calendar ? (
              <Calendar className="w-3 h-3 text-slate-600" />
            ) : (
              <span className="text-xs">📅</span>
            )}
            <span>
              Joined:{' '}
              {profile.createdAt && !isNaN(new Date(profile.createdAt).getTime())
                ? new Date(profile.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long' })
                : 'New Manager'}
            </span>
          </div>
        </div>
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
