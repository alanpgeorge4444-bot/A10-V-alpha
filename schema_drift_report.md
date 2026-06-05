# Schema Drift Report

This document reports on the schema drifts, missing constraints, index differences, outdated functions, and type definition drifts identified during the safety audit of A10 database files.

---

## 1. Missing Database Constraints

The historical `setup_database.sql` does not include critical integrity constraints introduced in `20260603000000_database_integrity_fixes.sql`. Running only `setup_database.sql` leaves the database vulnerable to negative balances and self-combat.

| Table | Constraint Name | Type | Purpose | Status in `setup_database.sql` |
| :--- | :--- | :--- | :--- | :--- |
| `public.profiles` | `check_draw_credits_non_negative` | `CHECK (draw_credits >= 0)` | Prevents negative credit balance exploits. | **MISSING** |
| `public.profiles` | `check_reward_tickets_non_negative` | `CHECK (reward_tickets >= 0)` | Prevents negative ticket balance exploits. | **MISSING** |
| `public.profiles` | `check_xp_non_negative` | `CHECK (xp >= 0)` | Prevents negative XP. | **MISSING** |
| `public.profiles` | `check_level_positive` | `CHECK (level >= 1)` | Prevents players dropping below level 1. | **MISSING** |
| `public.profiles` | `check_wins_non_negative` | `CHECK (wins >= 0)` | Prevents negative win counters. | **MISSING** |
| `public.profiles` | `check_losses_non_negative` | `CHECK (losses >= 0)` | Prevents negative loss counters. | **MISSING** |
| `public.battle_records` | `check_no_self_combat` | `CHECK (attacker_id <> defender_id)` | Prevents self-battles (XP farming). | **MISSING** |

---

## 2. Missing Performance & Foreign Key Indexes

The following indexes are critical for query optimization (especially for matchmaking and squad loading) but are completely absent from `setup_database.sql`:

- **Squad Position Indexes**:
  - `idx_squads_gk` on `public.squads(gk)`
  - `idx_squads_lb` on `public.squads(lb)`
  - `idx_squads_cb1` on `public.squads(cb1)`
  - `idx_squads_cb2` on `public.squads(cb2)`
  - `idx_squads_rb` on `public.squads(rb)`
  - `idx_squads_dmf` on `public.squads(dmf)`
  - `idx_squads_cmf1` on `public.squads(cmf1)`
  - `idx_squads_cmf2` on `public.squads(cmf2)`
  - `idx_squads_lwf` on `public.squads(lwf)`
  - `idx_squads_cf` on `public.squads(cf)`
  - `idx_squads_rwf` on `public.squads(rwf)`
- **Social & Referrals Index**:
  - `idx_profiles_referred_by` on `public.profiles(referred_by_id)`
- **PvP Combat Logs Index**:
  - `idx_battle_logs_battle_id` on `public.battle_logs(battle_id)`

---

## 3. Outdated and Missing RPC Functions

Running `setup_database.sql` drops the latest versions of RPCs and replaces them with outdated, exploitable, or incomplete logic:

1. **`draw_card_pack`**:
   - *Migration Version (`20260603000000`)*: Secure transaction that locks profile (`FOR UPDATE`), deducts 100 credits (or 1 ticket for Legend), rolls rarity, awards card, and returns updated balances.
   - *`setup_database.sql` Version*: Insecure mock gacha that awards a card for free, performs no profile locks, and does not deduct draw credits.
2. **`claim_invite_milestone`**:
   - *Migration Version (`20260603000000`)*: Employs a row-level lock (`FOR UPDATE`) on the profiles table to prevent double-claiming race conditions.
   - *`setup_database.sql` Version*: Standard query without lock, susceptible to race conditions.
3. **`draw_starter_card_transaction`**:
   - *Migration Version (`20260528140000` / `20260603000000`)*: Safe transaction utilizing `auth.uid()`, locking user profile, and decrementing remaining draws.
   - *`setup_database.sql` Version*: **MISSING** (gacha fails completely for starter onboarding).
4. **`claim_daily_reward_transaction`**:
   - *Migration Version (`20260603010000`)*: Authoritative calendar claim logic with streak calculations and Gold card payouts.
   - *`setup_database.sql` Version*: **MISSING** (daily reward check-ins fail).
5. **`resolve_pvp_battle`**:
   - *Migration Version (`20260603000000`)*: Server-side battle resolution algorithm.
   - *`setup_database.sql` Version*: **MISSING** (PvP matches cannot be resolved on the database).

---

## 4. Missing Database Triggers

Five critical triggers added in the final migrations are missing from `setup_database.sql`:

1. **`trigger_check_profile_column_privileges`** on `public.profiles`:
   - Prevents clients from updating critical columns (`role`, `draw_credits`, `xp`, `wins`, etc.) directly via Supabase client library.
2. **`trigger_verify_squad_card_ownership`** on `public.squads`:
   - Verifies that a player actually owns the cards they place in their squad positions (gk, cb, cf, etc.) before saving, blocking lineup forgery.
3. **`trigger_sync_squad_power`** on `public.squads`:
   - Automatically recalculates squad average rating and updates `squad_power` on saving a squad.
4. **`trigger_user_card_deleted`** on `public.user_cards`:
   - Recalculates squad rating and user profile power if a card equipped in their squad is deleted from inventory.
5. **`trigger_squad_deleted`** on `public.squads`:
   - Resets user `squad_power` to `0` if their roster is deleted.

---

## 5. TypeScript Type Definition Drift (`database.ts`)

A type drift exists in the frontend codebase:
- **Missing RPC Type**: `resolve_pvp_battle` function is missing from the database type interface in [`/src/types/database.ts`](file:///c:/c/A10%20a1.00/A10/src/types/database.ts) (line 570+).
- **Impact**: In [`/src/stores/useBattleStore.ts`](file:///c:/c/A10%20a1.00/A10/src/stores/useBattleStore.ts) (line 400), the app is forced to cast `(supabase as any).rpc('resolve_pvp_battle', ...)` to compile.
- **Mitigation**: The type definitions inside `database.ts` should be updated to include `resolve_pvp_battle` under public functions to restore full type safety.
