import fs from 'fs';
import path from 'path';

// Helper to normalize strings for filesystem slugs
function normalizeAssetName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

// Clean alphanumeric string for match comparisons
function cleanNameForMatch(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Fuzzy check to match filenames to character names
function isFuzzyMatch(charName: string, fileName: string): boolean {
  const cName = cleanNameForMatch(charName);
  const fName = cleanNameForMatch(fileName)
    .replace('webp', '')
    .replace('mp3', '')
    .replace('png', '')
    .replace('jpg', '');
  
  if (cName === fName) return true;
  if (cName.includes(fName) || fName.includes(cName)) return true;
  if (cName.substring(0, 5) === fName.substring(0, 5)) return true;
  return false;
}

// Setup input/output paths
const REFORGED_DIR = path.resolve('Reforged');
const DETAILS_FILE = path.join(REFORGED_DIR, 'carddetials.txt'); // Note filesystem spelling
const CARDS_OUT_DIR = path.resolve('public/assets/cards');
const SOUNDS_OUT_DIR = path.resolve('public/assets/sounds');
const SEED_OUT_FILE = path.resolve('supabase/seeds/cards_seed.sql');
const MOCK_DATA_OUT_FILE = path.resolve('src/services/cards/mockCardsData.ts');

async function importAssets() {
  console.log('--- Starting Reforged Asset Import ---');

  if (!fs.existsSync(DETAILS_FILE)) {
    console.error(`Error: Metadata file not found at ${DETAILS_FILE}`);
    process.exit(1);
  }

  // Ensure directories exist
  fs.mkdirSync(CARDS_OUT_DIR, { recursive: true });
  fs.mkdirSync(SOUNDS_OUT_DIR, { recursive: true });

  // Read metadata file
  const detailsText = fs.readFileSync(DETAILS_FILE, 'utf-8');
  const lines = detailsText.split(/\r?\n/);

  // Scan all asset files in Reforged recursively
  const allReforgedFiles: string[] = [];
  function scanDir(dir: string) {
    const items = fs.readdirSync(dir);
    for (const item of items) {
      const fullPath = path.join(dir, item);
      if (fs.statSync(fullPath).isDirectory()) {
        scanDir(fullPath);
      } else {
        allReforgedFiles.push(fullPath);
      }
    }
  }
  scanDir(REFORGED_DIR);

  interface ParsedCard {
    id: string;
    slug: string;
    name: string;
    rarity: string;
    attack: number;
    defence: number;
    power: number;
    position: string;
    image_path: string;
    sound_path: string;
    collection: string;
    limited: boolean;
    release_type: string;
  }

  const parsedCards: ParsedCard[] = [];
  let currentRarity = 'white';

  const rarityMap: Record<string, string> = {
    'white cards=': 'white',
    'bronze cards=': 'bronze',
    'silver cards=': 'silver',
    'gold cards=': 'gold',
    'black cards=': 'black',
    'legend cards=': 'legend',
  };

  // Fixed stable UUID mapping
  const idMap: Record<string, string> = {
    georgekutty: '00000000-0000-0000-0000-000000000001',
    chaandhupottu: '00000000-0000-0000-0000-000000000002',
    vasu_annan: '00000000-0000-0000-0000-000000000003',
    rajamanikyam: '00000000-0000-0000-0000-000000000004',
    aadu_thoma: '00000000-0000-0000-0000-000000000005',
    bilal: '00000000-0000-0000-0000-000000000006',
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    // Check rarity block header
    const lowerLine = trimmed.toLowerCase();
    if (rarityMap[lowerLine]) {
      currentRarity = rarityMap[lowerLine];
      continue;
    }

    // Parse player definition e.g. Georgekutty:att-47/def-55/ovr-50
    if (trimmed.includes(':')) {
      const parts = trimmed.split(':');
      const name = parts[0].trim();
      const statsStr = parts[1].trim();

      const attMatch = statsStr.match(/att-(\d+)/i);
      const defMatch = statsStr.match(/def-(\d+)/i);
      const ovrMatch = statsStr.match(/ovr-(\d+)/i);

      if (!attMatch || !defMatch || !ovrMatch) {
        console.warn(`Warning: Skipping unparseable stats line: ${line}`);
        continue;
      }

      const attack = parseInt(attMatch[1], 10);
      const defence = parseInt(defMatch[1], 10);
      const power = parseInt(ovrMatch[1], 10);

      // Preferred position rule assignment
      let position = 'cmf';
      if (Math.abs(attack - defence) <= 5) {
        position = 'cmf';
      } else if (attack > defence) {
        position = 'cf';
      } else {
        position = 'cb';
      }

      const baseSlug = normalizeAssetName(name);
      const id = idMap[baseSlug] || `00000000-0000-0000-0000-${Math.random().toString(10).slice(2,14).padStart(12, '0')}`;
      const slug = `${baseSlug}_${currentRarity}`;

      // Search matching image
      let image_path = '';
      const matchingImageFile = allReforgedFiles.find((f) => {
        const ext = path.extname(f).toLowerCase();
        const base = path.parse(f).name;
        const isImg = ext === '.webp' || ext === '.png' || ext === '.jpg';
        return isImg && isFuzzyMatch(name, base);
      });

      if (matchingImageFile) {
        const ext = path.extname(matchingImageFile).toLowerCase();
        const destName = `${baseSlug}${ext}`;
        const destPath = path.join(CARDS_OUT_DIR, destName);
        fs.copyFileSync(matchingImageFile, destPath);
        image_path = `/assets/cards/${destName}`;
        console.log(`Copied Image: ${path.basename(matchingImageFile)} -> ${image_path}`);
      } else {
        console.warn(`Warning: Image asset missing for character: "${name}"`);
      }

      // Search matching sound
      let sound_path = '';
      const matchingSoundFile = allReforgedFiles.find((f) => {
        const ext = path.extname(f).toLowerCase();
        const base = path.parse(f).name;
        const isSnd = ext === '.mp3';
        return isSnd && isFuzzyMatch(name, base);
      });

      if (matchingSoundFile) {
        const destName = `${baseSlug}.mp3`;
        const destPath = path.join(SOUNDS_OUT_DIR, destName);
        fs.copyFileSync(matchingSoundFile, destPath);
        sound_path = `/assets/sounds/${destName}`;
        console.log(`Copied Sound: ${path.basename(matchingSoundFile)} -> ${sound_path}`);
      } else {
        console.log(`Info: No voice preview MP3 found for character: "${name}"`);
      }

      parsedCards.push({
        id,
        slug,
        name,
        rarity: currentRarity,
        attack,
        defence,
        power,
        position,
        image_path,
        sound_path,
        collection: currentRarity === 'legend' || currentRarity === 'black' ? 'Superstars' : 'Standard Collection',
        limited: currentRarity === 'legend',
        release_type: currentRarity === 'legend' ? 'limited' : 'standard',
      });
    }
  }

  // 1. Generate supabase/seeds/cards_seed.sql
  let sqlContent = `-- Seed starter cards from Reforged assets for A10\n`;
  sqlContent += `INSERT INTO public.cards (id, slug, name, rarity, power, position, image_path, sound_path, collection, limited, release_type)\nVALUES\n`;

  const valueRows = parsedCards.map((c) => {
    return `  (
    '${c.id}',
    '${c.slug}',
    '${c.name}',
    '${c.rarity}'::public.rarity_type,
    ${c.power},
    '${c.position}'::public.position_type,
    '${c.image_path}',
    '${c.sound_path}',
    '${c.collection}',
    ${c.limited},
    '${c.release_type}'::public.release_type
  )`;
  });

  sqlContent += valueRows.join(',\n') + '\n';
  sqlContent += `ON CONFLICT (slug) DO UPDATE\nSET\n`;
  sqlContent += `  name = EXCLUDED.name,\n`;
  sqlContent += `  rarity = EXCLUDED.rarity,\n`;
  sqlContent += `  power = EXCLUDED.power,\n`;
  sqlContent += `  position = EXCLUDED.position,\n`;
  sqlContent += `  image_path = EXCLUDED.image_path,\n`;
  sqlContent += `  sound_path = EXCLUDED.sound_path,\n`;
  sqlContent += `  collection = EXCLUDED.collection,\n`;
  sqlContent += `  limited = EXCLUDED.limited,\n`;
  sqlContent += `  release_type = EXCLUDED.release_type,\n`;
  sqlContent += `  updated_at = NOW();\n`;

  fs.writeFileSync(SEED_OUT_FILE, sqlContent, 'utf-8');
  console.log(`Generated Seed File: ${SEED_OUT_FILE}`);

  // 2. Generate src/services/cards/mockCardsData.ts
  let tsContent = `// Auto-generated Reforged mock data. Do NOT edit directly.\n`;
  tsContent += `import type { Card, UserCard } from '@/types';\n\n`;

  tsContent += `export const MOCK_CARDS: Card[] = [\n`;
  for (const c of parsedCards) {
    tsContent += `  {\n`;
    tsContent += `    id: '${c.id}',\n`;
    tsContent += `    slug: '${c.slug}',\n`;
    tsContent += `    name: '${c.name}',\n`;
    tsContent += `    rarity: '${c.rarity}' as any,\n`;
    tsContent += `    power: ${c.power},\n`;
    tsContent += `    position: '${c.position}' as any,\n`;
    tsContent += `    image_path: '${c.image_path}',\n`;
    tsContent += `    sound_path: '${c.sound_path}',\n`;
    tsContent += `    collection: '${c.collection}',\n`;
    tsContent += `    limited: ${c.limited},\n`;
    tsContent += `    release_type: '${c.release_type}' as any,\n`;
    tsContent += `    attackingPower: ${c.attack},\n`;
    tsContent += `    defendingPower: ${c.defence},\n`;
    tsContent += `    created_at: new Date().toISOString(),\n`;
    tsContent += `    updated_at: new Date().toISOString(),\n`;
    tsContent += `  },\n`;
  }
  tsContent += `];\n\n`;

  // Generate starting UserCards for manager
  tsContent += `export const MOCK_USER_CARDS: UserCard[] = [\n`;
  parsedCards.forEach((c, idx) => {
    // Equipping first 3 cards by default in mock squad
    const isEquipped = idx === 0 || idx === 2 || idx === 3 || idx === 4; // Georgekutty, Vasu annan, Rajamanikyam, Aadu thoma
    const mockUserCardId = `${c.rarity}-${idx + 1}`;
    
    tsContent += `  {\n`;
    tsContent += `    id: '${mockUserCardId}',\n`;
    tsContent += `    user_id: '00000000-0000-0000-0000-000000000000',\n`;
    tsContent += `    card_id: '${c.id}',\n`;
    tsContent += `    card: MOCK_CARDS[${idx}],\n`;
    tsContent += `    obtained_at: new Date().toISOString(),\n`;
    tsContent += `    equipped: ${isEquipped},\n`;
    tsContent += `    locked: false,\n`;
    tsContent += `  },\n`;
  });
  tsContent += `];\n`;

  fs.writeFileSync(MOCK_DATA_OUT_FILE, tsContent, 'utf-8');
  console.log(`Generated Mock Data File: ${MOCK_DATA_OUT_FILE}`);

  console.log('--- Reforged Asset Import Completed Successfully ---');
}

importAssets().catch((err) => {
  console.error('Import failed with error:', err);
  process.exit(1);
});
