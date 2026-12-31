# Feature Upgrade Instruction: PlayQuest Explorer (v2 — Growth Velocity, $0 Live Pipeline, Deep Game Behavior & Ecosystem Discovery)

## 0. Context & Preservation Rules
First, inspect the existing codebase and `CLAUDE.md`. The core PlayQuest Explorer (Data Adapter in `/lib/playStoreService.ts`, multi-filter sidebar with AND/OR logic, URL state sync, Grid & Table views, bookmarks, tooltips, and basic detail drawer) is already built.

**Do NOT rebuild from scratch or break existing features.** Extend the existing architecture, TypeScript interfaces, seed data, and UI components cleanly with the upgrades below. Maintain zero TypeScript errors, full mobile responsiveness, WCAG AA contrast in Light/Dark modes, and keyboard accessibility (`ESC` closes drawers).

---

## 1. Extend Data Models & Seed Dataset (`/data` & `/lib/playStoreService.ts`)
Upgrade the existing `Game` TypeScript interface and enrich every game in the existing local seed dataset (60–100 games) with realistic, varied values so **100% of new filters, charts, and behavior tabs work immediately in Mock/Seed Mode**:

1. **Growth & Velocity Fields (Add to `Game`):**
   * `realInstalls`: Exact unrounded cumulative install number (e.g., `1428500`).
   * `growthWindowDays`: Number of days spanned by the growth comparison (0 on Day 1, up to 7).
   * `installsGained7d`: Net new downloads in the past 7 days (or 7-day projected pace if tracked for 1–6 days).
   * `installsPerDayAvg`: Average daily downloads over the tracked window.
   * `growthRate7d`: Percentage install growth over 7 days (e.g., `+68.4%`).
   * `ratingsGained7d`: Net new ratings gained over the past 7 days.
   * `rankChange7d`: Chart rank movement over 7 days (positive = climbed up the chart).
   * `daysSinceRelease`: Integer count of days since release date.
   * `launchVelocity`: Exact installs divided by `Math.max(daysSinceRelease, 1)` (catches viral new releases on Day 1 without needing snapshot history).
   * `isBreakout`: Boolean flag true when (`growthRate7d >= 25%` AND `installsGained7d >= 25,000`) OR (`daysSinceRelease <= 30` AND `launchVelocity >= 5,000`).
   * `installHistory`: Array of 7–30 daily snapshot points containing date, exact installs, total ratings, star rating, and chart rank.
2. **Ecosystem & Behavior Metadata (Add to `Game` & Deep Inspector Type):**
   * `monetizationTier`: One of `Completely Free`, `Premium One-Time`, `Ad-Supported Free`, `Free with Light IAP`, `Hybrid (Ads + IAP)`, or `Heavy Live-Ops / High IAP Ceiling` (derived from price, ad status, and highest IAP dollar ceiling).
   * `gameplayDNA`: Array of extracted core mechanics/sub-genre tags (e.g., *Roguelike*, *Turn-Based*, *Idle*, *Open World*, *Deckbuilder*, *Co-op*, *PvP*, *Offline Campaign*).
   * `deepBehavior` (returned by the on-demand inspector service, with rich mock fallbacks in Seed Mode):
     * **Review Sentiment Analysis:** `sampleSize` (up to 60 newest reviews), `recentAverageScore`, `scoreDrift` (`recentAverageScore - lifetimeScore`), `developerReplyRatePct`, and `behaviorFlags` (% of recent reviews mentioning *Forced Ads*, *Pay-to-Win / Paywall*, *Crashes / Lag*, *Battery Drain / Overheating*, *F2P Friendly*, and *Offline Friendly*).
     * **Privacy & Device Footprint:** Data Safety breakdown (`dataShared`, `dataCollected`, `securityPractices`, `privacyPolicyUrl`) and grouped Android permissions list with plain-English explanations.
     * **Ecosystem Matches:** `sameGameplay` (similarity graph matches) and `sameDeveloper` (other games by the same studio).

---

## 2. Zero-Cost ($0/Month) Automated Pipeline & On-Demand Inspector
Extend the Data Adapter Pattern in `/lib/playStoreService.ts` so the app runs completely free at **$0/month** with no paid APIs or paid databases:

1. **Automated Daily Catalog Scraper (`/scripts/update-catalog.mjs`):**
   * Use open-source `google-play-scraper` with polite concurrency (3 workers), request throttling/delays, and exponential retry backoff to avoid rate limits.
   * Discover 1,000–1,500 high-signal games across all 17 Google Play `GAME_*` categories (`TOP_FREE`, `TOP_PAID`, `GROSSING`) plus custom package IDs from a user-editable `/data/watchlist.json`.
   * Record daily snapshots into a rolling 30-day `/data/snapshots.json` file, automatically pruning entries older than 30 days.
   * Compute all growth velocity fields (`installsGained7d`, `installsPerDayAvg`, `growthRate7d`, `ratingsGained7d`, `rankChange7d`, `launchVelocity`, `isBreakout`) and write a clean frontend-ready `/public/data/games.json` containing a `lastUpdatedAt` timestamp, country code, and game list.
2. **Free Daily Automation (`/.github/workflows/daily-scrape.yml`):**
   * Schedule a daily GitHub Actions cron job (plus manual `workflow_dispatch` trigger) that runs the scraper and commits updated `/data/snapshots.json` and `/public/data/games.json` back to the repository.
   * Make the target country configurable via environment variable (e.g., `us`, `in`).
3. **Free On-Demand Deep Inspector Endpoint (`/api/game/[appId]`):**
   * Do NOT scrape reviews, data safety, permissions, or similar games during the daily batch script.
   * Instead, create a lightweight serverless route invoked only when a user opens a game's detail view. It fetches live app details, latest 60 reviews (running keyword-based behavior signal & score-drift analysis), data safety, permissions, similar games, and same-developer games in parallel, and sets a 24-hour CDN cache header (`s-maxage=86400`).
4. **Seamless Data Adapter Integration (`/lib/playStoreService.ts`):**
   * Support switching cleanly between Seed/Mock Mode and Live Mode via `.env` (and fall back gracefully to the local seed dataset if `/public/data/games.json` or live API responses are unavailable).
   * Add a **Data Freshness Badge** in the top navigation bar (e.g., *"Updated 4 hours ago • Tracking 1,420 games"* or *"Demo Seed Mode • 85 games"*) with a tooltip explaining the automated daily snapshot system.

---

## 3. Upgrade Multi-Filter Engine, Sorting & Presets (`/components/filters`)
Integrate these new filters into the existing sidebar/mobile drawer, AND/OR filter engine, Active Filter Chips bar, and URL query parameter sync:

1. **New Filter Section — Growth & Breakout Velocity:**
   * **7-Day Downloads Gained:** Any, `10K+ / wk`, `50K+ / wk`, `100K+ / wk`, `500K+ / wk`, `1M+ / wk`.
   * **7-Day Growth Surge (%):** Any, `+10%`, `+25%`, `+50%`, `+100% (2x Breakout)`.
   * **Viral New Releases Toggle:** Released within the last 30 days AND `launchVelocity >= 5,000` downloads/day.
2. **Extend Pricing & Monetization Filter Section:**
   * Add a multi-select **Monetization Tier** filter (`Completely Free`, `Premium One-Time`, `Ad-Supported Free`, `Free with Light IAP`, `Hybrid`, `Heavy Live-Ops / High IAP Ceiling`).
3. **New Sort Options (Add to existing Sort Dropdown):**
   * `Fastest Growing (7-Day Downloads)`
   * `Highest Growth %`
   * `Viral New Releases`
   * `Biggest Chart Climbers`
4. **New Quick Preset Pill (Add beside existing 4 presets):**
   * *"🚀 Breakout Hits"* (Filters to `isBreakout = true` and sorts by 7-day downloads gained).

---

## 4. Upgrade Explorer Cards & Table View (`/components/game-grid`)
Keep cards clean and uncluttered while surfacing velocity at a glance:
* **Velocity Trend Pill on Game Cards:** When a game has strong 7-day growth or breakout status, display a compact green trend badge (e.g., `▲ +84K / wk` or `🔥 12K/day`).
* **Compact Table View Upgrade:** Add sortable columns for **7-Day Growth** (showing weekly downloads + `%` badge) and **Monetization Tier**.

---

## 5. Upgrade Detail Drawer into a 4-Tab "Complete Game Behavior Inspector" (`/components/game-detail`)
Upgrade the existing slide-over detail sheet/modal while keeping scroll preservation, `/game/[appId]` URL sync, and `ESC` dismissal:

### Sticky Header & Navigation Upgrades
* Add a **"← Back to [Previous Game]"** breadcrumb button whenever the user navigates between games from the Similar / Ecosystem strip (maintain a navigation stack inside the inspector).
* Add **Automated Quick Verdict Badges** below the title summarizing real behavior at a glance (e.g., *Viral Breakout*, *Active Live-Ops*, *Recent Rating Drop*, *Heavy IAP Economy*, *No Ads*, *Low Privacy Footprint*).
* Show clean skeleton loaders inside the behavior tabs while the on-demand inspector data loads.

### Reorganize Inspector Content Into 4 Behavior Tabs
1. **Tab 1 — Overview & Gameplay DNA:**
   * Keep the existing screenshot gallery (with lightbox), trailer preview, expandable description, and specs strip.
   * Add **Exact Tracked Installs** alongside the Play Store install tier and display extracted **Gameplay DNA Tags** (core mechanics, offline/online, multiplayer, controller support).
2. **Tab 2 — Monetization & Player Reality Check:**
   * **Lifetime vs. Recent Score Drift Card:** Compare the store's all-time star rating side-by-side against the average rating of the latest 60 user reviews, showing a red/green delta badge to expose recent bad updates or paywalls.
   * Keep the existing **5-Star Rating Distribution Bar Chart**.
   * **Automated Behavior Signal Meters:** Clean visual progress bars showing the percentage of recent reviews mentioning: *Forced / Excessive Ads*, *Pay-to-Win / Paywall*, *Crashes / Freezes / Lag*, *Battery Drain / Overheating*, *F2P Friendly Praise*, and *Offline Play Praise*.
   * **Monetization Teardown:** Display the classified Monetization Tier, Ad-supported status, and IAP price ceiling explanation.
   * **Upgraded Reviews List:** Keep star-rating filters and add behavior-topic filter pills (`Ads`, `Paywall`, `Bugs`, `Offline`). Show studio/developer replies nested directly beneath reviews when present.
3. **Tab 3 — Growth Trajectory & Maintenance Health:**
   * **Interactive 7-Day / 30-Day Growth Chart:** Clean responsive line/area chart plotting daily install gains and rating trends from `installHistory`, with toggle between 7D and 30D views and KPI summary cards (7-Day Downloads, Growth %, Daily Avg, Launch Velocity, Chart Rank Change).
   * **Live-Ops & Maintenance Health Card:** Release date, days since last update, current version, latest changelog notes, and **Developer Reply Rate %** (% of recent reviews answered by the studio).
4. **Tab 4 — Privacy & Device Footprint:**
   * **Data Safety Matrix:** Clean grouped breakdown of *Data Shared with 3rd Parties*, *Data Collected*, and *Security Practices* (encryption in transit, data deletion support, privacy policy link).
   * **Android Permissions Accordion:** Group permissions by plain-English category (Network, Storage, Location, Camera/Mic, Background/Device) explaining what each category allows.

---

## 6. Upgrade Similar Games into a 3-Tab "Same Gameplay & Same Ecosystem" Strip
Replace the existing basic 4–6 similar games strip at the bottom of the inspector with a **3-Tab Discovery Section**:

1. **Tab A — Same Gameplay:** Combines Google Play's similarity graph (`sameGameplay`) with local catalog games sharing the highest overlap in genre and `gameplayDNA` mechanics tags.
2. **Tab B — Same Ecosystem & Fairer Alternatives:** Dynamically matches games from the catalog that share the same **Genre + Ecosystem Model** (same offline/multiplayer mode, monetization tier, or Play Pass inclusion). Include a one-click **"Show Fairer Alternatives"** toggle that filters to same-genre games with a higher star rating and no ads or a lower IAP ceiling.
3. **Tab C — Same Studio / Publisher:** Lists all other games by the same developer, displaying a compact studio summary bar (total studio games found, average rating, combined installs).

* **Relative Comparison Pills:** On every recommended game card across all three tabs, display up to 2–3 concise comparison badges relative to the currently open game (e.g., `★ +0.3 Higher`, `No Ads`, `Smaller Size`, `Faster Growing`). Clicking any card transitions the inspector smoothly and pushes the previous game onto the breadcrumb stack.

---

## 7. Mandatory Tooltips (`ⓘ`) & Documentation Updates
Add accessible hover/tap tooltips (using the existing tooltip component in `/components/ui`) with clear, jargon-free explanations for every new filter and metric:
* **Exact Installs vs. Download Tier:** Explain that Google Play shows rounded buckets (like 1M+) publicly, while PlayQuest tracks the exact cumulative counter daily to measure real speed.
* **7-Day Downloads vs. Growth %:** Explain that weekly downloads show raw player volume, while Growth % highlights smaller indie games expanding rapidly relative to their size.
* **Launch Velocity:** Explain that it divides total installs by days since launch so viral brand-new games stand out on Day 1.
* **Recent Score Drift:** Explain that comparing the last 60 reviews against the all-time rating exposes games recently hurt by broken updates or aggressive paywalls.
* **Behavior Signal Meters:** Explain that these bars summarize how often recent players mention ads, paywalls, crashes, or offline play so users don't have to read dozens of reviews.
* **Developer Reply Rate:** Explain that frequent responses to user reviews signal an active, attentive studio.
* **IAP Ceiling / Monetization Tier:** Explain that low max IAPs (under $5) usually mean simple ad-removal unlocks, whereas high ceilings ($50–$100+) typically indicate recurring gem packs or gacha systems.
* **Same Gameplay vs. Same Ecosystem:** Explain that *Same Gameplay* matches core mechanics and player overlap, while *Same Ecosystem* matches how a game is monetized, played (offline/multiplayer), and maintained.

Finally, update `README.md`, `.env.example`, and `CLAUDE.md` to document the new $0 GitHub Actions daily scraper workflow, how to edit `data/watchlist.json`, how to enable GitHub write permissions, and how to switch between Seed Mode and Live Mode.

---

## 8. Implementation Order
Execute in this sequence and verify TypeScript compilation after each phase:
1. Update TypeScript types, enrich the seed dataset with growth/behavior/privacy/ecosystem fields, and extend `/lib/playStoreService.ts`.
2. Add the new Growth & Monetization Tier filters, sorts, Breakout preset, URL state sync, and Card/Table velocity badges.
3. Upgrade `/components/game-detail` with the 4-Tab Behavior Inspector, breadcrumb navigation, growth chart, and 3-Tab Same Gameplay / Same Ecosystem comparison strip with tooltips.
4. Add `/scripts/update-catalog.mjs`, `/data/watchlist.json`, `/.github/workflows/daily-scrape.yml`, the cached `/api/game/[appId]` endpoint, and update `README.md` and `CLAUDE.md`.
