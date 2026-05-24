import { Target, Trophy, Sparkles, Shield, Crown } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface AvatarPreset {
  id: string;
  name: string;
  gradient: string;
  borderColor: string;
  textColor: string;
  icon: LucideIcon;
}

export interface BannerPreset {
  id: string;
  name: string;
  gradient: string;
  overlayClass?: string;
  textColor: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'avatar_1',
    name: 'Shadow Striker',
    gradient: 'from-slate-800 to-zinc-950',
    borderColor: 'border-slate-700',
    textColor: 'text-slate-400',
    icon: Target,
  },
  {
    id: 'avatar_2',
    name: 'Golden Gloves',
    gradient: 'from-amber-500 to-yellow-600',
    borderColor: 'border-amber-400',
    textColor: 'text-yellow-100',
    icon: Trophy,
  },
  {
    id: 'avatar_3',
    name: 'The Maestro',
    gradient: 'from-emerald-500 to-teal-800',
    borderColor: 'border-emerald-400',
    textColor: 'text-emerald-100',
    icon: Sparkles,
  },
  {
    id: 'avatar_4',
    name: 'Iron Wall',
    gradient: 'from-cyan-500 to-blue-800',
    borderColor: 'border-cyan-400',
    textColor: 'text-cyan-100',
    icon: Shield,
  },
  {
    id: 'avatar_5',
    name: 'Pitch King',
    gradient: 'from-purple-600 to-indigo-800',
    borderColor: 'border-purple-400',
    textColor: 'text-purple-100',
    icon: Crown,
  },
];

export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: 'banner_default',
    name: 'Pitch Grid',
    gradient: 'from-emerald-950 via-teal-900 to-slate-950',
    overlayClass: 'bg-[linear-gradient(rgba(16,185,129,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(16,185,129,0.05)_1px,transparent_1px)] bg-[size:16px_16px]',
    textColor: 'text-emerald-400',
  },
  {
    id: 'banner_neon',
    name: 'Neon Field',
    gradient: 'from-cyan-900 via-emerald-800 to-slate-900',
    overlayClass: 'bg-[radial-gradient(circle_at_center,rgba(6,182,212,0.15)_0%,transparent_70%)]',
    textColor: 'text-cyan-400',
  },
  {
    id: 'banner_gold',
    name: 'Golden Arena',
    gradient: 'from-amber-950 via-yellow-900 to-slate-950',
    overlayClass: 'bg-[radial-gradient(circle_at_center,rgba(234,179,8,0.12)_0%,transparent_60%)] bg-[size:8px_8px]',
    textColor: 'text-amber-400',
  },
  {
    id: 'banner_legend',
    name: 'Glory Purple',
    gradient: 'from-purple-950 via-fuchsia-900 to-slate-950',
    overlayClass: 'bg-[radial-gradient(circle_at_center,rgba(168,85,247,0.15)_0%,transparent_80%)] bg-[linear-gradient(rgba(168,85,247,0.02)_1px,transparent_1px)] bg-[size:24px_24px]',
    textColor: 'text-purple-400',
  },
];
