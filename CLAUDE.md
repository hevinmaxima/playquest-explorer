# Project: Custom Google Play Store Game Explorer

## 1. Role & Objective
Act as a Senior Full-Stack Engineer and Product Designer. Build a responsive, high-performance web application called **PlayQuest Explorer**—a custom Google Play Store Game Explorer that lets users discover Android games using advanced multi-criteria filtering, inspect deep app analytics, and understand every metric through clear UI labels and contextual tooltips.

## 2. Tech Stack & Data Architecture
* **Frontend:** React (Next.js App Router or Vite + React), TypeScript, Tailwind CSS, Lucide React icons, and Radix UI / shadcn/ui (for accessible tooltips, sliders, drawers, and multi-selects).
* **Data Layer Strategy (Important):** Because Google Play does not offer a free official public catalog API, implement a clean **Data Adapter Pattern**:
  1. **Default Mode (Mock/Seed Database):** Bundle a realistic, richly populated local JSON dataset of at least 60–100 diverse Play Store games spanning all major genres, install tiers (from 10K+ indie gems to 1B+ hits), pricing models, and metadata fields so every filter works instantly out of the box.
  2. **Live Data Ready:** Structure the data-fetching service (`/lib/playStoreService.ts`) with clean TypeScript interfaces so it can be seamlessly swapped to a Node.js backend using `google-play-scraper` or a third-party API (e.g., SerpApi) without rewriting any frontend components. Include a clear `.env.example` and a `README.md` explaining how to switch from Mock Mode to Live Scraper Mode.
* **URL State Sync:** Sync all active filters, search queries, and sorting preferences to URL query parameters so users can bookmark or share filtered views and refresh without losing state.

## 3. Multi-Filter Engine & Filtering Logic
Implement a **persistent, collapsible left sidebar** (desktop) / **slide-over filter drawer** (mobile) supporting simultaneous multi-filtering.

### Filtering Rules
* **Between different filter types:** Use **AND** logic (e.g., `Category = RPG` AND `Rating >= 4.5` AND `Offline = Yes`).
* **Within multi-select filters (like Categories or Content Rating):** Use **OR** logic (e.g., `Category = RPG OR Strategy`).
* **Live Result Count:** Display the exact number of matching games dynamically as filters change.

### Required Filters (Every filter must include a clear label and info tooltip)
1. **Search Query:** Debounced (300ms) search matching Game Title, Developer Name, and Tags/Keywords.
2. **Genre / Category (Multi-select checkboxes with search):** Action, Adventure, Arcade, Board, Card, Casino, Casual, Educational, Music, Puzzle, Racing, Role Playing (RPG), Simulation, Sports, Strategy, Trivia, Word.
3. **Star Rating (Dual-handle range slider):** `1.0` to `5.0` stars (step `0.1`). Include quick pills: `4.5+`, `4.0+`, `3.5+`.
4. **Total Rating Count (Min/Max range or selectable tiers):** `< 1K`, `1K–10K`, `10K–100K`, `100K–1M`, `1M+`. *(Crucial for finding underrated games vs. mainstream hits).*
5. **Install / Download Count (Multi-select or minimum threshold slider):** `10K+`, `100K+`, `500K+`, `1M+`, `10M+`, `50M+`, `100M+`, `500M+`, `1B+`.
6. **Pricing & Monetization:**
   * Price Type: `All`, `Free`, `Paid`, `Currently On Sale`.
   * Max Price Slider (visible when `Paid` is selected, e.g., `$0.99` – `$20+`).
   * Toggles: `No Ads`, `No In-App Purchases (IAP)`, `Google Play Pass Included`.
7. **Playability & Features (Toggles/Checkboxes):**
   * `Offline Playable`
   * `Multiplayer / Co-op`
   * `Controller Support`
   * `Editor's Choice`
8. **Freshness & Maintenance:**
   * **Release Date:** Any time, Last 30 days, Last 6 months, Last 1 year, Classic (3+ years).
   * **Last Updated:** Within 30 days, Within 6 months, Within 1 year (helps filter out abandoned games).
9. **Technical Specs:**
   * **Download Size:** `< 100 MB (Lightweight)`, `100 MB – 500 MB`, `500 MB – 1 GB`, `1 GB+`.
   * **Content Rating:** Everyone, Everyone 10+, Teen, Mature 17+.

### Sorting & Discovery Presets
* **Sort Dropdown:** Relevance, Highest Rated, Most Downloads, Most Ratings, Hidden Gems (custom formula: high rating `>= 4.3` with moderate/low installs), Newest Releases, Recently Updated, Lowest Price.
* **Quick Filter Presets (One-click pills above the game grid):**
  * *"Hidden Gems"* (Rating >= 4.4, Installs <= 1M, Updated within 1 year)
  * *"Pure Experience"* (No Ads + Offline Playable)
  * *"Lightweight Picks"* (Size < 150MB, Rating >= 4.2)
  * *"Fresh Releases"* (Released in last 90 days)

## 4. Game Explorer Grid & Active Filter UX
* **Active Filter Bar:** Render dismissible filter chips (`×`) at the top of the results area showing every currently applied filter, plus a single **"Reset All Filters"** button.
* **View Switcher:** Allow switching between **Card Grid View** (visual browsing) and **Compact Table/List View** (for comparing ratings, installs, size, and monetization side-by-side).
* **Game Card Design:** Display App Icon, Title, Developer, Category Badge, Star Rating + Rating Count (e.g., `4.6 ★ (42K)`), Install Bucket (`500K+`), Price/Monetization icons (small, clear icons for Ads / IAP / Offline), and a quick "Save/Bookmark" button (persisted in `localStorage`).

## 5. Detailed App View (Inspector Drawer / Modal)
Clicking any game card opens a spacious **Slide-Over Detail Sheet or Modal** (preserving the user's exact scroll position and filters underneath, with a shareable URL route like `/game/[appId]`). Include:
1. **Header Block:** High-res icon, Title, Developer name (clicking it filters the explorer by that developer), Category, Content Rating badge, Price/Install button, and a direct external link button: **"Open on Google Play Store ↗"**.
2. **At-a-Glance Metrics Strip:** Star Rating, Total Ratings, Download Tier, App Size, Monetization Summary (e.g., "Free • Contains Ads • IAP $0.99–$49.99"), and Offline/Controller badges.
3. **Media Gallery:** Horizontal scrollable screenshot carousel with click-to-zoom lightbox, plus optional YouTube trailer preview if available.
4. **Rating Breakdown Visualizer:** Horizontal 5-star to 1-star bar chart showing exact rating distribution percentages.
5. **About & Changelog Tabs:**
   * *Description:* Full game description with expand/collapse and genre tags.
   * *What's New:* Latest version number, release date, last updated date, minimum Android version, and changelog notes.
   * *Data & Monetization Breakdown:* Clear breakdown of Ads, In-App Purchase price range, and Data Safety highlights.
6. **Sample User Reviews:** Filterable by star rating (`All`, `5★`, `4★`, `1-2★`) showing reviewer name, date, helpful count, and review text.
7. **Similar Games Strip:** 4–6 related games from the same genre/mechanics; clicking one smoothly transitions the detail view to that game.

## 6. UI/UX Clarity, Labels & Tooltips (Mandatory)
Every metric, badge, and technical filter must be self-explanatory for non-technical users:
* **Info Tooltips (`ⓘ` icon):** Place an accessible hover/tap tooltip next to every filter section and metric card. Examples of clear, concise tooltip copy to include:
  * *Download Count:* "Google Play groups downloads into milestone tiers (e.g., 1M+ means between 1 million and 5 million installs), not exact daily counts."
  * *Rating Count:* "Total number of users who left a star rating. High ratings with lower rating counts often indicate underrated indie games."
  * *Hidden Gems Sort:* "Prioritizes games with a 4.3+ star rating that haven't yet reached mainstream download tiers (under 1M installs)."
  * *Last Updated:* "Shows how actively the developer maintains the game. Games un-updated for over 2 years may have compatibility issues on newer Android versions."
  * *IAP (In-App Purchases):* "Indicates the game offers optional paid items, upgrades, or subscriptions inside the app."
* **Visual Hierarchy:** Use a clean, modern dark/light mode toggle (defaulting to a crisp light theme or sleek slate dark theme with high contrast WCAG AA readability). Avoid cluttered cards—show essential data on cards and deep analytics in the detail inspector.
* **Empty & Loading States:**
  * Show skeleton loaders while fetching/filtering.
  * When zero games match strict filters, display a friendly empty state identifying which filters are active and offering one-click suggestions to relax them (e.g., *"Try lowering minimum rating or clearing 'No Ads'"*).

## 7. Deliverables & Code Quality
* Organize code cleanly into modular components (`/components/filters`, `/components/game-grid`, `/components/game-detail`, `/components/ui`, `/data`, `/lib`).
* Ensure zero TypeScript errors, full mobile responsiveness, keyboard navigation support (ESC closes detail view), and smooth micro-interactions.
* Start by outlining the folder structure and TypeScript data schema (`Game` interface), then implement the complete working application.

## 8. Version 2: Growth, Behavior & Daily Tracking (built, see `README.md` for setup)
* **Data modes (`DATA_MODE`):** `mock` = Seed Mode (local SQLite library, bundled games), `live` = `public/data/games.json` from the daily job with the bundled games as fallback, `charts` = top charts in memory. Adapters live in `lib/adapters/`; components only use `lib/playStoreService.ts`.
* **Growth is never passed off as real when it is not.** `growthSource` is `tracked`, `demo` or `none`, and `demoInstalls` marks a simulated counter. Anything that shows these numbers must show the "demo" mark. Never make up reviews, studio replies or privacy facts.
* **Growth math** is in `lib/growth.ts`, the simulation in `lib/demo.ts`. A viral release is judged by its release date, not by the stored `daysSinceRelease`, which grows stale.
* **Filter rules exist twice** (`lib/filters.ts` and `lib/library/where.ts`). Change both; `tests/library.test.ts` compares them. New columns need a migration in `lib/library/library.ts` that only adds.
* **Daily job:** `scripts/update-catalog.mjs` (logic in `lib/catalog-job.ts`), scheduled by `.github/workflows/daily-scrape.yml`. It reads charts, app pages and, for a seventh of the games each day, the newest 150 reviews. It needs **Settings → Actions → General → Read and write permissions**. Users add games in `data/watchlist.json`.
* **On-demand inspector:** `/api/game/[appId]` (logic in `lib/adapters/inspect.ts`) reads reviews, permissions, similar games and the studio's games only when a game is opened. Complete answers get `s-maxage=86400`; demo or partial ones get `no-store`.
* **`google-play-scraper`'s `similar()` returns "More by this developer".** Use `parseSimilar` in `lib/normalize.ts`.
* **Fresh Radar (`/radar`):** new games by downloads a day (`lib/radar.ts`, in SQL in `Library.radar`; a test compares them). Growth in the library comes from the `readings` table and needs two readings 3 to 14 days apart, otherwise it is "Not known yet", never 0.
* **Finding new apps:** `lib/library/list-pass.ts` compares Google's list with the ids seen before (`seen`). `lib/library/watch.ts` decides when a new game is read again. Everything the collector downloads counts towards the daily limit (`lib/library/budget.ts`, `lib/traffic.ts`).
* **Judging games:** rules and limits are in `lib/insights.ts`, the same rules in SQL in `lib/library/where.ts`. They only use growth measured in the past 7 days, never demo growth, and always give their reasons. The Market page is `lib/market.ts`.
* **Reviews:** `lib/voice.ts` turns review texts into counts per topic. Only counts and averages may be saved, never a text or a name. Topics are shown for genres and styles; one game has too few reviews for percentages.
* **The app runs from this folder.** While PlayQuest is open, build and test in a separate worktree, or a restarted collector picks up unfinished code.
* **History:** `data/history/YYYY-MM.json`, 12 months, written by the daily job. The library takes it over in `Library.mergeDaily`.
* **Roadmap:** `docs/superpowers/specs/2026-12-31-market-insight-design.md`. All three stages are built.
* **Checks:** `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
