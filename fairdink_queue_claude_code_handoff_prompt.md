# Claude Code Handoff: FairDink Queue (Pickleball Open-Play Queue & Rotation App)

Continue developing **FairDink Queue** in this repository using **React + TypeScript + Vite + Tailwind CSS + Zustand + Vitest** (adapting cleanly if starting fresh or migrating from the prototype `App.jsx`). Preserve all features, rules, and edge-case behaviors listed below.

---

## 1. Core Purpose & Anti-Stall Fairness Guarantee
Build a court-side open-play queue and rotation manager for pickleball hosts that prevents players from waiting 2–3+ games when manual swaps, bench overrides, or court changes happen.

- **Never use naive FIFO queue re-ordering on manual swaps.**
- **Zero-Stall Manual Swap (`manualSwapBoost`)**:
  - When swapping a player out of an active court or a "Next Up" slot, give the host two clear choices:
    1. **Bump to Next Match (`#1 Priority`)**: Sets `manualSwapBoost = true`, keeps `roundsWaited >= 1`, and resets `consecutiveGames = 0`. They stay at top eligibility for the immediate next court opening.
    2. **Sit Out / Rest**: Sets `status = 'paused'`, `manualSwapBoost = false`, `consecutiveGames = 0`.
- **Priority Ordering (`comparePriorityPlayers`)**:
  - Compute `maxFairWait = Math.max(1, Math.ceil((activePlayerCount - totalCourtSlots) / 4))`.
  - Tier-0 Must-Play (`manualSwapBoost === true` or `roundsWaited >= maxFairWait`) always outranks non-Tier-0 players.
  - Otherwise rank by: lowest `gamesPlayed`, then highest `roundsWaited`, then lowest `consecutiveGames`.
- **Late Check-In Normalization**:
  - When adding a new active player (manually, bulk-pasted, or imported from Reclub), set their starting `gamesPlayed` to `min(activePlayers.gamesPlayed)` (or `0` if none) so newcomers neither stall nor jump ahead unfairly.

---

## 2. Court Management (1-Court Default)
- **Default to 1 court** on initial load, blank sessions, and resets (`courtCount: 1`), supporting up to 8 courts (`+ Add Court` / `− Remove Court` steppers in the toolbar and Settings).
- **Direct Court Actions**:
  - Inline court name editing on every court card.
  - Direct **Remove** button on every court card (disabled when only 1 court remains).
  - Removing an **empty court** removes immediately with an **Undo** banner.
  - Removing an **occupied court** opens an in-app confirmation modal and returns displaced players to the bench with `manualSwapBoost = true` (`#1 Priority`).

---

## 3. Rotation Modes & Skill Rating Balancing
- **Social Mix (Default)**:
  - Forms 4-player groups in priority order and evaluates all 3 possible 2v2 pairings (`AB vs CD`, `AC vs BD`, `AD vs BC`).
  - Penalizes repeat partners heavily (`count^2`), repeat opponents moderately (`count^2`), and—when **Skill Balancing** is enabled and `ratingMode !== 'OFF'`—team rating imbalance `|(r1 + r2) - (r3 + r4)|`.
- **King of the Court (KOTC)**:
  - Ranks courts `1..N` (`Court 1 (Crown)` down to `Court N (Challenger)`).
  - Splits previous partners on rotation and enforces `maxConsecutiveGames` (default `2`) so players rotate to the bench instead of camping indefinitely when bench players are waiting.
- **Rating Modes**:
  - `OFF`, `SCALE_1_5` (`1.0–5.0`, `0.5` step), and `DUPR` (`2.00–8.00`, `0.05` step), plus a public **Ratings Shown / Ratings Hidden** toggle.
  - **`+1` and `NR` Default Rule**: Any guest/player with `+1` / `+ 1` (without a DUPR rating) or `NR` (Not Rated) automatically defaults to **`2.0`** rating.

---

## 4. Open-Play Fee Tracking (`₱` Default & 4 Payment Methods)
- Default currency symbol: **`₱`** (editable) and default session fee: **`150`** (editable).
- **4 Payment Methods**: **`Cash`**, **`GCash`**, **`Maya`**, and **`Bank`** (also recognizing BPI, BDO, UnionBank, InstaPay, GoTyme, SeaBank in text/Reclub imports).
- One-tap **PAID / UNPAID** toggle per player, payment method selector, filter pills (`All`, `Unpaid`, `Active`, `Paused`), and a fee summary breakdown (`Collected`, `Pending (N Unpaid)`, and totals per payment method).

---

## 5. Live Standings & Final Meet Standings Report
- **Live Standings**:
  - Accessible via a **Standings** (`LIVE`) tab and a **Live Standings** card on the Courts view.
  - Tracks `W–L`, `Win %`, `GP`, `PF–PA`, `+/-` point differential, and unique partners mixed, with sorting by **Most Wins**, **Win %**, or **Point Diff (+/-)**.
- **End Meet & Final Standings**:
  - **End Meet** button (with confirmation and warning if players are still active on a court) generates the **Official Final Meet Standings** view, including top awards/highlights (**Meet Leader**, **Best Point Differential**, **Social Butterfly**), **Copy Report** to clipboard, **Export CSV**, and **Reopen Meet**.

---

## 6. Reclub.co Meet Importer & Manual Player Entry
- **Manual Player Entry**:
  - Quick-add modal accessible from the Courts view (with `+1 / NR (2.0)` quick button, `Paid` toggle, `Pin #1 Priority` option, and `+ Save & Add Another`) plus inline add and bulk line paste in the Roster tab.
- **Reclub.co Importer**:
  - Supports pasting a Reclub meet link (`https://reclub.co/m/...`), loading a sample meet (such as `XT7FDR` or `T53O1W`), or pasting copied Reclub meet details / participant lists.
  - Extracts and offers toggles to update **Club Name** (`settings.clubName`) and **Session Title** (`settings.sessionName`).
  - Parses participants, separates **Confirmed** vs **Waitlist** (ignoring declined/not-going lines), applies the **`2.0`** default for `+1` (without DUPR) and `NR`, detects `Paid` / payment methods (`Cash`, `GCash`, `Maya`, `Bank`), avoids duplicate names when appending, and supports **Add to Roster** or **Replace Roster**.

---

## 7. Light Mode & Dark Mode + Persistence
- Header toggle switching between **Light Mode** and **Dark Mode**, persisted in `localStorage` and initialized from saved preference or system preference.
- Session state persisted in `localStorage` with **Export JSON**, **Import JSON**, and **Reset Session** (`Load 1-Court Demo` or `Start Blank (1 Court)`).
- Never render raw objects/React elements inside JSX text nodes—always normalize dynamic messages/toasts to strings.

---

## 8. Suggested First Tasks in Claude Code
1. Inspect the current project structure and migrate/organize the logic cleanly into modular files (e.g., `src/engine/matchmaker.ts`, `src/engine/standings.ts`, `src/utils/reclubParser.ts`, `src/store/useSessionStore.ts`, and UI components).
2. Add Vitest unit tests covering:
   - Anti-stall `manualSwapBoost` and `maxFairWait` tier-0 priority over multi-round simulations.
   - Equal game convergence (`gamesPlayed` spread `<= 1`) in Social Mix and KOTC with `maxConsecutiveGames`.
   - `+1` and `NR` rating defaulting to `2.0`, 4 payment methods (`Cash`, `GCash`, `Maya`, `Bank`), and Reclub club name + participant parsing.
3. Run tests and production build (`npm test && npm run build`) and verify zero errors.