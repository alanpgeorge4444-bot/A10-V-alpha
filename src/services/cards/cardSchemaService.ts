import type { Card } from '@/types';

const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
              (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

const parseBool = (val: any, defaultVal: boolean): boolean => {
  if (val === undefined || val === null) return defaultVal;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.toLowerCase() === 'true';
  return Boolean(val);
};

/**
 * Normalizes a raw card object (whether static, database record, or malformed mock)
 * into a structured, unified, and safe Card object instance.
 */
export const normalizeCard = (raw: any): Card => {
  if (!raw) {
    if (isDev) {
      console.warn('[DEV-DIAGNOSTIC] Card schema validation warning: Received null/undefined card raw input');
    }
    return getFallbackCard();
  }

  const id = raw.id || `fallback-id-${Math.random().toString(36).substring(2, 9)}`;
  const slug = raw.slug || 'fallback-slug';
  const name = raw.name || 'Unknown Player';
  
  // Rarity validation & fallback
  let rarity = raw.rarity || 'bronze';
  const validRarities = ['white', 'bronze', 'silver', 'gold', 'black', 'legend'];
  if (!validRarities.includes(rarity.toLowerCase())) {
    if (isDev) {
      console.warn(`[DEV-DIAGNOSTIC] Card schema validation warning: Invalid rarity "${rarity}" for card "${name}"`);
    }
    rarity = 'bronze';
  }

  // Position validation & fallback
  let position = raw.position || 'cb';
  const validPositions = ['gk', 'cb', 'lb', 'rb', 'dmf', 'cmf', 'amf', 'lwf', 'rwf', 'cf'];
  if (!validPositions.includes(position.toLowerCase())) {
    if (isDev) {
      console.warn(`[DEV-DIAGNOSTIC] Card schema validation warning: Invalid position "${position}" for card "${name}"`);
    }
    position = 'cb';
  }

  // OVR / Power resolution
  const overall = Number(raw.overall ?? raw.power ?? 50);
  const power = overall; // Maintain dual compatibility

  // ATT / DEF resolution and safety checks
  let attackingPower = Number(raw.attackingPower ?? raw.attacking_power ?? 50);
  let defendingPower = Number(raw.defendingPower ?? raw.defending_power ?? 50);

  // Bounds constraint checks: 1 to 99
  if (isNaN(attackingPower) || attackingPower < 1 || attackingPower > 99) {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Malformed card fallback applied: Attacking power out of bounds', { name, attackingPower });
    }
    attackingPower = 50;
  }
  if (isNaN(defendingPower) || defendingPower < 1 || defendingPower > 99) {
    if (isDev) {
      console.log('[DEV-DIAGNOSTIC] Malformed card fallback applied: Defending power out of bounds', { name, defendingPower });
    }
    defendingPower = 50;
  }

  // Image assets resolution: support image_url (DB), image_path (Static), image, etc.
  let image_url = raw.image_url || raw.image_path || raw.image || '/assets/cards/placeholder.png';
  let image_path = raw.image_path || raw.image_url || raw.image || '/assets/cards/placeholder.png';
  let image = raw.image || raw.image_url || raw.image_path || '/assets/cards/placeholder.png';

  // Audio assets resolution
  let sound_path = raw.sound_path || raw.audio_url || raw.audio || '';
  let audio_url = raw.audio_url || raw.sound_path || raw.audio || null;
  let audio = raw.audio || raw.audio_url || raw.sound_path || null;

  const collection = raw.collection || 'Standard';
  const limited = Boolean(raw.limited ?? false);
  const release_type = raw.release_type || raw.releaseType || 'standard';
  const created_at = raw.created_at || raw.createdAt || new Date().toISOString();
  const updated_at = raw.updated_at || raw.updatedAt || new Date().toISOString();
  const details = raw.details || null;
  const is_active = parseBool(raw.is_active ?? raw.isActive, true);

  const available_in_standard_pool = parseBool(raw.available_in_standard_pool, true);
  const available_in_starter_pool = parseBool(raw.available_in_starter_pool, rarity === 'white');
  const hidden_from_recruit = parseBool(raw.hidden_from_recruit, false);
  const event_only = parseBool(raw.event_only, false);

  const normalized: Card = {
    id,
    slug,
    name,
    rarity,
    power,
    overall,
    position,
    image_path,
    image_url,
    sound_path,
    audio_url,
    collection,
    limited,
    release_type,
    created_at,
    updated_at,
    attackingPower,
    defendingPower,
    details,
    is_active,
    image,
    audio,
    available_in_standard_pool,
    available_in_starter_pool,
    hidden_from_recruit,
    event_only,
  };

  const isStatic = raw.image_path && !raw.image_path.startsWith('http') && !raw.image_path.startsWith('blob:');

  if (isDev) {
    console.log('[DEV-DIAGNOSTIC] catalogValue deprecated');
    if (!is_active) {
      console.log(`[DEV-DIAGNOSTIC] normalizeCard preserved disabled state: ${name} (${slug})`);
    } else {
      console.log(`[DEV-DIAGNOSTIC] Hydrated card active state: ${name} (${slug})`);
    }
    if (isStatic) {
      console.log(`[DEV-DIAGNOSTIC] Static card normalized: ${name} (${slug})`);
    } else {
      console.log(`[DEV-DIAGNOSTIC] Database card normalized: ${name} (${slug})`);
    }
  }

  return normalized;
};

/**
 * Maps a static mock card item into a unified Card object.
 */
export const mapStaticCard = (raw: any): Card => {
  return normalizeCard(raw);
};

/**
 * Maps a database raw card row into a unified Card object.
 */
export const mapDatabaseCard = (raw: any): Card => {
  return normalizeCard(raw);
};

/**
 * Generates an extreme fallback card object to prevent application crashes.
 */
const getFallbackCard = (): Card => {
  return {
    id: 'fallback-card-id',
    slug: 'fallback-placeholder',
    name: 'Placeholder Star',
    rarity: 'bronze',
    power: 50,
    overall: 50,
    position: 'cb',
    image_path: '/assets/cards/placeholder.png',
    image_url: '/assets/cards/placeholder.png',
    sound_path: '',
    collection: 'Standard',
    limited: false,
    release_type: 'standard',
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    attackingPower: 50,
    defendingPower: 50,
    is_active: true,
  };
};

/**
 * Resolves the primary image file path/URL for visual display of a collectible card.
 * Priority: card.image_url ?? card.image ?? card.image_path
 */
export const getResolvedCardImage = (card: Card): string => {
  const resolved = card.image_url ?? card.image ?? card.image_path ?? '/assets/cards/placeholder.png';
  
  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  if (isDev) {
    console.log('[DEV-DIAGNOSTIC] Resolved runtime image asset:', resolved);
  }
  return resolved;
};

/**
 * Resolves the primary voice soundBOARD audio file path/URL of a card.
 * Priority: card.audio_url ?? card.audio ?? card.sound_path
 */
export const getResolvedCardAudio = (card: Card): string => {
  const resolved = card.audio_url ?? card.audio ?? card.sound_path ?? '';
  
  const isDev = (typeof (globalThis as any).process !== 'undefined' && (globalThis as any).process.env?.NODE_ENV === 'development') || 
                (typeof import.meta !== 'undefined' && import.meta.env?.DEV);

  if (isDev && resolved) {
    console.log('[DEV-DIAGNOSTIC] Resolved runtime audio asset:', resolved);
  }
  return resolved;
};
