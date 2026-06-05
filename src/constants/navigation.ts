import React from 'react';
import { Home, Sparkles, FolderHeart, Users, ShieldAlert, LogIn, UserPlus, Gift } from 'lucide-react';

export interface RouteConfig {
  path: string;
  label: string;
  isProtected: boolean;
  hideHeader?: boolean;
  hideNav?: boolean;
  title: string;
  icon: React.ComponentType<any>;
}

export const ROUTES = {
  HOME: '/',
  DRAW: '/draw',
  EVENTS: '/draw/events',
  COLLECTION: '/collection',
  SQUAD: '/squad',
  PROFILE: '/profile',
  DAILY_REWARDS: '/daily-rewards',
  LOGIN: '/login',
  SIGNUP: '/signup',
  PUBLIC_PROFILE: '/u/:username',
  ADMIN_DASHBOARD: '/admin',
  ADMIN_CARDS: '/admin/cards',
  ADMIN_CARD_CREATE: '/admin/cards/create',
  ADMIN_CARD_EDIT: '/admin/cards/:slug/edit',
} as const;

export const ROUTE_CONFIGS: Record<string, RouteConfig> = {
  '/u/:username': {
    path: '/u/:username',
    label: 'Manager Profile',
    isProtected: false,
    title: 'MANAGER CARD',
    icon: ShieldAlert,
  },
  [ROUTES.HOME]: {
    path: ROUTES.HOME,
    label: 'Home',
    isProtected: false,
    title: 'A10 LEAGUE',
    icon: Home,
  },
  [ROUTES.DRAW]: {
    path: ROUTES.DRAW,
    label: 'Draw',
    isProtected: false,
    title: 'BALL DRAFTS',
    icon: Sparkles,
  },
  [ROUTES.COLLECTION]: {
    path: ROUTES.COLLECTION,
    label: 'Collection',
    isProtected: false,
    title: 'MY BALLS',
    icon: FolderHeart,
  },
  [ROUTES.SQUAD]: {
    path: ROUTES.SQUAD,
    label: 'Squad',
    isProtected: true,
    title: 'SQUAD BUILDER',
    icon: Users,
  },
  [ROUTES.PROFILE]: {
    path: ROUTES.PROFILE,
    label: 'Profile',
    isProtected: true,
    title: 'MANAGER PROFILE',
    icon: ShieldAlert,
  },
  [ROUTES.DAILY_REWARDS]: {
    path: ROUTES.DAILY_REWARDS,
    label: 'Daily Reward',
    isProtected: true,
    title: 'DAILY REWARDS',
    icon: Gift,
  },
  [ROUTES.LOGIN]: {
    path: ROUTES.LOGIN,
    label: 'Login',
    isProtected: false,
    hideHeader: true,
    hideNav: true,
    title: 'SIGN IN',
    icon: LogIn,
  },
  [ROUTES.SIGNUP]: {
    path: ROUTES.SIGNUP,
    label: 'Signup',
    isProtected: false,
    hideHeader: true,
    hideNav: true,
    title: 'REGISTER',
    icon: UserPlus,
  },
};

export const NAVIGATION_ITEMS = [
  ROUTE_CONFIGS[ROUTES.HOME],
  ROUTE_CONFIGS[ROUTES.DRAW],
  ROUTE_CONFIGS[ROUTES.COLLECTION],
  ROUTE_CONFIGS[ROUTES.SQUAD],
  ROUTE_CONFIGS[ROUTES.PROFILE],
];
