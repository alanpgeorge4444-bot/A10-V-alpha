# RLS Policies & Trigger Overlap Audit

This document compiles findings regarding duplicate policies, overlapping RLS rules, trigger conflicts, repeated grants, and potential security holes related to policy ordering in the A10 database architecture.

---

## 1. Duplicate & Overlapping RLS Policies

Across the 19 migration files and `setup_database.sql`, many RLS policies are declared multiple times. While safe if preceded by `DROP POLICY IF EXISTS`, executing these scripts out-of-order or using the deprecated `setup_database.sql` will overwrite security settings.

| Table | Policy Name | Command | Created In | Duplicated In | Risk |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `public.profiles` | `Profiles are publicly readable` | `SELECT` | `20260522130000` | `20260525190000`, `setup_database.sql` | Redundant definitions. |
| `public.profiles` | `Managers can update their own profile` | `UPDATE` | `20260522130000` | `20260525190000`, `setup_database.sql` | Overwrites security logic. |
| `public.cards` | `Allow public read access to cards` | `SELECT` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.cards` | `Allow admin insert access to cards` | `INSERT` | `20260525190000` | `setup_database.sql` | Redundant. |
| `public.cards` | `Allow admin update access to cards` | `UPDATE` | `20260525190000` | `setup_database.sql` | Redundant. |
| `public.cards` | `Allow admin delete access to cards` | `DELETE` | `20260525190000` | `setup_database.sql` | Redundant. |
| `public.user_cards` | `Allow users to read their own user cards` | `SELECT` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.user_cards` | `Allow users to update their own user cards` | `UPDATE` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.squads` | `Allow users to read their own squad` | `SELECT` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.squads` | `Allow users to insert their own squad` | `INSERT` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.squads` | `Allow users to update their own squad` | `UPDATE` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.squads` | `Allow users to delete their own squad` | `DELETE` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.referrals` | `Allow users to read referrals they are involved in` | `SELECT` | `20260522140000` | `setup_database.sql` | Redundant. |
| `public.battle_records` | `Allow public read access to battle records` | `SELECT` | `20260524150000` | `setup_database.sql` | Redundant. |
| `public.battle_shields` | `Allow public read access to battle shields` | `SELECT` | `20260524150000` | `setup_database.sql` | Redundant. |
| `public.battle_shields` | `Allow authenticated modification of battle shields` | `ALL` | `20260524150000` | `setup_database.sql` | Redundant. |
| `public.battle_logs` | `Allow authenticated read of battle logs` | `SELECT` | `20260524150000` | `setup_database.sql` | Redundant. |
| `public.battle_logs` | `Allow authenticated insert of battle logs` | `INSERT` | `20260524150000` | `20260525190000`, `setup_database.sql` | Redundant. |

---

## 2. Insecure Policies (Overwrite Regression Risks)

A critical hazard was identified in how legacy files override security fixes:

1. **`user_cards` Direct Insert Policy**:
   - *Security Fix (`20260603010000_security_fixes.sql`)*: Drops `Allow users to insert their own user cards` policy to block direct client injections. Cards must only be awarded via server-side transactions (`draw_card_pack`, daily reward claims, etc.).
   - *Overwrite Hazard*: Running `setup_database.sql` or `20260525190000_sync_missing_schema_objects.sql` recreates this policy, allowing a client to cheat and write any card directly to their inventory.
2. **`battle_records` Direct Insert Policy**:
   - *Security Fix (`20260603010000_security_fixes.sql`)*: Drops `Allow authenticated insert of battle records` policy to prevent clients from fabricating match results. Matches must go through the database resolver `resolve_pvp_battle`.
   - *Overwrite Hazard*: Running `setup_database.sql` or `20260524150000_stage11a_battle_foundation.sql` (prior to safety edits) recreates it, bypassing the PvP resolution rules.

---

## 3. Conflicting Triggers

- **`trigger_sync_squad_power` on `public.squads`**:
  - *Conflict*: Originally defined in `20260527140000` to run `AFTER INSERT OR UPDATE` of gk, lb, cb1, cb2, rb, dmf, cmf1, cmf2, lwf, cf, rwf. It is redefined in `20260603000000` to run `BEFORE INSERT OR UPDATE` of the same columns to calculate both `NEW.total_power` and update `profiles.squad_power` before database commit.
  - *Resolution*: The consolidated safe migration drops the outdated trigger first to ensure only the `BEFORE` trigger executes, preventing double-calculation side effects.

---

## 4. Repeated Permissions Grants

- Multiple files execute `GRANT EXECUTE` on public functions to roles `anon` or `authenticated`. For example:
  - `GRANT EXECUTE ON FUNCTION public.draw_card_pack(UUID, TEXT) TO authenticated` is in `20260522140000`, `20260524140000`, `20260525180000`, `20260603000000`, and `setup_database.sql`.
  - While PostgreSQL handles repeated grants natively, it clutter schema definitions and is unified under the consolidated script.

---

## 5. Unsafe RLS Ordering on Profiles

- **The Issue**: On the `profiles` table, the UPDATE policy permits user updates if `auth.uid() = id`.
- **The Exploit**: Under standard RLS rules, this policy allows a user to update any column in their row. An attacker could issue an update to alter their own `role` to `'admin'` or increase their `draw_credits` to `999999`.
- **The Safeguard**: To prevent this privilege escalation, `20260603010000_security_fixes.sql` implemented `trigger_check_profile_column_privileges` which runs `BEFORE UPDATE`. It intercepts any update and throws an exception if the client attempts to modify sensitive columns, creating a mandatory application-level firewall.
- **Critical Requirement**: This trigger MUST remain active and is prioritized at the top of the consolidated execution order.
