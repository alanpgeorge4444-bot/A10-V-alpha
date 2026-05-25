# A10 Admin Lite Architecture Plan
## Content Management & Schema Integration Design

This document details the complete system architecture for **A10 Admin Lite**—a secure, lightweight content management and configuration layer. The system is designed to allow administrators to configure game card assets, manage metadata, and upload media files safely without compromising the performance, gameplay balance, or security of the pre-alpha/alpha application.

---

## 1. Scope & Module Boundaries

The primary objective of A10 Admin Lite is to provide content administration tools in a modular, low-risk fashion. It is not an enterprise-grade CMS or a live operations operations center. It is strictly a content management utility for managing the cards catalog.

### Scope Matrix

| Feature | Included | Description |
| :--- | :---: | :--- |
| **Admin Authentication** | ✅ | Utilizes the existing Supabase Auth system (no separate auth table/mechanism). |
| **Role-Based Access Control** | ✅ | Standardizes route and query protection via a new `profiles.role` DB field. |
| **Card Creation (CRUD)** | ✅ | Form-based interface to define new collectible cards in the PostgreSQL database. |
| **Card Editing (CRUD)** | ✅ | Form-based editor to modify existing card attributes, stats, and text details. |
| **Disable / Soft Delete** | ✅ | Soft delete capability to revoke card availability without breaking existing inventories. |
| **Artwork Asset Upload** | ✅ | Uploading `.webp` images directly to dedicated Supabase Storage buckets. |
| **Audio Asset Upload** | ✅ | Uploading optional audio shout files (`.mp3`) to Supabase Storage. |
| **Metadata Management** | ✅ | Validation and editing of gameplay and lore attributes. |
| **Analytics Dashboards** | ❌ | *Out of Scope.* No player usage charts, session tracking, or KPI metrics. |
| **Economy Controls** | ❌ | *Out of Scope.* No global currency multipliers, price tuning, or direct shop editors. |
| **Moderation Tools** | ❌ | *Out of Scope.* No user bans, chat moderation, or reporting desks. |
| **Live Event Schedulers** | ❌ | *Out of Scope.* No automated banner rotations, timed events, or cron-triggered seasons. |
| **Realtime Collaboration** | ❌ | *Out of Scope.* No multi-admin locking or concurrent editing overrides. |

---

## 2. Safe Architecture Principles

To prevent regression in core gameplay loops, the Admin Lite module is architected as an **isolated consumer** of the unified data schemas. The gameplay engines must remain entirely agnostic of how card catalog items are created.

```mermaid
graph TD
    subgraph Admin Lite Module [Admin Lite Module]
        UI[Admin Panels & Forms] -->|Role Guarded| CRUD[CRUD Service Layer]
        CRUD -->|Asset Upload| Storage[Supabase Storage Buckets]
        CRUD -->|Write/Update| DB[(Supabase PostgreSQL)]
    end

    subgraph Core Gameplay Module [Core Gameplay Module]
        DB -->|Read Hybrid Cards| Loader[Card Loading Service]
        Loader -->|Normalized Cards| Match[Matchmaking Engine]
        Loader -->|Normalized Cards| Gacha[Recruit Draw Engine]
        Loader -->|Normalized Cards| Battle[Positional Clash Engine]
        Loader -->|Normalized Cards| Roster[Squad / Inventory]
    end

    style Admin Lite Module fill:#0f172a,stroke:#3b82f6,stroke-width:2px
    style Core Gameplay Module fill:#022c22,stroke:#10b981,stroke-width:2px
```

### Architectural Guardrails

1. **Gameplay Isolation**: Core gameplay files (e.g., `resolveBattle` in `useBattleStore.ts`, the chemistry calculations in `chemistryCalculator.ts`, or the gacha draw calculation functions) must **not** import any admin components, hooks, or assets.
2. **Dependency Direction**: The Admin Lite module may import general types and database singletons, but the Core Gameplay module must **never** import any code from the admin folder.
3. **Engine Preservation**: The following core systems must remain untouched and fully isolated:
   - Matchmaking queue and radius expansion logic.
   - Positional slot dueling engine (GK vs GK, CB1 vs CB1, AMF vs AMF, etc.).
   - Standard recruitment draw probability tables.
   - Daily rewards check-in and starter missions progression stores.

---

## 3. Role Architecture (RBAC)

Authorization is managed via Role-Based Access Control (RBAC) tied to the existing `profiles` table. We do **not** create separate admin schemas or separate tables.

### 3.1 Schema Update
A `role` column is added to the `public.profiles` table:

```sql
-- Role type enum definition
CREATE TYPE user_role AS ENUM ('player', 'admin');

-- Add role column to profiles table
ALTER TABLE public.profiles 
ADD COLUMN role user_role NOT NULL DEFAULT 'player';
```

### 3.2 Backend Security (RLS Policies)
Row Level Security (RLS) policies on the `cards` table restrict mutation actions strictly to authenticated admins.

To avoid recursive querying on the profiles table, a security definer helper function is created:

```sql
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

RLS Policies for `public.cards`:
* **SELECT**: `true` (any user can view cards, though queries from players should check `is_active = true`).
* **INSERT**: `is_admin()`
* **UPDATE**: `is_admin()`
* **DELETE**: `is_admin()`

### 3.3 Frontend Guards
An `AdminRoute` layout component wraps all admin pages. It queries the active session and intercepts routing requests.

```typescript
// Example security guard structure
import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { RouteLoadingFallback } from '@/components/ui/Fallbacks';

export const AdminRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, isLoading, isAuthenticated } = useAuthStore();

  if (isLoading) {
    return <RouteLoadingFallback />;
  }

  if (!isAuthenticated || profile?.role !== 'admin') {
    // Redirect non-admins back to safety
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};
```

---

## 4. Admin Route Structure

Admin screens are isolated under a dedicated layout wrapper. This layout has its own sidebar navigation and is completely distinct from the player-facing bottom-tab navigation.

### 4.1 Route Map
All admin routes are prefix-grouped under `/admin`:

* `/admin` — Admin Dashboard Home (Overview of catalog stats: card counts by position/rarity).
* `/admin/cards` — Card Catalog list (Scrollable grid showing all active and disabled cards with search/filters).
* `/admin/cards/create` — Create Card Form (Stat inputs, metadata fields, drag-and-drop uploads).
* `/admin/cards/:id/edit` — Edit Card Form (Prefilled with card parameters, allowing stat modifications and asset replacements).

### 4.2 Layout Routing Configuration

```tsx
// Example layout mapping in routes
<Route path="/admin" element={
  <AdminRoute>
    <AdminLayout />
  </AdminRoute>
}>
  <Route index element={<AdminDashboard />} />
  <Route path="cards" element={<AdminCardList />} />
  <Route path="cards/create" element={<AdminCardCreate />} />
  <Route path="cards/:id/edit" element={<AdminCardEdit />} />
</Route>
```

---

## 5. Storage Architecture

All media assets (card graphics, audio shouts) are stored in **Supabase Storage buckets**. Binary assets must **never** be saved directly inside database table columns.

### 5.1 Storage Buckets Config

| Bucket Name | Access | File Constraints | Allowed Types |
| :--- | :--- | :--- | :--- |
| `card-images` | Public Read | Max 500 KB, Auto-resized | `.webp` (preferred), `.png` |
| `card-audio` | Public Read | Max 1.5 MB | `.mp3` |

### 5.2 Upload Workflow
1. **Selection**: Admin selects a file via file input in the admin UI.
2. **Compression**: The client optimizes the image (converts to WebP, reduces dimensions to a maximum width of 600px).
3. **Upload**: The client calls `supabase.storage.from('card-images').upload(...)` using the card's stable `slug` as the filename to ensure clean organization.
4. **URL Generation**: The client retrieves the public asset URL via `supabase.storage.from('card-images').getPublicUrl(fileName)`.
5. **Association**: The generated URL string is saved to the card record's `image_url` field in the database.

---

## 6. Card Metadata Schema

Both the database schema and the TypeScript definitions must align under a unified, strict contract.

### 6.1 Field Schema Contract

| Database Field | TS Type | Rarity | Purpose | Constraint |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `string` (UUID) | Required | Primary Key identifier | Unique, generated |
| `slug` | `string` | Required | Unique, human-readable slug | Unique index, lowercase |
| `name` | `string` | Required | User-facing card title | Non-empty |
| `rarity` | `string` | Required | Gameplay recruit classification | Match: `bronze`, `silver`, `gold`, `black`, `white`, `legend` |
| `overall` | `number` | Required | Base rating value (OVR) | Integer: 1 - 99 |
| `attackingPower` | `number` | Required | Offensive combat rating (ATT) | Integer: 1 - 99 |
| `defendingPower` | `number` | Required | Defensive combat rating (DEF) | Integer: 1 - 99 |
| `position` | `string` | Required | Standard roster position | Match: `gk`, `cb`, `lb`, `rb`, `cmf`, `dmf`, `amf`, `lwf`, `rwf`, `cf` |
| `details` | `string` | Optional | Card bio, background story, description | Nullable, max 500 chars |
| `image_url` | `string` | Required | Public CDN address of the artwork | Valid URL format |
| `audio_url` | `string` | Optional | Public CDN address of optional shout audio | Nullable, valid URL format |
| `is_active` | `boolean` | Required | Soft-delete activation switch | Default: `true` |

### 6.2 Schema Criticality Categories
- **Gameplay-Critical**: `slug` (card lookup), `rarity` (pity and draw rates), `overall` (squad OVR calculators), `attackingPower`/`defendingPower` (clash resolution values), `position` (pitch coordination validation).
- **Core Presentation**: `name`, `image_url`, `is_active`.
- **Cosmetic / Optional**: `details`, `audio_url`.

---

## 7. Hybrid Card Loading Strategy

To ensure zero downtime, prevent data loss, and maintain local fallback capabilities if database connections flicker, A10 implements a **Hybrid Card loading strategy**. The client loads database assets and merges them with static fallback configurations safely.

### 7.1 Hydration Merge Pipeline

```
[Fetch Database Cards (Filter active = true)]
                   │
                   ▼
       [Load Static Fallback Cards]
                   │
                   ▼
  [Merge & Deduplicate (Map key = slug)]
                   │  (Database cards override matching slugs)
                   ▼
 [Normalize into Unified Array of Card interfaces]
```

### 7.2 Strategy Rationale
- **Zero Breakage**: If the database has zero records during onboarding setups, the client falls back to compiled local assets in `mockCardsData.ts`.
- **Database Priority**: If a card exists statically (e.g., `slug: "aaduthoma"` with OVR 82) but the database contains a modified card with the same `slug` (OVR 85), the database version overrides the static mock metadata.
- **Safety**: Matchmaking, squad builders, and draw lists operate solely on this normalized merged list, shielding gameplay engines from query interruptions.

---

## 8. Admin CRUD Safety Rules

Editing and deletion of cards must enforce safety parameters to ensure player progression states (inventories, past battle logs) are never corrupted.

### 8.1 Validation Safeguards
- **Unique Slugs**: The system must enforce slugs matching standard formatting `/^[a-z0-9_-]+$/`.
- **Stat Ranges**: Combat stats (`overall`, `attackingPower`, `defendingPower`) must enforce boundary constraints: `1 <= value <= 99`.
- **Required Image**: The creation form must require an artwork asset. Placeholder defaults are forbidden for newly minted cards.

### 8.2 Deletion Safeguard: Soft-Delete Only
- **Hard Deletes are Forbidden**: Physical `DELETE` SQL calls on the `cards` catalog must be blocked. Removing rows would cause orphaned foreign keys on player inventory records (`user_cards`) and historic match records (`battle_records`), causing app-wide crashes.
- **Soft Delete Implementation**: Deletion triggers set `is_active = false`.
- **Execution Lifecycle**: 
  - Soft-disabled cards remain valid in existing players' inventories (preventing missing asset crashes).
  - Soft-disabled cards are excluded from the standard recruitment/gacha drop pool.
  - Soft-disabled cards cannot be sold or obtained via new draw events.

---

## 9. Gameplay Isolation Guarantees

Content addition must not alter code execution pathways. The following rules are strictly enforced:
- **Stat Separation**: Card stats edited in the admin console do not modify combat mechanics. If `resolveBattle` runs, it must programmatically fetch stats directly from the normalized Card representation.
- **Rate Controls**: Banners and gacha systems pull from standard rates based on rarity tiers. An admin cannot assign arbitrary drop rates to specific cards. Drop chances are determined solely by the card's `rarity` classification.
- **No Side-Effects**: Admin operations must never write directly to the `user_cards` table (player inventories) except via standard gameplay channels (e.g., normal drawing).

---

## 10. Phased Migration Strategy

Transitioning A10 from static data to a fully dynamic database-backed architecture is accomplished in five incremental steps.

```
┌──────────────────────────┐
│ Phase 1: Static Baseline │ ◄── Current pre-alpha state
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Phase 2: DB Schema Intro │ ◄── Deploy cards schema & upload buckets
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Phase 3: Hybrid Loading  │ ◄── Implement deduplicated merge service
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Phase 4: Admin Lite UI   │ ◄── Deploy admin route and RBAC guards
└────────────┬─────────────┘
             │
             ▼
┌──────────────────────────┐
│ Phase 5: DB-First Sync   │ ◄── Migrate static cards to DB; reduce fallbacks
└──────────────────────────┘
```

1. **Phase 1 (Static Baseline)**: Current state. Cards are loaded directly from static typescript files.
2. **Phase 2 (Database Schema Introduction)**: Create and run migrations adding the `role` field to `profiles` and the `cards` metadata table. Create Storage buckets.
3. **Phase 3 (Hybrid loading validation)**: Update cards service layers to run the hybrid merge pipeline. Run verification tests to ensure static cards continue to load correctly.
4. **Phase 4 (Admin Console Deployment)**: Implement the administration panels and guards under the `/admin` route.
5. **Phase 5 (Database-First Synchronization)**: Migrate all static card configurations to database records. Clean up fallback structures and reduce the code footprint of static mocks.

---

## 11. Performance Strategy

Adding dynamic resources must not degrade app loading performance or increase mobile page load times.

- **Image Conversion**: The admin client must compress image uploads to `.webp` format, keeping typical size under 150 KB.
- **Audio Compression**: Shouts and sounds are constrained to `.mp3` formats encoded at a maximum of 128kbps (mono preferred).
- **Lazy Loading**: The `/admin` routes must be dynamically split using React lazy loading (`lazy(() => import(...))`) so that non-admin players never download admin-specific bundle chunks.
- **Asset Caching**: Configure standard cache headers on the Supabase storage CDN (`Cache-Control: public, max-age=31536000`) for card-images.

---

## 12. Security & Policy Checklist

A security compliance framework protects database resources:

1. **No Guest Permissions**: Guest users cannot read profile roles or configure assets.
2. **Client-Side Sanitation**: Strip HTML tags and execute string trimming on text fields before queries are dispatched.
3. **Storage Bucket Restrictions**:
   - `card-images` bucket RLS allows inserts/updates only if `is_admin()` evaluates to `true`.
   - Public read access is restricted to `.webp`, `.png`, and `.jpg` file types.

---

## 13. Alpha Safety Principles

The Admin Lite design adheres to the **alpha stability philosophy**:
- **Automatic Fallbacks**: If a database card record contains a broken image URL, the client must fallback to a local placeholder icon without crashing the screen layout.
- **Rollback Safety**: If database tables are dropped, database triggers must automatically fall back to loading the default mock card collections.
- **Incremental Deployment**: The admin UI panels should be deployed completely hidden from public view until the `role = 'admin'` attribute is verified.

---

## 14. Architecture Review Board sign-off

This document is prepared to guide the upcoming implementation phase. By decoupling the administrative interface from core tactical simulation nodes, we protect battle resolutions while establishing a robust configuration utility for future A10 content expansions.
