# Supabase Backend Configuration Directory

This directory contains the database migration scripts, table schemas, and Row Level Security (RLS) policies for the **A10** project.

---

## 1. Directory Structure

```text
supabase/
 ├── migrations/            # SQL DDL migration files (tables, indexes, views, RPCs)
 └── policies/              # SQL Row Level Security (RLS) policies grouped by table
```

---

## 2. Migration Naming Convention

All SQL files added to the `migrations/` folder must comply with the following format:

```text
<YYYYMMDDHHMMSS>_<brief_snake_case_description>.sql
```

### Examples:
* `20260522120000_create_profiles_table.sql`
* `20260522123000_create_cards_and_inventory.sql`
* `20260522130000_add_referral_code_triggers.sql`

### Naming Rules:
1. **Timestamp Prefix**: Always use the UTC date and time format `YYYYMMDDHHMMSS` to ensure sequential execution by the Supabase CLI.
2. **Action-Oriented Description**: Keep descriptions concise, lowercase, and separated by underscores.
3. **No Overwrites**: Once a migration file is executed in staging/production, it must never be modified. Create a new, sequential migration file to perform alterations.

---

## 3. Row Level Security (RLS) Guidelines

Row Level Security (RLS) is enabled on all tables by default. Frontend clients access tables via the anonymous REST endpoint using JWT authentication.

### Core Policies Intended:
* **`profiles`**:
  * `SELECT`: Publicly read-only to allow viewing leaderboards and referral usernames.
  * `INSERT`/`UPDATE`: REST-restricted to the authenticated user owning the row (`auth.uid() = id`).
* **`cards`**:
  * `SELECT`: Publicly readable by all players.
  * `INSERT`/`UPDATE`/`DELETE`: Restricted to database administrator bypasses (service-role only).
* **`user_cards`**:
  * `SELECT`: Publicly readable to support viewing other managers' inventories.
  * `INSERT`/`UPDATE`: Restrict to database-level secure functions (RPCs). Users cannot directly mint card rows.
* **`squads`**:
  * `SELECT`: Publicly readable to inspect squads on the pitch.
  * `INSERT`/`UPDATE`: Authenticated owners only (`auth.uid() = user_id`).
* **`referrals`**:
  * `SELECT`: Readable only by the involved parties (`auth.uid() = referrer_id OR auth.uid() = referee_id`).
  * `INSERT`: Secure server RPC trigger only.

---

## 4. Secure Client Rules & Trust Boundaries

1. **Anonymous API Key**: The `anon` key is safe to expose in client source code. It only unlocks access to tables with explicit RLS policies. It *never* bypasses security rules.
2. **Zero-Trust Economic Values**: Client applications must *never* make direct insert/update mutations affecting coin balances (`draw_credits`), card minting, or squad chemistry. The client is treated as untrusted.
3. **Server-Side Verification**: Actions like drawing a card, applying referral invites, and processing match simulations must be handled exclusively via Supabase Database Functions (RPCs) executing securely behind the database gateway, validating constraints before returning data.
