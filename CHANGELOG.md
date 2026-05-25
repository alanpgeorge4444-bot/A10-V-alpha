# Changelog — A10

All notable changes to **A10** are documented in this file.  
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [0.121] — Closed Alpha — 2026-05-25

### 🚀 Initial Release — Closed Alpha Configuration
> Commit `4cfdf0f` — 2026-05-24

Full initial project setup including core game systems, authentication, UI framework, database schema, and game assets.

**Core Stack:** React 19 · TypeScript 6 · Vite 8 · Supabase · Zustand · TailwindCSS 4 · React Router 7

---

### ✨ Features

#### Authentication
- **Username + password based registration and login** (`d49bb2a` — 2026-05-24)  
  Transitioned the auth system under the hood to a purely username/password model, simplifying onboarding.
- **Restore email address field to registration and login pages** (`bec154a` — 2026-05-24)  
  Reverted the UI to keep the email field visible on auth pages while maintaining the simplified backend flow.

#### Profile
- **Username update feature with >8 character validation** (`b7b899b` — 2026-05-25)  
  Users can now change their username from the profile page. Enforces a minimum length of 8 characters with real-time validation feedback.
- **Restore premium ProfileHeader** (`0a122f9` — 2026-05-25)  
  Removed all debug instrumentation and restored the full premium profile header design.
- **Restore working simple ProfileHeader layout with Customize button** (`585617d` — 2026-05-25)  
  Final clean ProfileHeader with proper Customize button placement and layout stability.
- **Remove avatar badge and card banner selectors from edit sheet** (`718d2d3` — 2026-05-25)  
  Simplified the Profile Edit Sheet by stripping out avatar badge and card banner selector UI that was not yet ready for alpha.

#### Assets & Audio
- **Vasu Annan sound asset** (`b8d54fc` — 2026-05-24)  
  Added `vasu_annan.mp3` sound file and linked it to the Vasu Annan gold card.
- **Updated Rajamanikyam audio** (`fda8536` — 2026-05-24)  
  Replaced `rajamanikyam.mp3` with an updated version (170 KB → 196 KB).

#### Battle System
- **Mock CPU opponent fallback** (`6b4c7f4` — 2026-05-24)  
  When the database opponent registry is empty, the battle system now falls back to a mock CPU opponent. Also added local persistence support for CPU matches.
- **Defender-only shield protection & DEV diagnostics** (`8f5f45a` — 2026-05-25)  
  Shield protection now correctly applies only to the defender. Cleaned up environment variables and added DEV-mode diagnostic logging for battle flows.

---

### 🐛 Bug Fixes

#### Database
- **Add missing RLS insert policies** (`adfc0c5` — 2026-05-24)  
  Added Row-Level Security insert policies for `user_cards` and `battle_logs` tables, fixing permission denied errors during gameplay.

#### Profile
- **Safe date formatting** (`b9752a4` — 2026-05-25)  
  Made date formatting resilient to invalid/null inputs, preventing `ProfileHeader` rendering crashes on malformed profile data.

#### Squad
- **OVR calculation fix** (`d5efc51` — 2026-05-25)  
  Squad OVR now calculates using only owned and found cards, no longer inflated by cards the user hasn't collected.

---

### 🔧 Internal / Debug (subsequently removed)

The following debug commits were introduced and then cleaned up within the same session. They are documented for completeness but have no impact on the final release:

| Commit | Description |
|--------|-------------|
| `8d72a2f` | Added temporary profile page debug banner |
| `81b6ff0` | Printed all `UserProfile` properties in debug banner |
| `637e470` | Wrapped `ProfileHeader` body in try-catch to surface render errors |
| `598da8a` | Test render simplified `ProfileHeader` component |
| `e5138d8` | Test render semi-restored `ProfileHeader` component |

---

### 📦 Files Changed (since initial alpha commit)

```
 15 files changed, 966 insertions(+), 215 deletions(-)
```

| Area | Files |
|------|-------|
| Profile UI | `ProfileHeader.tsx`, `ProfileEditSheet.tsx` |
| Battle System | `battleService.ts`, `useBattleStore.ts` |
| Squad | `pages/squad/index.tsx` |
| Auth / Home | `pages/home/index.tsx` |
| Services | `profileService.ts`, `mockCardsData.ts` |
| Utilities | `validators.ts` (new) |
| Database | `setup_database.sql` (new), `cards_seed.sql` |
| Assets | `rajamanikyam.mp3`, `vasu_annan.mp3` (new) |

---

### 🏗️ Initial Alpha Baseline (`4cfdf0f`)

The initial commit established the full project foundation:

- **152 files**, **20,461 insertions**
- Complete React + Vite + TypeScript scaffolding
- Supabase database schema with 9 migrations
- Authentication system (email + password)
- Card collection system with 6 character cards
- Battle system with matchmaking and combat stats
- Squad management with OVR calculation
- Profile system with customization
- Progression system (daily rewards, missions, level-ups)
- Referral / invite system with milestone tracking
- Draw / gacha system for card acquisition
- Sound & asset management utilities
- E2E test framework with Playwright
- Vercel deployment configuration
