# UI/UX Stability Audit Report: A10 Soccer League

This audit details layout overflows, mobile rendering gaps, overlay conflicts, scroll locking bugs, invalid CSS class declarations, and accessibility issues across the A10 social soccer drafting and tactics application.

---

## 1. Fixed Header & Navigation Viewport Escape on Desktop Viewports
* **Issue Name**: Fixed Header and Bottom Navigation Viewport Escape on Desktop Layouts
* **Files Involved**:
  * [AppHeader.tsx](file:///c:/c/A10%20a1.00/A10/src/components/navigation/AppHeader.tsx) (line 40)
  * [BottomNav.tsx](file:///c:/c/A10%20a1.00/A10/src/components/navigation/BottomNav.tsx) (line 11)
  * [AppLayout.tsx](file:///c:/c/A10%20a1.00/A10/src/components/layout/AppLayout.tsx) (lines 17–24)
* **Reproduction Steps**:
  1. Load the application on a desktop browser or resize the browser window wider than `480px`.
  2. Observe the horizontal alignment of the top header (`AppHeader`) and bottom navigation bar (`BottomNav`).
  3. Because both elements use `fixed` positioning with `left-auto right-auto` and a `max-w-[480px]` constraint inside a relative layout container, they bypass the centered `MobileContainer` boundaries. This causes them to float to the top-left or misalign relative to the main application container when the browser is resized.
* **Severity**: High
* **Recommended Fix**: Change the positioning of both elements from `fixed` to `absolute` inside the relative `MobileContainer`. Alternatively, apply centering utility properties (e.g., `left-1/2 -translate-x-1/2`) to explicitly center them inside the viewport.

---

## 2. Notch Safe Area Squishing inside Fixed-Height Elements
* **Issue Name**: Safe Area Padding Squishing Header and Navigation Labels
* **Files Involved**:
  * [AppHeader.tsx](file:///c:/c/A10%20a1.00/A10/src/components/navigation/AppHeader.tsx) (line 40)
  * [BottomNav.tsx](file:///c:/c/A10%20a1.00/A10/src/components/navigation/BottomNav.tsx) (line 11)
* **Reproduction Steps**:
  1. Load the app on a mobile device or simulator with a notch or bottom safe area (e.g., iPhone 15/16).
  2. Notice that the top `AppHeader` has a fixed height of `h-14` (56px) and applies `pb-[env(safe-area-inset-top)]`.
  3. Notice that the bottom `BottomNav` has a fixed height of `h-[72px]` and applies `pb-[env(safe-area-inset-bottom)]`.
  4. The safe area paddings (~47px on top notches and ~34px on bottom home indicators) compress the remaining vertical heights of these components. This squishes the text, badges, and icons into a compressed 9px–38px area, causing severe text clipping, overlaps, and small tap targets.
* **Severity**: High
* **Recommended Fix**: Remove the static heights (`h-14` and `h-[72px]`) and calculate dynamic heights that incorporate safe area values:
  * Header: Use `h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] pb-0`
  * BottomNav: Use `h-[calc(4.5rem+env(safe-area-inset-bottom))] pb-[env(safe-area-inset-bottom)]`

---

## 3. Scroll-Lock Conflict and Permanent Page Lock-Out
* **Issue Name**: Sibling Overlays Conflict and Prevent Scroll Restoration
* **Files Involved**:
  * [LevelUpOverlay.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/LevelUpOverlay.tsx) (lines 23–39)
  * [DrawRevealOverlay.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/DrawRevealOverlay.tsx) (lines 38–56)
  * [BallDetailModal.tsx](file:///c:/c/A10%20a1.00/A10/src/components/ball/BallDetailModal.tsx) (lines 38–56)
* **Reproduction Steps**:
  1. Open a card detail modal or trigger a draw reveal overlay (this locks background scrolling by setting `scrollContainer.style.overflow = 'hidden'`).
  2. While the first overlay is open, trigger another modal (such as the Level Up overlay via progression rewards).
  3. Sibling overlays read the current overflow on mount (`'hidden'`) and capture it as the target value to restore upon closure.
  4. Closing the secondary overlay restores the style to `'hidden'`, leaving the scroll container permanently locked even after all overlays are closed.
* **Severity**: High
* **Recommended Fix**: Manage scroll locks globally using a body class (e.g., `.scroll-locked`) and track active overlay counts in a global UI store (`useUiStore`), rather than relying on inline style reading on mount.

---

## 4. Inaccessible Pitch Interactive Slots (A11y Gaps)
* **Issue Name**: Non-Semantic Pitch Slots Bypassed by Screen Readers and Keyboards
* **Files Involved**:
  * [index.tsx (Squad Page)](file:///c:/c/A10%20a1.00/A10/src/pages/squad/index.tsx) (line 721)
* **Reproduction Steps**:
  1. Navigate to the Squad Builder page.
  2. Attempt to navigate through the interactive slot circles using the `Tab` key on a keyboard.
  3. The circles are bypassed because they are styled `div` elements rather than native `<button>` elements or focusable interactive tags.
  4. There are no `role="button"`, `aria-label`, or keydown handlers to let assistive devices interact with squad configurations.
* **Severity**: High
* **Recommended Fix**: Change the container tag from a `div` to a `<button>` (or add `role="button"` and `tabIndex={0}`) and map an `onKeyDown` listener that triggers `handleSlotClick` on spacebar or enter key input.

---

## 5. Tyranny of Typo / Invalid Tailwind Classes (Contrast & Unreadable Text)
* **Issue Name**: Invalid Color and Spacing Class Typo Fallbacks
* **Files Involved**:
  * [BallFrame.tsx](file:///c:/c/A10%20a1.00/A10/src/components/ball/BallFrame.tsx) (uses `border-slate-750` and `to-amber-955/20`)
  * [InviteProgressPanel.tsx](file:///c:/c/A10%20a1.00/A10/src/components/profile/InviteProgressPanel.tsx) (uses `border-slate-850`, `text-emerald-450`, `text-slate-550`, `text-slate-350`)
  * [index.tsx (Squad Page)](file:///c:/c/A10%20a1.00/A10/src/pages/squad/index.tsx) (uses `text-emerald-455`, `bg-yellow-955/25`, `bg-amber-955/20`, `bg-rose-955`, `bg-rose-95-5/10`, `text-slate-550`, `placeholder-slate-650`)
  * [BallDetailModal.tsx](file:///c:/c/A10%20a1.00/A10/src/components/ball/BallDetailModal.tsx) (uses `text-emerald-405`, `text-slate-350`, `text-slate-250`)
  * [StarterMissionsPanel.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/StarterMissionsPanel.tsx) (uses `text-emerald-450`, `text-slate-450`, `text-slate-650`)
* **Reproduction Steps**:
  1. Inspect the card frames for `black` or `bronze` rarity balls, or open the squad selector drawer.
  2. Notice that border borders or text labels fall back to browser default black/transparent values instead of theme-adapted colors.
  3. Typos like `slate-750`, `slate-850`, `slate-250`, `slate-550`, `slate-650`, `emerald-450`, `emerald-455`, `emerald-405`, `amber-955`, `yellow-955`, `rose-955`, and `rose-95-5` are missing from the Tailwind config and CSS stylesheets.
* **Severity**: Medium
* **Recommended Fix**: Audit and replace all invalid class names with standard Tailwind values (e.g., replace `slate-750` with `slate-700`, `slate-250` with `slate-200`, `emerald-450` with `emerald-400`, `rose-95-5` with `rose-950`).

---

## 6. Sibling Overlays Stacking / Concurrent Rendering
* **Issue Name**: Co-occurring Modals Block Progression Flow
* **Files Involved**:
  * [AppLayout.tsx](file:///c:/c/A10%20a1.00/A10/src/components/layout/AppLayout.tsx)
  * [LevelUpOverlay.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/LevelUpOverlay.tsx)
  * [DrawRevealOverlay.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/DrawRevealOverlay.tsx)
* **Reproduction Steps**:
  1. Trigger a recruitment draw that awards XP.
  2. If the XP reward triggers a level up, both `DrawRevealOverlay` and `LevelUpOverlay` are mounted simultaneously as sibling nodes.
  3. Because both have `z-50` and fullscreen backdrops, they visually clash, overlap, and block the screen. The user cannot see the level-up celebration because it's obscured by the card reveal.
* **Severity**: Medium
* **Recommended Fix**: Defer the presentation of the level-up overlay if a card draw animation/reveal is in progress. Alternatively, implement a sequential UI popup queue.

---

## 7. Sibling Modal Viewport Expansion on Desktop Views
* **Issue Name**: Modals Expand Beyond the 480px Mobile App Container Constraints
* **Files Involved**:
  * [BallDetailModal.tsx](file:///c:/c/A10%20a1.00/A10/src/components/ball/BallDetailModal.tsx) (line 70)
  * [ProfileEditSheet.tsx](file:///c:/c/A10%20a1.00/A10/src/components/profile/ProfileEditSheet.tsx) (line 84)
  * [DailyRewardPanel.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/DailyRewardPanel.tsx) (line 171)
* **Reproduction Steps**:
  1. Open the card vault on a desktop screen and click a card.
  2. Observe that the modal backdrop (`fixed inset-0`) spans the entire monitor width rather than clipping to the centered `MobileContainer` (480px).
  3. This breaks the mobile-only container boundary (unlike `LevelUpOverlay` which uses `absolute inset-0`).
* **Severity**: Low
* **Recommended Fix**: Change `fixed inset-0` to `absolute inset-0` on these sheets and overlays to keep them enclosed within the relative `MobileContainer`.

---

## 8. Missing Scroll Locking on Selection Drawers and Panels
* **Issue Name**: Background Content Scrolls Behind Sheets and Drawers
* **Files Involved**:
  * [index.tsx (Squad Page)](file:///c:/c/A10%20a1.00/A10/src/pages/squad/index.tsx) (lines 796–809)
  * [ProfileEditSheet.tsx](file:///c:/c/A10%20a1.00/A10/src/components/profile/ProfileEditSheet.tsx)
  * [index.tsx (Home Page Matchmaking)](file:///c:/c/A10%20a1.00/A10/src/pages/home/index.tsx) (line 222)
  * [DailyRewardPanel.tsx](file:///c:/c/A10%20a1.00/A10/src/components/progression/DailyRewardPanel.tsx) (line 171)
* **Reproduction Steps**:
  1. Tap an empty slot on the tactical pitch to open the squad selector drawer.
  2. Touch and scroll the viewport outside (or inside) the sheet. Notice that the page content underneath scrolls.
  3. The same issue occurs during matchmaking simulations on the home page and profile editing sheets.
* **Severity**: Medium
* **Recommended Fix**: Bind a scroll lock class trigger to these modal sheets when their active states are enabled.

---

## 9. Positional Clash Animation State Snapping
* **Issue Name**: Card Clash Animations Snap Jarringly on State Transitions
* **Files Involved**:
  * [index.tsx (Home Page)](file:///c:/c/A10%20a1.00/A10/src/pages/home/index.tsx) (lines 421–427, 538–558)
  * [index.css](file:///c:/c/A10%20a1.00/A10/src/styles/index.css) (lines 232–293)
* **Reproduction Steps**:
  1. Run a Simulation Match from the Home dashboard.
  2. Watch the card battle duel sequence.
  3. When transitioning between clash phases (e.g., from `'resolved'` to `'transition'`), the elements instantly snap back to their default layouts without a smooth animation.
  4. This is because animation classes (like `card-winner-glow` and `card-loser-dim`) are removed as the state changes. Because the transition rules are defined inside these classes rather than on the base element, removing the class instantly removes the transition capability.
* **Severity**: Medium
* **Recommended Fix**: Move transition declarations (e.g., `transition: all 0.35s ease-out`) from state-specific utility classes to the base card wrapper element in `BallCard`.
