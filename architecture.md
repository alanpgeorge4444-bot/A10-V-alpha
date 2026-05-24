# A10 Architectural Blueprint
## Mobile-First Collectible Squad-Building Social Game

This document outlines the complete system architecture for **A10**, a scalability-focused, modular, and developer-friendly mobile-first web application. Designed for solo development with future expansion in mind, A10 combines elements of gacha card collecting ("Balls"), strategic squad-building, social viral referral networks, and asynchronous football-style simulation.

---

## 1. Project Vision

### 1.1 Purpose of A10
A10 is a modern, social-first web game built to capture the thrill of character collection and strategic sports management in a lightweight, web-native format. The application is designed to behave like a native mobile app (fluid animations, tactile responses, minimal navigation load) while bypassing the friction of app store downloads by deploying directly to the web.

### 1.2 Core Gameplay Loop
The fundamental user lifecycle of A10 rotates through four distinct phases:
1. **Acquire (The Draw System)**: Users spend virtual credits—acquired via daily check-ins, achievements, or referral milestones—to draw random "Ball" character cards of varying rarities.
2. **Collect & Upgrade (The Inventory)**: Users organize, inspect, and personalize their collection. Unlocking cards plays character-specific voice lines (`.mp3` files) and reveals deep-dive stats and custom frames.
3. **Strategize & Build (The Squad System)**: Users slot their collected Balls into a classic 11-position football formation. The system automatically computes synergy bonuses, positional fit, and total **Squad Power**.
4. **Social Growth & Competition (Referrals & Leaderboards)**: Users share unique referral links to earn high-tier card draws, climb global leaderboards based on collection size or Squad Power, and prepare their active rosters for asynchronous league simulation.

```mermaid
graph TD
    A[Daily Login / Referral Success] -->|Earn Credits| B[Draw Cards / Gacha]
    B -->|Acquire Balls| C[Manage Inventory]
    C -->|Choose Active Roster| D[Assemble 11-Player Squad]
    D -->|Calculate Synergy| E[Update Squad Power]
    E -->|Register Active Squad| F[Leaderboards & Matchmaking]
    F -->|Participate / Rank Up| A
```

---

## 2. Core Gameplay Systems

### 2.1 Draw System
The gacha mechanism dictates user progression. To ensure system trust and prevent server load spikes, all draws are fully resolved server-side through transactional logic.
* **Draw Tiers**: Different banners (e.g., standard, promotional, collection-specific) with discrete rarity tables.
* **Pity System**: A counter tracking consecutive draws without high-tier cards. Upon reaching a threshold (e.g., 50 draws without a Legend), the next draw guarantees a Legend card.
* **Deterministic Server Resolution**: The client initiates a `draw_card` Remote Procedure Call (RPC) on the backend. The backend deducts currency, rolls random numbers against standard tables, creates the card association in the inventory, and returns only the resulting card ID and metadata to the client.

### 2.2 Inventory System
The vault where all acquired card instances are maintained.
* **Instance Tracking**: Each drawn card is stored as a unique row with a custom ID. This supports individual card leveling, personalized nicknames, and prepares the application for a peer-to-peer marketplace.
* **UI grouping**: The interface aggregates duplicate cards for compact viewing, but maintains individual record details behind a progressive disclosure overlay.

### 2.3 Squad System
The tactical grid where players construct their active lineup.
* **11-Player Pitch Layout**: Position-specific assignments (e.g., Goalkeeper, 4 Defenders, 4 Midfielders, 2 Forwards) mapped across a virtual grid.
* **Chemistry Engine**: Calculates visual connections between cards based on shared visual collections (e.g., "Retro Classics"), identical tags (e.g., "Agile"), and natural positional matching.
* **Roster Snapshots**: The active squad is stored as a snapshot to allow users to modify their active layout without disrupting ongoing simulations or leaderboards.

### 2.4 Referral System
A multi-layered social mechanism that acts as the primary engine for organic user acquisition.
* **Referral Codes**: Unique alphanumeric identifiers assigned to users upon profile creation.
* **Referee Onboarding**: New users entering a valid referral code during onboarding immediately unlock bonus starting credits, establishing an immediate reward loop.
* **Milestone Progression**: Referrers earn scaling milestone tier packages (e.g., 1, 5, 10, 25 referrals) delivering exclusive aesthetic rewards and high-rarity draw packs.

### 2.5 Leaderboards
Real-time ranking structures that foster social competition.
* **Squad Power Leaderboard**: Ranks profiles based on the calculated rating of their primary active squad.
* **Collection Leaderboard**: Ranks profiles based on unique card collection completion metrics.
* **Optimized Views**: Divided into Global Top 100, Friend-circles, and User-Centric views (displaying ranks immediately above and below the current user).

### 2.6 Future Async Battle System
A tactical simulator where two 11-player squads compete asynchronously.
* **Deterministic Simulation Engine**: Executes matches server-side based on mathematical models using Card Stats (Attack, Defense, Speed, Stamina), Chemistry, and Tactical Settings.
* **Timeline Match Logs**: The simulation outputs a detailed JSON timeline of match events (e.g., *"[Time: 12:40] Aaduthoma dribbles past midfield, shoots, and SCORES! Assistant: Ball-X"*).
* **Client-Side Replay Visualizer**: The React frontend translates the JSON timeline into a sports-themed animated visual log, offering users an engaging replay experience without requiring real-time multiplayer connections.

---

## 3. Technical Stack

A10's technical stack is chosen specifically to maximize rapid solo development speed, ensure zero-cost scaling limits during initial traction, and guarantee a premium, modern experience.

| Technology | Role | Rationale for A10 |
| :--- | :--- | :--- |
| **React (Vite)** | Frontend Framework | Fast Single Page Application (SPA) loading, highly structured components, standard ecosystems, and lighting-fast Hot Module Replacement (HMR) for rapid development iterations. |
| **Tailwind CSS** | Style Framework | Eliminates custom stylesheet maintenance, allows instant responsive utility applications, and makes creating customized glassmorphism cards and layout transitions simple. |
| **Supabase** | Backend-as-a-Service | Replaces complex backend setups with unified managed instances. Delivers enterprise PostgreSQL, automated JWT auth, storage, and serverless Edge Functions. |
| **PostgreSQL** | Database Engine | Provides absolute transactional integrity for card draws and referral validation. Relational safety ensures card collections, rosters, and profiles remain synchronized. |
| **Vercel** | Deployment Platform | Instant global CDN routing, automatic preview branches for collaborative iterations, and optimal configurations for React SPAs. |

---

## 4. Frontend Architecture

### 4.1 Folder Structure
A highly modular, domain-driven structure optimized for solo development. It keeps files single-purpose and simplifies AI context-feeding.

```
src/
├── assets/                  # Static local vector icons and global style overrides
├── components/              # Reusable UI component blocks
│   ├── common/              # Base UI atoms (Button, Modal, Input, GlassCard)
│   ├── layout/              # Structural wrappers (BottomNav, Header, ProtectedLayout)
│   └── game/                # Game-specific modules (CardVisualizer, SquadPitch, DrawWheel)
├── context/                 # Global React Context providers (AuthContext, ToastContext)
├── hooks/                   # Custom Hooks decoupling business logic from UI
│   ├── useAuth.js           # Wraps Supabase auth state and sign-out logic
│   ├── useCards.js          # Handles fetching user inventory and card schemas
│   ├── useSquad.js          # Manages tactical pitch configuration and chemistry updates
│   └── useDraw.js           # Interfaces with card-drawing Edge Functions / RPCs
├── lib/                     # Third-party client initializers
│   └── supabaseClient.js    # Singleton configured Supabase Client
├── pages/                   # Complete screen structures (views)
│   ├── Dashboard/           # Home screen with profile stats and daily claims
│   ├── Collection/          # Player inventory filterable grid
│   ├── Squad/               # 11-player tactical editor
│   ├── Draw/                # Gacha draw animation portal
│   ├── Referrals/           # Referral code generator and reward milestone track
│   └── Leaderboard/         # Live ranks filterable by category
├── services/                # Raw API queries and Supabase communication functions
│   └── api.js               # Structured REST/RPC wrappers
├── store/               # Zustand local state models
│   └── useUiStore.js        # Simple global state
├── styles/                  # Tailwind directives and CSS animations
│   └── index.css            # Base design rules, variables, and global animations
├── types/                   # Structural documentation mapping schema types
└── utils/                   # Pure utility functions
    ├── chemistryCalculator.js # Logic to evaluate active squad chemistry
    └── formatters.js        # Text and currency formatters
```

### 4.2 Reusable Components Design
* **`GlassCard`**: A flexible card-container using CSS backdrop-blur filters, dynamic borders mapped to card rarity, and ambient color glow matching the character rating.
* **`SquadPitch`**: A responsive CSS grid/flex visualizer overlaying 11 interactive node slots onto a stylized green soccer pitch graphic, optimized to fit within small mobile viewports.
* **`BottomNav`**: A highly interactive sticky mobile tab-bar featuring active route indicator slides and dynamic micro-animations (bounce and glow) on selection.

### 4.3 Page Routing
* **SPA Routing Engine**: Managed via `react-router-dom`.
* **Layout Wrapper Strategy**: A base `MainLayout` wraps all protected views, incorporating the persistent dynamic header (showing currency/credits) and the bottom navigation.
* **Route Guards**:
  - `ProtectedRoute`: Automatically inspects Supabase session availability, redirecting anonymous traffic to the `/login` gateway.
  - `GuestRoute`: Blocks authenticated profiles from accessing onboard/login gateways, redirecting directly to the `/dashboard`.

### 4.4 Mobile-First Approach
* **Viewport Sandbox Constraints**: The global layout uses a wrapper structure:
  ```css
  .app-container {
    max-width: 480px; /* Standard premium mobile app shell */
    margin: 0 auto;
    min-height: 100dvh; /* Handles dynamic address bars */
    display: flex;
    flex-direction: column;
    overflow-x: hidden;
  }
  ```
  This creates a highly stylized, centered mobile-app aesthetic on desktop devices and spans the entire screen seamlessly on native mobile devices.
* **Interaction Targets**: All actionable components (buttons, cards, filters) strictly maintain a minimum tap target of `48px` to ensure effortless thumbs-only gameplay.

### 4.5 State Management Approach
* **Server State (TanStack Query / React Query)**: Manages all remote data loading, query caching, automated retries, and background synchronization (e.g., profile stats, global leaderboards, inventories).
* **Local UI State (Zustand)**: A lightweight, zero-boilerplate state engine to maintain dynamic frontend interactions:
  - Active drag-and-drop state on the squad page.
  - Gacha pull transitions, active modal steps, and toast alert queues.

---

## 5. Backend Architecture

A10 leverages a serverless backend pattern powered entirely by **Supabase**. This approach keeps system architecture flat, secure, and easily maintained by a solo developer.

```
+-----------------------------------------------------------------------+
|                              Vercel Host                              |
|                          React Mobile Frontend                        |
+------------------------------------+----------------------------------+
                                     |
                                     | Public queries (controlled by RLS)
                       HTTPS / WS    | & Secure Edge / RPC operations
                                     v
+------------------------------------+----------------------------------+
|                            Supabase Cloud                             |
|                                                                       |
|   +------------------+    +------------------+    +---------------+   |
|   |  Supabase Auth   |    |  Edge Functions  |    |  Obj Storage  |   |
|   |  (JWT, OAuth)    |    |  (Secure Draws)  |    |  (Cards, MP3) |   |
|   +--------+---------+    +--------+---------+    +-------+-------+   |
|            |                       |                      |           |
|            |                       v                      |           |
|            v             +---------+----------+           |           |
|    +-------+-------------+  PostgreSQL Engine +-----------v-------+   |
|    |                     +--------------------+                   |   |
|    |  - Row Level Security (RLS) policies                         |   |
|    |  - Stored Procedures (RPC transactions)                      |   |
|    |  - Auto-executed Database Triggers                           |   |
|    +--------------------------------------------------------------+   |
+-----------------------------------------------------------------------+
```

### 5.1 Supabase Integration Core
* **Direct Database Communication**: The client directly queries basic inventory and leaderboard tables via the Supabase client library, eliminating custom API endpoint writing. Access is tightly governed by database-enforced Row Level Security.
* **Database Stored Procedures (RPCs)**: Critical transactional flows—such as spending currency to execute a gacha roll—are executed within Postgres SQL functions. This guarantees execution within isolated, ACID-compliant database transactions.

### 5.2 Authentication
* **Flow**: Leverages `supabase.auth`. Standard sign-ups auto-generate system profile records via PostgreSQL database triggers connected to the `auth.users` system table.
* **Session Lifecycle**: Handled via secure JSON Web Tokens (JWT) stored client-side in secure cookie/local configurations, automatically verified on database requests.

### 5.3 Stored Procedures (APIs) & Edge Functions
* **RPCs**: Used for low-latency, highly structured database operations (e.g., `execute_gacha_draw`, `claim_milestone_reward`, `save_squad_lineup`).
* **Supabase Edge Functions**: TypeScript serverless containers used for operations requiring third-party API interaction, external signature generation, or advanced computational validations that are inefficient to write in raw SQL.

### 5.4 Storage Configuration
* **CDN Integration**: Media buckets are public but read-only, serving optimized static files directly through integrated global edge network nodes.
* **Buckets**:
  - `card-assets`: Stores compression-optimized character illustrations.
  - `sound-assets`: Stores audio files accessed on inventory inspection.

### 5.5 Row Level Security (RLS)
The database enforces strict authorization rules:
* **Anonymous Access**: Blocked across all transaction-based tables. Core `cards` configurations are open to public read permissions.
* **Authenticated Access**: Users are strictly limited to querying rows where `user_id = auth.uid()`. Write privileges are completely blocked on profiles, inventory logs, and leaderboard rankings outside of approved server RPC execution paths.

---

## 6. Database Design

A relational, highly normalized PostgreSQL database structure optimized for speed, indexing, and linear scalability.

```mermaid
erDiagram
    PROFILES ||--o| USERS : "extends"
    PROFILES ||--o{ USER_CARDS : "owns"
    PROFILES ||--o{ SQUADS : "manages"
    PROFILES ||--o{ REFERRALS : "referred_by"
    CARDS ||--o{ USER_CARDS : "instantiated_by"
    SQUADS }o--|| USER_CARDS : "references"
    PROFILES ||--o{ BATTLES : "competes_in"

    PROFILES {
        uuid id PK
        varchar username
        integer draw_credits
        varchar referral_code
        uuid referred_by_id FK
        timestamp created_at
    }

    CARDS {
        uuid id PK
        varchar name
        varchar rarity
        integer base_power
        varchar image_path
        varchar sound_path
        varchar collection
        varchar[] tags
        jsonb metadata
        timestamp created_at
    }

    USER_CARDS {
        uuid id PK
        uuid user_id FK
        uuid card_id FK
        integer level
        varchar custom_name
        timestamp acquired_at
    }

    SQUADS {
        uuid id PK
        uuid user_id FK
        varchar name
        varchar formation
        jsonb positions
        integer total_power
        integer synergy_bonus
        timestamp updated_at
    }

    REFERRALS {
        uuid id PK
        uuid referrer_id FK
        uuid referee_id FK
        varchar status
        boolean milestone_reward_claimed
        timestamp created_at
    }

    BATTLES {
        uuid id PK
        uuid home_user_id FK
        uuid away_user_id FK
        integer home_score
        integer away_score
        uuid winner_id FK
        jsonb match_events
        varchar status
        timestamp created_at
    }
```

### 6.1 Database Table DDL (PostgreSQL Schema)

```sql
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES TABLE
-- Extends the core auth.users table generated automatically by Supabase Auth
CREATE TABLE public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    username VARCHAR(30) UNIQUE NOT NULL,
    avatar_url TEXT,
    draw_credits INT DEFAULT 100 CHECK (draw_credits >= 0),
    referral_code VARCHAR(15) UNIQUE NOT NULL,
    referred_by_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexing for profile lookup and search queries
CREATE INDEX idx_profiles_username ON public.profiles(username);
CREATE INDEX idx_profiles_referral_code ON public.profiles(referral_code);

-- 2. CARDS CATALOG TABLE
-- Static Master list of all existing Ball characters in the system
CREATE TABLE public.cards (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    name VARCHAR(50) UNIQUE NOT NULL,
    rarity VARCHAR(15) NOT NULL CHECK (rarity IN ('white', 'bronze', 'silver', 'gold', 'black', 'legend')),
    base_power INT NOT NULL CHECK (base_power BETWEEN 10 AND 100),
    image_path VARCHAR(255) NOT NULL,
    sound_path VARCHAR(255) NOT NULL,
    collection VARCHAR(50) NOT NULL,
    tags VARCHAR(30)[] NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexing for static lists and catalogs
CREATE INDEX idx_cards_rarity ON public.cards(rarity);
CREATE INDEX idx_cards_collection ON public.cards(collection);

-- 3. USER_CARDS TABLE (Inventory)
-- Links users to the cards they own (instantiated gacha drops)
CREATE TABLE public.user_cards (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    card_id UUID REFERENCES public.cards(id) ON DELETE RESTRICT NOT NULL,
    level INT DEFAULT 1 CHECK (level >= 1),
    custom_name VARCHAR(30),
    acquired_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexes optimized for building inventory lists
CREATE INDEX idx_user_cards_user_id ON public.user_cards(user_id);
CREATE INDEX idx_user_cards_card_id ON public.user_cards(card_id);

-- 4. SQUADS TABLE
-- Active tactical squad configurations for players
CREATE TABLE public.squads (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    name VARCHAR(30) DEFAULT 'My Squad' NOT NULL,
    formation VARCHAR(10) DEFAULT '4-4-2' NOT NULL,
    -- JSONB schema map mapping tactical keys (GK, CB1, etc) to user_cards.id
    positions JSONB NOT NULL, 
    total_power INT DEFAULT 0 CHECK (total_power >= 0),
    synergy_bonus INT DEFAULT 0 CHECK (synergy_bonus >= 0),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexing to fast-fetch rankings
CREATE INDEX idx_squads_user_id ON public.squads(user_id);
CREATE INDEX idx_squads_total_power ON public.squads(total_power DESC);

-- 5. REFERRALS TABLE
-- Records direct user invites, status, and claim logs
CREATE TABLE public.referrals (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    referrer_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    referee_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE UNIQUE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending' NOT NULL CHECK (status IN ('pending', 'completed')),
    milestone_reward_claimed BOOLEAN DEFAULT FALSE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexing for fast referral milestone updates
CREATE INDEX idx_referrals_referrer ON public.referrals(referrer_id);
CREATE INDEX idx_referrals_referee ON public.referrals(referee_id);

-- 6. BATTLES TABLE (Async Match Logs)
-- Logs results and timelines for future simulations
CREATE TABLE public.battles (
    id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
    home_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    away_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    home_score INT CHECK (home_score >= 0),
    away_score INT CHECK (away_score >= 0),
    winner_id UUID REFERENCES public.profiles(id),
    match_events JSONB DEFAULT '[]'::jsonb NOT NULL,
    status VARCHAR(20) DEFAULT 'scheduled' NOT NULL CHECK (status IN ('scheduled', 'playing', 'completed')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- Indexing for user match histories
CREATE INDEX idx_battles_home_user ON public.battles(home_user_id);
CREATE INDEX idx_battles_away_user ON public.battles(away_user_id);
