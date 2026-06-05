# A10 Architectural Security Audit & Vulnerability Report

This document details the security vulnerabilities, trust boundary violations, and privilege escalation risks identified during the security audit of the A10 gacha soccer league social web application.

---

## 1. Direct Inventory Card Injection via Open `user_cards` `INSERT` Policy
* **Security Issue**: Unrestricted RLS `INSERT` policy on `user_cards`
* **Files Involved**:
  * [setup_database.sql](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql#L286-L287) (lines 286-287)
  * [cardsService.ts](file:///c:/c/A10%20a1.00/A10/src/services/cards/cardsService.ts#L313-L322) (lines 313-322)
* **Exploit Scenario**:
  1. A registered player logs in and captures their authenticated JWT and `user_id`.
  2. The player opens the browser's developer console or uses an API client to send a direct REST `POST` request to `/rest/v1/user_cards` via the public `anon` key.
  3. The payload specifies `user_id` matching their own ID and `card_id` matching any Legend or Black tier card UUID from the catalog.
  4. Because the `Allow users to insert their own user cards` RLS policy checks only `auth.uid() = user_id`, the database permits the insertion.
  5. The player directly registers ownership of the high-tier card, completely bypassing draw credit/ticket costs, level checks, and the server-side gacha randomizer.
* **Severity**: Critical
* **Recommended Mitigation**:
  * Remove the `Allow users to insert their own user cards` RLS policy entirely:
    ```sql
    DROP POLICY IF EXISTS "Allow users to insert their own user cards" ON public.user_cards;
    ```
  * Enforce that card additions to player inventories are only permitted through secure server-side RPC functions (like `draw_card_pack` and `draw_starter_card_transaction`) running as `SECURITY DEFINER`.

---

## 2. Privilege Escalation via Unrestricted `profiles` `UPDATE` Policy
* **Security Issue**: Missing column-level update validation on the `profiles` table RLS policy
* **Files Involved**:
  * [setup_database.sql](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql#L244-L245) (lines 244-245)
  * [useUserStore.ts](file:///c:/c/A10%20a1.00/A10/src/stores/useUserStore.ts#L283-L301) (lines 283-301)
  * [profileService.ts](file:///c:/c/A10%20a1.00/A10/src/services/profile/profileService.ts#L158-L213) (lines 158-213)
* **Exploit Scenario**:
  1. A standard player wants to access administrative tools and obtain unlimited credits.
  2. They execute a direct API update query on the `profiles` table:
     ```javascript
     await supabase.from('profiles')
       .update({ role: 'admin', draw_credits: 999999, level: 99 })
       .eq('id', my_uid);
     ```
  3. The RLS policy `Managers can update their own profile` only evaluates `auth.uid() = id`. Since the user is updating their own row, PostgreSQL executes the update.
  4. The player becomes an admin and gains `999999` draw credits.
  5. Upon page reload, the client fetches the profile, reads `role: 'admin'`, and unlocks the admin console.
* **Severity**: Critical
* **Recommended Mitigation**:
  * Restrict update privileges on the `profiles` table to non-sensitive columns only:
    ```sql
    REVOKE UPDATE ON public.profiles FROM authenticated;
    GRANT UPDATE(username, display_name, bio, avatar_url, avatar_type, banner_type, favorite_card_id) ON public.profiles TO authenticated;
    ```
  * Mutations to economy and role columns (`role`, `draw_credits`, `reward_tickets`, `wins`, `losses`, `level`, `xp`) should only occur through secure backend RPC functions.

---

## 3. PVP Match Snapshot Injection & Verification Tampering
* **Security Issue**: Match verification snapshot trust-on-client via standard insert permissions
* **Files Involved**:
  * [setup_database.sql](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql#L310-L311) (lines 310-311)
  * [20260603000000_database_integrity_fixes.sql](file:///c:/c/A10%20a1.00/A10/supabase/migrations/20260603000000_database_integrity_fixes.sql#L610) (line 610)
  * [battleService.ts](file:///c:/c/A10%20a1.00/A10/src/services/battle/battleService.ts#L221-L252) (lines 221-252)
* **Exploit Scenario**:
  1. A user wishes to farm wins and XP in PvP.
  2. The `battle_records` table permits authenticated inserts where `auth.uid() = attacker_id`. The user inserts a forged battle record with `status = 'matched'`.
  3. In the payload, the attacker manually modifies the snapshots:
     * `attacker_snapshot`: they set their own cards to `power = 150`, `attackingPower = 150`.
     * `defender_snapshot`: they set the defender's cards to `power = 0`, `defendingPower = 0`.
  4. They call the database RPC `resolve_pvp_battle(battle_id)`.
  5. The RPC loads the record, simulates the match using these forged snapshots, and rewards the attacker with a victory, XP, and profile statistics updates.
* **Severity**: High / Critical
* **Recommended Mitigation**:
  * Remove direct client write access on `battle_records`:
    ```sql
    DROP POLICY IF EXISTS "Allow authenticated insert of battle records" ON public.battle_records;
    ```
  * Enforce that a battle record can only be created via the secure `create_pvp_battle()` RPC. This RPC must fetch card lineups directly from backend tables (`squads` and `user_cards`) to prevent snapshot tampering.

---

## 4. Cards Table RLS Dependent on Compromised Role Column
* **Security Issue**: Cascading privilege escalation on `cards` catalog writes
* **Files Involved**:
  * [setup_database.sql](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql#L250-L281) (lines 250-281)
* **Exploit Scenario**:
  1. A player escalates their privilege to `admin` using Vulnerability 2.
  2. The RLS policies for `INSERT`, `UPDATE`, and `DELETE` on `public.cards` check if a record in `profiles` exists for the user where `role = 'admin'`.
  3. The database permits the user to alter, delete, or create cards in the global catalog.
* **Severity**: Critical
* **Recommended Mitigation**:
  * Correct the role escalation vulnerability in `profiles` (Vulnerability 2) to prevent unauthorized users from achieving admin status.

---

## 5. Direct Client Storage Uploads & Asset Overwrite (Upsert)
* **Security Issue**: Unrestricted uploads and overwrite access to public asset buckets
* **Files Involved**:
  * [storageService.ts](file:///c:/c/A10%20a1.00/A10/src/services/storage/storageService.ts#L102-L107) (lines 102-107, 146-151)
  * [setup_database.sql](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql#L770-L777) (lines 770-777)
* **Exploit Scenario**:
  1. An attacker gains admin status via Vulnerability 2.
  2. They trigger `supabase.storage.from('card-assets').upload(...)` from the client.
  3. Because `upsert: true` is allowed, they upload an arbitrary image to a predictable path matching an existing card slug (e.g., `/card-assets/mohanlal.png`).
  4. The image replaces the legitimate catalog asset site-wide, leading to public application defacement.
* **Severity**: High
* **Recommended Mitigation**:
  * Handle storage uploads via backend Edge Functions that generate short-lived signed URLs.
  * Disable client-directed `upsert` updates on files.
  * Use random unique identifiers (such as UUID v4) instead of predictable slugs for asset file names.

---

## 6. Production Bypass via LocalStorage Developer Mock Mode
* **Security Issue**: Client-side developer bypass logic exposes admin functionality in production
* **Files Involved**:
  * [authService.ts](file:///c:/c/A10%20a1.00/A10/src/services/auth/authService.ts#L24-L40) (lines 24-40)
  * [profileService.ts](file:///c:/c/A10%20a1.00/A10/src/services/profile/profileService.ts#L140-L142) (lines 140-142)
* **Exploit Scenario**:
  1. An anonymous user loads the production site.
  2. They run `localStorage.setItem('a10-mock-session', 'true')` in their browser console and reload.
  3. The authentication logic intercepts this and mounts a mock session, identifying them as the mock admin (`manager10`) with `role = 'admin'`.
  4. Although the user cannot fetch or write to the real Supabase database, they bypass all frontend auth guards, gain access to the admin panel configurators, and run local mock simulations.
* **Severity**: Medium
* **Recommended Mitigation**:
  * Wrap all developer bypass and mock session branches in strict compile-time checks:
    ```typescript
    if (import.meta.env.DEV && cachedMockSession) { ... }
    ```
    This ensures the compiler completely strips mock credentials from production bundles.

---

## 7. Client-Side Only Admin Route Guard
* **Security Issue**: Frontend-only dashboard authorization check
* **Files Involved**:
  * [AdminProtectedRoute.tsx](file:///c:/c/A10%20a1.00/A10/src/components/layout/AdminProtectedRoute.tsx#L67-L69) (lines 67-69)
* **Exploit Scenario**:
  1. A player wants to view the admin console layout.
  2. They manipulate the in-memory Zustand store states (`useUserStore`) using browser extension tools, changing their client-side role to `admin`.
  3. The route guard evaluates the manipulated memory state and allows them to navigate to and render the admin views.
* **Severity**: Medium
* **Recommended Mitigation**:
  * Enforce that sensitive route authorization checks evaluate signed token claims or query verified backend states instead of trusting mutable frontend state containers.

---

## 8. Unvalidated redirect parameter in Authentication Flow (Open Redirect)
* **Security Issue**: Lack of verification on redirect destination path query parameters
* **Files Involved**:
  * [LoginPage.tsx](file:///c:/c/A10%20a1.00/A10/src/pages/auth/LoginPage.tsx#L25) (lines 25, 78)
* **Exploit Scenario**:
  1. An attacker crafts a link: `https://a10-app.com/login?redirect=https://phishing-attacker-site.com`.
  2. The victim logs in successfully on the legitimate application page.
  3. After authentication, the client executes `navigate(redirectPath)`.
  4. If absolute links are navigated by the router, the browser is redirected to the attacker's page, exposing the user to phishing attacks.
* **Severity**: Low / Medium
* **Recommended Mitigation**:
  * Sanitize the `redirect` URL parameter before navigating to ensure it is a relative path (e.g., must start with a single `/` and not absolute protocols):
    ```typescript
    const cleanRedirect = redirectPath.startsWith('/') && !redirectPath.startsWith('//') ? redirectPath : '/';
    ```

---

## 9. Referral IP Validation Headers Spoofing
* **Security Issue**: Reliance on client-provided headers for anti-abuse checks
* **Files Involved**:
  * [setup_database.sql](file:///c:/c/A10%20a1.00/A10/supabase/setup_database.sql#L497-L504) (lines 497-504)
* **Exploit Scenario**:
  1. A user creates referral farms to claim credit milestones.
  2. The `apply_referral_code` RPC checks the IP from `X-Forwarded-For` or `X-Real-IP` to prevent duplicates.
  3. The user crafts requests, passing randomized IP values in the `X-Forwarded-For` header.
  4. The RPC executes and bypasses duplicate IP checks.
* **Severity**: Low / Medium
* **Recommended Mitigation**:
  * Configure the proxy server to overwrite `X-Forwarded-For` with the true connecting IP and drop any incoming client-controlled header values before the request reaches PostgREST.
