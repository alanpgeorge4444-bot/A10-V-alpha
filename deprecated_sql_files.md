# Deprecated & Unsafe SQL Files

This document lists SQL scripts in the repository that are obsolete, redundant, or represent high-risk operations. These files should **not** be executed on the live production database.

---

## 1. Unified Setup Script: `setup_database.sql`
- **Path**: [`/supabase/setup_database.sql`](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql)
- **Status**: **OBSOLETE & SECURITY RISK**
- **Reason**: 
  - This script contains a historical snapshot of the database before critical security and integrity patches were applied.
  - **Security Hazard**: It includes insecure RLS policies like `"Allow users to insert their own user cards"` and `"Allow authenticated insert of battle records"`, which allow client-side card fabrication and match manipulation. These policies were explicitly revoked in `20260603010000_security_fixes.sql`. Running this file will re-enable them.
  - **Outdated Code**: It contains old versions of `draw_card_pack` and `claim_invite_milestone` that lack transaction locks (`FOR UPDATE`) and credit deduction checks.
  - **Missing Assets**: It completely lacks the triggers and tables for PvP combat, daily rewards, and starter pack sync.
- **Replacement**: Use [`/consolidated_safe_migration.sql`](file:///c:/c/A10%20a1.00/A10/consolidated_safe_migration.sql) for a unified, production-safe representation of the schema.

---

## 2. Alpha Reset Script: `reset_alpha_state.sql`
- **Path**: [`/supabase/reset_alpha_state.sql`](file:///c:/c/A10%20a1.00/A10/supabase/reset_alpha_state.sql)
- **Status**: **HIGH RISK / DEVELOPMENT ONLY**
- **Reason**:
  - Wipes all registered accounts, squad line-ups, collection inventories, referrals, and matchmaking logs via raw `DELETE FROM` statements targeting `auth.users` and `public.profiles`.
  - Disables triggers temporarily using `session_replication_role = 'replica'` to bypass foreign key checks during cascade deletes.
- **Safety Warning**: **NEVER** run this on the production database, as it will cause permanent loss of player progression.

---

## 3. Placeholder Policy File: `profiles_policies.sql`
- **Path**: [`/supabase/policies/profiles_policies.sql`](file:///c:/c/A10%20a1.00/A10/supabase/policies/profiles_policies.sql)
- **Status**: **REDUNDANT DUPLICATE**
- **Reason**:
  - Defines base SELECT and UPDATE policies for the `profiles` table.
  - These policies are already fully defined and managed by the main migrations (`20260522120000`, `20260525190000`) and the consolidated migration script.
  - Running this file is redundant.

---

## 4. Starter Cards Seed: `cards_seed.sql`
- **Path**: [`/supabase/seeds/cards_seed.sql`](file:///c:/c/A10%20a1.00/A10/supabase/seeds/cards_seed.sql)
- **Status**: **DEV-ONLY PLACEHOLDER**
- **Reason**:
  - An empty placeholder file.
  - Master cards are populated dynamically, seeded via migrations, or managed through the admin dashboard.
- **Safety Warning**: Safe to ignore. Do not upload.

---

## 5. Destructive Cleanup Blocks in Migrations
- **Associated File**: [`20260525190000_sync_missing_schema_objects.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260525190000_sync_missing_schema_objects.sql) (Lines 77-103)
- **Status**: **SUPERSEDED DEVELOPMENT CLEANUP**
- **Reason**:
  - This section of the migration script runs `DELETE FROM public.user_cards` and `DELETE FROM public.cards` targeting specific card slugs to purge mock assets.
  - While it was appropriate for synchronizing schema versions during development, running it on a live database carries risks of breaking user cards if users acquired those cards.
  - **Handling**: These deletion blocks are excluded from the consolidated production migration script.
