# A10 System Development & Coding Standards

This document establishes the official coding standards, architectural guardrails, folder structures, database rules, and AI-assisted workflow conventions for the **A10** mobile-first squad-building social game. 

All development—whether conducted by solo human engineers or AI coding assistants—must strictly adhere to these guidelines to ensure long-term scalability, codebase maintainability, and visual excellence.

---

## 1. Project Development Philosophy

The development of A10 revolves around five core architectural pillars:

* **Scalability-First Mindset**: Design every database query, card transaction, and state update under the assumption that the platform will scale to millions of players. Use database indexes, stateless API patterns, strict server authorization, and atomic transactions.
* **Mobile-First Approach**: The desktop viewport is treated as a secondary visualization wrapper. All styling, layouts, touch interactions, font clamp rates, and dynamic layouts are built primary-mode for mobile screen viewports (`320px` to `480px`).
* **Modular Architecture**: Separate presentational components from core state coordination. Logic is abstracted into standard React custom hooks; UI renders rely on predictable, declarative, component-scoped properties.
* **Simplicity Before Complexity**: Do not implement enterprise-level architectural boilerplate unless absolutely required. Avoid multi-layered interface wrappers, complex dependency-injection libraries, or multi-nested wrapper components. Favor lightweight, highly readable, and clean standard patterns.
* **Feature Expansion Strategy**: Anticipate growth. Use PostgreSQL `JSONB` fields for high-variance meta, relational links for primary keys, and dynamic asset path resolvers to enable adding game elements without rewriting database tables.

---

## 2. Coding Standards

A10 enforces strict linting, coding style, and component formatting protocols.

### 2.1 TypeScript Configuration
* **Strict Type Safety**: TypeScript must be configured with `strict: true`. The use of `any` is strictly forbidden.
* **Interface Prefixes**: Use clean, descriptive naming conventions for types and interfaces:
  ```typescript
  interface CardInstance {
    id: string;
    cardId: string;
    level: number;
    customName?: string;
  }
  ```
* **Schema Definition**: Ensure frontend type structures mirror the Supabase/PostgreSQL schema definitions exactly.

### 2.2 Functional React Components
* **Declaration Style**: Use explicit ES6 arrow functions with typed React definitions:
  ```typescript
  import React from 'react';

  interface GlassButtonProps {
    label: string;
    onClick: () => void;
    disabled?: boolean;
  }

  export const GlassButton: React.FC<GlassButtonProps> = ({ label, onClick, disabled = false }) => {
    return (
      <button 
        onClick={onClick} 
        disabled={disabled}
        className="w-full h-12 rounded-xl bg-slate-900/50 border border-slate-700/50 backdrop-blur-md text-slate-100 active:scale-95 transition-all duration-200"
      >
        {label}
      </button>
    );
  };
  ```
* **Class Components**: Class-based React components are completely forbidden.

### 2.3 Hooks-Based Architecture
* **Decoupled Logic**: React components must not contain complex business math, direct database fetch scripts, or raw event orchestration. Component responsibilities are strictly restricted to UI representation and calling abstracted custom hooks (e.g., `useSquadEditor`).

### 2.4 Readability & Clean Code
* **Self-Documenting Naming**: Name variables, functions, and files precisely based on their exact intent (e.g., `calculateSynergyBonus` instead of `getBonus`).
* **JSDoc Specifications**: Document all utility methods, helper math, and hooks:
  ```typescript
  /**
   * Calculates the synergy chemistry bonus between two cards on the pitch.
   * @param cardA The primary player instance
   * @param cardB The adjacent player instance
   * @returns A flat integer value representing the added chemistry points
   */
  export const calculateSynergy = (cardA: CardInstance, cardB: CardInstance): number => {
    -- Logic goes here
  };
  ```

---

## 3. Folder Structure Rules

The repository follows a clean, modular structure. AI assistants must never create files outside of these designated root folders.

```
c:/c/A10/
├── supabase/                # Supabase configuration and DB schemas
│   ├── migrations/          # Incremental migration SQL script logs
│   ├── functions/           # TypeScript serverless edge functions
│   └── config.toml          # Central Supabase configuration file
│
├── src/                     # React Application Root
│   ├── assets/              # Client-bundled icons and global styling files
│   │   ├── icons/           # Pure SVG UI interface icons
│   │   └── styles/          # Base styling configuration sheets
│   │
│   ├── components/          # Reusable UI component blocks
│   │   ├── common/          # Atomic components (Buttons, Inputs, Loaders)
│   │   ├── layout/          # Dynamic Shell pieces (Header, Navigation)
│   │   └── game/            # Game specific elements (CardTile, PitchGrid)
│   │
│   ├── context/             # Global React state context managers
│   │
│   ├── hooks/               # Custom lifecycle hooks encapsulating logic
│   │
│   ├── lib/                 # Core client wrappers (Supabase client singleton)
│   │
│   ├── pages/               # Primary application view assemblies
│   │   ├── Dashboard/       # Main overview screen
│   │   ├── Collection/      # Card inventory gallery
│   │   ├── Squad/           # Tactical squad-building pitch
│   │   ├── Draw/            # Gacha animated pull zone
│   │   └── Leaderboard/     # Real-time player ranking list
│   │
│   ├── services/            # Supabase API abstraction and querying layers
│   │
│   ├── store/               # Zustand local state models
│   │
│   ├── types/               # Global TypeScript interface sheets
│   │
│   └── utils/               # Pure helper calculations (chemistry, math)
│
├── tailwind.config.js       # Core Tailwind Design Tokens & variables
├── tsconfig.json            # Strict TypeScript configuration sheet
└── vite.config.ts           # React build configuration script
```

---

## 4. File Naming Conventions

Maintain strict, consistent capitalization rules across all file trees.

| Component Category | Naming Standard | Example |
| :--- | :--- | :--- |
| **React Components** | `PascalCase` | `GlassCard.tsx`, `SquadPitch.tsx` |
| **Custom Hooks** | `camelCase` (must start with `use`) | `useSquadEditor.ts`, `useGachaDraw.ts` |
| **Utility Modules** | `camelCase` | `chemistryCalculator.ts`, `formatters.ts` |
| **Database Migrations**| `snake_case` (prefixed with serial) | `0001_create_profiles.sql` |
| **CSS / Styling** | `lowercase-kebab-case` | `global-overrides.css` |
| **Zustand Stores** | `camelCase` (suffixed with `Store`) | `useUserStore.ts`, `useUiStore.ts` |
| **Media Assets** | `lowercase-kebab-case` (matching name) | `aaduthoma.webp`, `aaduthoma.mp3` |

---

## 5. React Architecture Rules

To maintain high performance and prevent code bloat, all React development must follow these rules:

* **Page Component Responsibilities**: Page containers (e.g., `src/pages/Squad/index.tsx`) act as coordinate boards. They call custom hooks to load database state, display loading views, and assemble presentational sub-components. They must not include inline business logic, direct fetch statements, or styled HTML trees.
* **Presentational UI Components**: Component elements within `src/components/` must be pure and stateless. They receive props, execute style logic via Tailwind, and trigger parent handler functions on user clicks.
* **Composition-First Architecture**: Avoid writing large list parameters for layout structures. Leverage React's `children` prop to wrap views inside standard visual elements (like `GlassCard` or `ScrollContainer`).
* **Prop Destructuring**: Always destructure props directly inside the function signature. Establish readable default fallbacks for optional elements:
  ```typescript
  export const StatIndicator: React.FC<{ value: number; label: string; color?: string }> = ({ 
    value, 
    label, 
    color = 'bg-emerald-500' 
  }) => { ... };
  ```

---

## 6. State Management Rules

A10 uses two complementary state engines. Mixing their roles is forbidden.

```
                   +------------------------------+
                   |         User Request         |
                   +--------------+---------------+
                                  |
            Is the data stored locally or fetched?
            /                            \
           /                              \
   [ Local UI State ]             [ Server Database State ]
          |                                   |
          v                                   v
+-------------------------+      +-------------------------+
|     Zustand Store       |      |     TanStack Query      |
|  - Active animations    |      |  - User Profile data    |
|  - Temporary overlays   |      |  - Card Inventories     |
|  - Drag-and-drop state  |      |  - Live Leaderboards    |
+-------------------------+      +-------------------------+
```

### 6.1 Zustand (Transient Local App State)
* Zustand manages global interactive state that does not need to persist in the database, such as active UI animations, drawer popups, interactive card tilting offsets, active gacha draw results during execution, and persistent toast alerts.
* Keep stores small and single-purpose. Never merge unrelated scopes (e.g., separate `useUiStore` from `useGachaStore`).

### 6.2 TanStack Query (Server Caching & Sync)
* All database queries, mutation records, and profile inventories must be resolved through TanStack Query (`@tanstack/react-query`).
* **Caching Strategy**: Configure sensible `staleTime` defaults to prevent spamming the database:
  - User inventory lists: 30 seconds.
  - Profile cash/credits balances: 10 seconds.
  - Global leaderboards: 5 minutes.
* Use **Optimistic Updates** on mutations (e.g., card leveling or custom naming) to update the UI instantly before the database write resolves.

---

## 7. Tailwind CSS Rules

Maintain cohesive styling patterns to support premium dark-mode visual systems.

* **Mobile-First Breakpoints**: Standard Tailwind classes are styling rules for mobile screens. Desktop modifications must be applied progressively using responsive prefixes (e.g., `md:grid-cols-4`, `lg:max-w-xl`).
* **No Inline Styles**: Setting HTML `style={{}}` tags is completely forbidden, except when dynamically computing absolute positions (e.g., coordinate calculations on the soccer pitch or dynamic progression percentages).
* **Color Customization**: Rely exclusively on centralized CSS variables and utility classes defined inside `tailwind.config.js`. Do not write arbitrary hex values (e.g., do not use `text-[#4F2D9F]`). Instead, use mapped configuration variables (`text-primary-500`).
* **Micro-Interactions**: Enforce responsive touch reactions for mobile interactions:
  - Interactive components must feature hover overrides and `active:scale-95 transition-all duration-150` states.
* **Layout Utilities**: Use standard glassmorphism tokens for cards:
  ```html
  <div class="bg-slate-950/40 border border-slate-800/60 backdrop-blur-md shadow-2xl rounded-2xl p-4">
    <!-- Component Contents -->
  </div>
  ```

---

## 8. Mobile UI/UX Rules

A10 is built to look and feel like an app downloaded from the iOS App Store or Google Play Store.

* **Sticky Bottom Navigation**: Navigation must reside in a persistent footer component. Top navigation bars are reserved exclusively for displaying balances, user levels, and quick system settings toggles.
* **Dynamic Heights**: Use `h-dvh` and `min-h-dvh` instead of standard `h-screen` or `100vh` to avoid layout breaks on iOS Safari when address URL bars hide or show on scrolls.
* **Touch Optimization**:
  - Buttons and interactive items must be at least `48px` tall.
  - Space elements using Tailwind padding (`p-4` or `gap-3`) to prevent accidental adjacent tap triggers.
  - Turn off double-tap default browser zoom adjustments via CSS overrides:
    ```css
    * {
      touch-action: manipulation;
    }
    ```
* **Low Cognitive Load**: Display complex attributes inside progress scales rather than numeric walls. Use progressive reveals (tapping a card opens a modal overlay with deep stats instead of resizing cards inline).

---

## 9. Supabase Rules

A10 enforces strict database-level security protocols. The frontend client must be treated as untrusted.

```
[React Client] --(Client Session Auth JWT)--> [Supabase Edge CDN Router]
                                                      |
                                                      v
                                        [Row Level Security Filter]
                                        - Check: auth.uid() == user_id
                                                      |
                                           Is verification OK?
                                           /               \
                                          /                 \
                                   [Yes: Allow Query]    [No: Deny Access (401)]
```

### 9.1 Row Level Security (RLS)
* **RLS Mandatory**: Every single table created in PostgreSQL must have RLS explicitly enabled. Default access routes are fully closed.
* **Direct Read Operations**: Authenticated client profiles may query tables directly only if RLS confirms that the request matches `auth.uid()`.
* **Direct Write Actions**: Write access (`INSERT`, `UPDATE`, `DELETE`) is completely disabled on critical economic tables (such as `profiles`, `user_cards`, `referrals`) for public client requests. All modifications must route through secure database triggers or secure stored RPC procedures.

### 9.2 Secure Remote Procedure Calls (RPC)
* Transactions that modify data, spend currency, calculate ranks, or log match outcomes must be executed server-side via PostgreSQL RPCs.
* Declare RPC procedures using the `SECURITY DEFINER` option, and run validations within localized, ACID-compliant transactions (`SELECT FOR UPDATE` to avoid balance race conditions).

---

## 10. Database Design Rules

Maintain database consistency to ensure reliable query planning.

* **Primary Keys**: Every database table must use `UUID` data types for primary keys, generated via `uuid_generate_v4()`. Auto-incrementing integers are prohibited to prevent ID harvesting attacks.
* **Timestamps**: All records must contain timezone-aware UTC timestamps for tracking:
  ```sql
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
  ```
* **Schema Evolution**: Do not alter relational column definitions for speculative features. Utilize Postgres `JSONB` fields for high-variance meta (e.g. skin designs, temporary event attributes) to maintain standard compatibility.
* **Foreign Key Safeguards**:
  - Profile deletions must trigger `CASCADE` cascades to purge associated inventory and squad maps.
  - Deletions in master catalog lists (like the main `cards` index) must use `RESTRICT` validations to prevent invalid database rows.
* **Indexing Mandates**: Define indices on foreign keys, lookups, and filter targets:
  - Mapped relations: `user_id`, `card_id`, `referred_by_id`.
  - Ranking properties: `total_power DESC`, `draw_credits DESC`.

---

## 11. Card System Rules

The Card engine forms the backbone of A10's progression loop.

* **Catalog vs. Inventory Separation**:
  - `cards`: Static catalog detailing characters, base ratings, properties, illustration paths, and tags. This table is read-only for standard users.
  - `user_cards`: Dynamic user inventory rows detailing specific card ownership instances.
* **Rarity Definitions**: Rarity names must map exactly to these lowercase slugs: `white`, `bronze`, `silver`, `gold`, `black`, `legend`.
* **Standard Progression Limits**: The core leveling system runs on a linear multiplier. Upgrading cards scales the base power rating using structural database formulas (`base_power * (1 + (level * 0.05))`) resolved during squad chemistry evaluations.

---

## 12. Asset Management Rules

Card and audio assets must reside within a strict, lowercase file structure.

### 12.1 Canonical Directory Layout
```
assets/
├── cards/
│    ├── white/
│    ├── bronze/
│    ├── silver/
│    ├── gold/
│    ├── black/
│    ├── legend/
│    │
│    │── aaduthoma.webp
│
├── sounds/
│    ├── characters/
│    │
│    │── aaduthoma.mp3
```

### 12.2 Optimization Targets
* **Card WebP Standards**: Rendered character illustration files must be exported as WebP format with high lossy compression. Dimension constraints are restricted to `500px` height maximum with file sizes **< 50 KB**.
* **Audio Voice MP3 Standards**: Audio clips are limited to `96kbps` mono MP3 files. Duration must not exceed `3.0 seconds`, with file size strictly capped **< 100 KB**.
* **Automatic Formatting Checks**: Pre-commit hooks should audit files added to `assets/` directories, blocking the commit if image files exceed `100 KB` or sound clips exceed `200 KB`.

---

## 13. Performance Optimization Rules

Maintain lightweight frontend loads to ensure fast page loads over standard mobile connections.

* **Lazy Loading**: Route pages inside `src/pages/` must load lazily through React dynamic imports:
  ```typescript
  const GachaPortal = React.lazy(() => import('@/pages/Draw'));
  ```
* **Memoization Protocols**: Wrap repeating grid cards, listing items, and status indicators in `React.memo` components, using strict props comparisons to minimize recalculations during scrolling.
* **Asset Loading Hooks**: Character sound bites (`.mp3` files) must not load during initial page rendering. They should load dynamically only when a user taps a card to inspect it.
* **Dynamic Image Sizing**: Supabase Storage CDN query parameters (`?width=250&resize=contain`) must be utilized to fetch appropriately sized images depending on the screen DPI.

---

## 14. Security & Abuse Prevention Rules

All incoming requests are treated as potentially malicious. The frontend client must never be trusted to handle critical game logic.

* **Gacha Transaction Isolation**: The frontend can never choose gacha drop items. The React client merely calls `execute_gacha_draw()`. The database checks the user's credits, rolls the reward, deducts currency, registers ownership, and returns the result in a single atomic SQL transaction.
* **Roster Ownership Audit**: Before saving updates to a squad's lineup, the backend checks that every `user_card_id` in the positions map is owned by the `auth.uid()` calling the procedure.
* **Referral Verification Loops**:
  - Accounts must verify their email addresses before their referral codes can be claimed by others.
  - Referral milestones are awarded only when referred accounts complete their first gacha draw, preventing rapid synthetic account invite abuse.

---

## 15. Git & Version Control Rules

Keep the repository history clean, readable, and structured.

* **Branch Naming Standard**: Prefix working branches clearly:
  - `feat/feature-scope-name` (e.g., `feat/squad-chemistry`)
  - `fix/bug-fix-description` (e.g., `fix/referral-ip-bypass`)
  - `chore/update-supabase-types` (e.g., `chore/update-supabase-types`)
* **Conventional Commits**: Commit messages must use standard semantic prefixes:
  ```
  feat(gacha): add interactive card pull modal and glow animation
  fix(squad): resolve NaN value during synergy chemistry calculations
  perf(assets): compress catalog characters using high-lossy webp formats
  ```
* **Atomic Submissions**: Ensure each commit is limited to a single logical change. Do not commit half-implemented modules combined with unrelated bug fixes.

---

## 16. AI-Assisted Development Rules

When pairing with AI tools, the developer must enforce these rules:

* **No Architectural Deviation**: The core architecture and directory structures established in `architecture.md` and this document are permanent. The AI must never rename, reorganize, or bypass the established paths.
* **Preserve RLS Integrity**: If an AI creates database migrations, it must explicitly write corresponding `ALTER TABLE ENABLE ROW LEVEL SECURITY` statements and appropriate RLS policy declarations.
* **Ensure Single-Purpose Files**: Components and utility hooks should be small and single-purpose. Rejects any AI outputs that attempt to append unrelated gameplay logic to existing UI files.
* **Search Before Writing**: Before writing utility functions or UI structures, search the codebase using ripgrep (`grep_search`) to reuse existing calculations (e.g. currency formatting, color token maps).

---

## 17. Future Expansion Rules

All new features must remain backward compatible with future scaling goals:

* **PvP Arena Compatibility**: Roster structures must be saved as standalone JSON snapshots inside active squad tables to allow offline battle simulation loops to run instantly without real-time synchronization overhead.
* **Marketplace Scalability**: Keep individual card instance records unique inside the `user_cards` table. Avoid stacking counts, as unique instances are required to track metadata, custom names, and trading histories.
* **Clan/Guild Systems**: Add a Nullable `clan_id` field to the profiles table. Do not create complex monolithic tables for user groupings.
* **Live Events & Resets**: Keep static game configurations decoupled from active player progression data to allow reset triggers to run without deleting historical account logs.

---

## 18. Forbidden Development Practices

### The A10 Development "NEVER" List:
1. **NEVER** trust client-side data. The database must never accept credit updates or inventory additions submitted directly by the client.
2. **NEVER** upload uncompressed `.png`, `.jpg`, or `.wav` files into production media buckets.
3. **NEVER** write raw inline CSS hex colors inside components. Use Tailwind's color tokens exclusively.
4. **NEVER** write database queries on nested lists that lack corresponding lookup indexes.
5. **NEVER** check in credentials, API keys, or private Supabase service role keys to Git. Use environment configurations exclusively.
6. **NEVER** create deep, nested wrapper systems for simple page layouts. Keep component hierarchy flat and readable.
7. **NEVER** write class-based React components. All UI elements must use functional designs and custom hooks.
