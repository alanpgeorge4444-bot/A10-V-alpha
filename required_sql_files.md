# Required SQL Migration Files & Execution Order

This document details the SQL migration files that are active and necessary to build the database schema for the A10 project, along with their correct execution sequence.

## Live Database Upgrade (Recommended)

To update the live production database safely, execute a single consolidated script:

| File Name | Path | Description |
| :--- | :--- | :--- |
| **`consolidated_safe_migration.sql`** | [`/consolidated_safe_migration.sql`](file:///c:/c/A10%20a1.00/A10/consolidated_safe_migration.sql) | **Unified Production-Safe Schema**. Consolidates all tables, columns, indexes, RLS policies, triggers, and RPCs into a single, idempotent, and non-destructive script. Safe to rerun on live data. |

---

## Incremental Execution Sequence (For new/local databases)

If building the database schema from scratch using step-by-step migrations, run these files in the exact order listed below. 

> [!IMPORTANT]
> All policy-creation statements and constraints in the migrations below have been edited to include `DROP POLICY IF EXISTS` and constraint existence checks, making them completely safe to execute.

### 1. [`20260522120000_create_profiles_table.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260522120000_create_profiles_table.sql)
- **Purpose**: Creates the base `profiles` table linked to `auth.users` via a foreign key, and enables RLS.
- **Why Required**: Foundation of user registration and profile management.

### 2. [`20260522130000_auth_triggers.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260522130000_auth_triggers.sql)
- **Purpose**: Creates the `handle_new_user` trigger function to automatically provision profile records when a user signs up.
- **Why Required**: Automates the onboarding process. Also includes username-to-email resolution helpers.

### 3. [`20260522140000_core_game_entities.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260522140000_core_game_entities.sql)
- **Purpose**: Defines `rarity_type`, `position_type`, and `release_type` enums. Creates `cards`, `user_cards`, `squads`, and `referrals` tables with indexes and initial RLS policies.
- **Why Required**: Establishes the core catalog, inventory, roster, and social link structures.

### 4. [`20260523150000_expand_profiles.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260523150000_expand_profiles.sql)
- **Purpose**: Expands profiles with display names, levels, XP, squad power, match records (wins/losses), last active timestamp, and favorite card reference.
- **Why Required**: Enables user customization, stats tracking, and progression.

### 5. [`20260524120000_stage10_referrals.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260524120000_stage10_referrals.sql)
- **Purpose**: Adds invite milestone tracking (`claimed_invite_milestones` array) to profiles, and adds IP tracking/anti-abuse metadata columns to referrals.
- **Why Required**: Powers the Stage 10 referral verification and invite rewards.

### 6. [`20260524130000_stage10a_milestones.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260524130000_stage10a_milestones.sql)
- **Purpose**: Redefines `claim_invite_milestone` to support infinite repeatable milestone rewards for users with 10+ verified invites.
- **Why Required**: Drives long-term referral engagement.

### 7. [`20260524140000_stage10h_recruit_economy.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260524140000_stage10h_recruit_economy.sql)
- **Purpose**: Updates `draw_card_pack` probabilities and ensures White and Legend cards are excluded from standard gacha.
- **Why Required**: Aligns gacha behavior with gameplay economy rules.

### 8. [`20260524150000_stage11a_battle_foundation.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260524150000_stage11a_battle_foundation.sql)
- **Purpose**: Creates `battle_records`, `battle_shields`, and `battle_logs` tables with indexes and initial RLS.
- **Why Required**: Provides the schema foundation for PvP matches and battle histories.

### 9. [`20260524160000_stage11a_combat_stats.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260524160000_stage11a_combat_stats.sql)
- **Purpose**: Adds `attackingPower` and `defendingPower` columns to `cards`.
- **Why Required**: Allows split offense/defense stats for cards rather than just overall power.

### 10. [`20260525140000_stage11c_soft_disable_columns.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260525140000_stage11c_soft_disable_columns.sql)
- **Purpose**: Adds soft-disable toggle columns: `is_active`, `available_in_standard_pool`, `available_in_starter_pool`, `hidden_from_recruit`, `event_only` to `cards`.
- **Why Required**: Allows admin control over card availability.

### 11. [`20260525180000_add_missing_card_columns.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260525180000_add_missing_card_columns.sql)
- **Purpose**: Adds `audio_url`, `image_url`, `overall`, and `details` columns to `cards`, and updates `draw_card_pack` to respect the `is_active` flag.
- **Why Required**: Prevents crashes when the admin panel writes to these columns.

### 12. [`20260525190000_sync_missing_schema_objects.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260525190000_sync_missing_schema_objects.sql)
- **Purpose**: Adds `reward_tickets` and `role` to `profiles`, provisions standard storage buckets, and syncs admin-specific RLS policies.
- **Why Required**: Necessary for recruit ticket currency and admin privileges.

### 13. [`20260527120000_sync_progression_columns.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260527120000_sync_progression_columns.sql)
- **Purpose**: Adds `daily_streak`, `last_claimed_date`, `missions`, `starter_claimed`, `starter_draws_remaining`, `starter_completed`, `starter_show_onboarding` columns to `profiles`.
- **Why Required**: Syncs daily rewards and starter pack mission progression to the database.

### 14. [`20260527130000_draw_starter_card_transaction.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260527130000_draw_starter_card_transaction.sql)
- **Purpose**: Implements `draw_starter_card_transaction(user_id)` to atomically handle starter pack gacha draws and attempts remaining.
- **Why Required**: Moves gacha mechanics and card allocation to a server-side transaction.

### 15. [`20260527140000_matchmaking_real_players.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260527140000_matchmaking_real_players.sql)
- **Purpose**: Adds trigger to automatically calculate squad rating (`squad_power`) and profiles.squad_power on squads change. Creates `get_matchmaking_opponents` RPC.
- **Why Required**: Enables real-player PvP matchmaking.

### 16. [`20260527150000_create_pvp_battle.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260527150000_create_pvp_battle.sql)
- **Purpose**: Creates `create_pvp_battle()` to safely initialize a PvP matchmaking record and snapshots lineups.
- **Why Required**: Secures match creation from client forgery.

### 17. [`20260528140000_starter_pack_lifetime.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260528140000_starter_pack_lifetime.sql)
- **Purpose**: Adds lifetime starter pack columns. Replaces `draw_starter_card_transaction` with a parameterless signature utilizing `auth.uid()`.
- **Why Required**: Resolves authentication securely on the server.

### 18. [`20260603000000_database_integrity_fixes.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260603000000_database_integrity_fixes.sql)
- **Purpose**: Enforces non-negative checks on currency, checks card ownership, implements server-side battle resolver `resolve_pvp_battle`, and secures `draw_card_pack` transaction.
- **Why Required**: Essential to block credit exploits and client-side simulation hacking.

### 19. [`20260603010000_security_fixes.sql`](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260603010000_security_fixes.sql)
- **Purpose**: Installs `check_profile_column_privileges` trigger, revokes client-side INSERT policies on `user_cards` and `battle_records`, and implements `claim_daily_reward_transaction`.
- **Why Required**: Restricts direct client writes to currency, matches, and card tables.
