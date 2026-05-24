# A10 Architectural Security & Trust Model Documentation

This document defines the foundational **Security Architecture** for the A10 mobile-first gacha soccer league social web game. It explains why security choices were made, where the boundaries of trust lie, and how the codebase remains hardened against tampering while remaining solo-developer friendly.

---

## 1. Core Trust Boundaries

```mermaid
graph TD
    Client["Client Web App (Untrusted)"] -- "1. Standard Queries" --> REST["Supabase REST Gateway (RLS Rules Enforced)"]
    Client -- "2. Transactions (Draw Gacha, Referrals)" --> RPC["Secure DB Functions / RPC (Trusted Boundary)"]
    
    subgraph Supabase Backend (Trusted Network)
        REST --> PostgreSQL[("PostgreSQL Database")]
        RPC --> SQLChecks["Validation & Math Logic"]
        SQLChecks --> PostgreSQL
    end
```

### The Golden Rule: The Client is Untrusted
In web applications, the client bundle (JavaScript, HTML, CSS running inside a user's browser) can be easily inspected, decompiled, and manipulated. 
* **Rule**: Client application code must *never* make authoritative security, accounting, or gameplay validation decisions.
* **Implementation**: The database is treated as the single source of truth. The client simply reports desired actions, which the backend fully verifies before making mutations.

---

## 2. Supabase API Keys and Client Security

Supabase provides two main API keys during project initialization. It is critical to understand their usage constraints:

### 2.1 The `anon` Key (Safe for Public Use)
* **Purpose**: Identifies the client to the Supabase API and handles user authorization tokens.
* **Security Model**: The `anon` key is fully public and embedded in the client application bundle. It possesses *no admin permissions*. All operations executed using this key are strictly checked by **Row Level Security (RLS)** rules.
* **Access Rules**: Without a valid RLS policy enabling public access or matching active user IDs, the `anon` key yields zero results.

### 2.2 The `service_role` Key (Strict Secret)
* **Purpose**: Bypasses Row Level Security policies completely to perform administrative management.
* **Security Model**: **Must never be included in the frontend client source code.**
* **Compromise Risk**: If exposed, a malicious user can instantly read, overwrite, or delete every row across all tables (including auth credentials).
* **Usage Strategy**: Only run in isolated backend environments (e.g., Supabase Edge Functions, backend server scripts, or secure database triggers).

---

## 3. Row Level Security (RLS) Philosophy

By default, every table created in A10 must have RLS explicitly enabled:
```sql
ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
```
When RLS is active, all direct SQL queries sent via the `anon` key are filtered using PostgreSQL `USING` and `WITH CHECK` clauses.

### 3.1 Data Access Matrix
| Table Name | SELECT Policy | INSERT Policy | UPDATE Policy | DELETE Policy |
| :--- | :--- | :--- | :--- | :--- |
| `profiles` | `true` (Publicly readable) | `auth.uid() = id` (Owner signup) | `auth.uid() = id` (Owner edit only) | `false` (Disabled) |
| `cards` | `true` (Standard public roster) | `false` (Admin only) | `false` (Admin only) | `false` (Admin only) |
| `user_cards` | `true` (View collection roster) | `false` (Secure RPC only) | `false` (Secure RPC only) | `false` (Disabled) |
| `squads` | `true` (Pitch preview) | `auth.uid() = user_id` | `auth.uid() = user_id` | `false` (Disabled) |
| `referrals` | `auth.uid() = referrer_id OR auth.uid() = referee_id` | `false` (Secure RPC only) | `false` (Disabled) | `false` (Disabled) |

---

## 4. Economic Security & RPC Validation Rules

Game mechanics that affect credit balances or card inventories are sensitive and must be guarded strictly:

### 4.1 Secure Gacha Draws (`draw_card_pack`)
Managers spend currency (`draw_credits`) to draw character Ball cards. 
* **Exploit Risk**: A modified client sends a direct INSERT query into `user_cards` claiming they drew a Legend tier player for free.
* **Defense**: 
  1. The client has **zero write permissions** on the `user_cards` table.
  2. The draw is triggered via a database function: `supabase.rpc('draw_card_pack', { p_banner })`.
  3. The SQL function performs transaction-safe verification:
     * Validates that the active user possesses enough credits (`draw_credits >= cost`).
     * Subtracts the cost from the user's profile row inside the same database transaction block.
     * Computes gacha probability odds securely using database-side random seed algorithms.
     * Inserts the resulting card into the user's inventory.
     * Commits the transaction.

---

## 5. Threat Modeling & Future System Protections

As the game expands in Stage 3 and beyond, specific threat vectors must be systematically guarded:

### 5.1 Referral Abuse and Farms
* **Threat**: A player signs up using fake accounts, typing their own referral code repeatedly to farm legendary cards and massive credit rewards.
* **Defense**:
  - Implement dynamic device fingerprinting or email verification restrictions.
  - Require the referee profile to complete initial milestones (e.g., set a squad, participate in 3 matches) before the referrer receives rewards.
  - Enforce database-level uniqueness constraints so a referee profile can only ever apply *one* code.

### 5.2 Marketplace and Trading Manipulation
* **Threat**: A user signs up multiple accounts, draws starter packs, and trades all good cards to their main account for worthless white cards.
* **Defense**:
  - Enforce a minimum account level (e.g., Level 5) before trading features unlock.
  - Add market-making automated pricing brackets (cards can only be traded/sold within realistic ranges computed by rarity).
  - Impose daily transaction limits on peer-to-peer transfers.

### 5.3 Asynchronous Battle Manipulation
* **Threat**: A player intercepts the HTTP simulation request and reports a fake 5-0 win over a high-tier opponent to inflate their rank.
* **Defense**:
  - Do not let the client compute the battle outcome.
  - The client simply submits a request: `supabase.rpc('simulate_match', { match_id })`.
  - The server-side code resolves the teams, calculates chemistry, seeds the match, simulates the game ticks, and writes the results to the database securely.
  - The client only receives the final replay log to render visually.

---

## 6. Security Checklist for Developers

When writing new features, always ask:
1. **Does this code alter user inventory or cash balances?** If yes, it must be an **RPC function** with transaction-safe checks, not a direct client mutation.
2. **Is RLS enabled on the new table?** Always run `ALTER TABLE` during table migrations.
3. **Does the client query expose raw user metadata?** Ensure columns containing passwords, email metadata, or audit sessions are excluded from public selects.
