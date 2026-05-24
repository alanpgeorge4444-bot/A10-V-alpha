// A10 Route Constants and Configuration
import { ROUTES as CONST_ROUTES, RARITIES as CONST_RARITIES } from '@/constants';

export const ROUTES = CONST_ROUTES;
export type RouteType = typeof ROUTES[keyof typeof ROUTES];

export const APP_NAME = 'A10';

export const RARITIES = CONST_RARITIES;
