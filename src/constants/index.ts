import { QUERY_KEYS } from './queryKeys';
import { ROUTES, NAVIGATION_ITEMS } from './navigation';

export const RARITIES = {
  WHITE: 'white',
  BRONZE: 'bronze',
  SILVER: 'silver',
  GOLD: 'gold',
  BLACK: 'black',
  LEGEND: 'legend',
} as const;

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'a10_auth_token',
  USER_SESSION: 'a10_user_session',
  SETTINGS: 'a10_app_settings',
} as const;

export const APP_CONFIG = {
  NAME: 'A10 LEAGUE',
  VERSION: '0.2.0-beta',
  STARTER_CREDITS: 500,
  DRAW_COST_STANDARD: 50,
  DRAW_COST_LEGEND: 150,
  ASSETS_MAX_FILE_SIZE_BYTES: 3 * 1024 * 1024, // 3MB Upload limit guidelines
} as const;

export { QUERY_KEYS, ROUTES, NAVIGATION_ITEMS };
export * from './navigation';

