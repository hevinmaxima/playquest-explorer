# Fresh Radar Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Find new Google Play games soon after release, follow them, and show which ones take off, within a daily download limit.

**Architecture:** The collector on the PC remembers every id in Google's list and reads only ids that were not there before. Readings are stored per game and day in the library, and growth is worked out from them. The GitHub job keeps a year of history in one file per month, which the library takes over.

**Tech Stack:** Next.js 16, React 19, TypeScript, `node:sqlite`, vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-31-market-insight-design.md`, stage 1 only.

## Global Constraints

- The library is only added to; the upgrade is tested on a copy first. Never open the real library for writing in a test.
- Daily limit: 2, 5 (default), 10 GB, or none. Compressed bytes, everything the collector does.
- Spending order: growing games, list pass when due (7 days), new ids, random sample, backlog.
- Growth in the library compares with the reading closest to 7 days earlier, between 3 and 14 days; otherwise "not known yet", never 0.
- Estimates need 15 sampled games and show a range. Demo numbers say "demo".
- Files run directly by Node (`scripts/`, and `lib/` they import) use relative imports ending in `.ts`.
- Work on branch `market-insight`. No commits until the owner asks.

## Measured while planning

- `diagnostics_channel` `net.client.socket` plus `socket.bytesRead` counts real bytes for both the scraper and `fetch`: 219 KB a page, 210 KB a list file.
- An edition of the list stays available for over 25 hours; how much longer is unknown. A pass must survive an edition that disappears.
- The present sample (60 files, 379 games) has 41 games up to 30 days old. Per-genre estimates need about 260 files.

## Review Focus

1. The limit is reached in the middle of a list pass: the pass continues the next day at the same file. (Task 5)
2. Google replaces the list during a pass: it restarts, keeps known ids, and the page says so. (Task 5)
3. The PC was off for weeks: growth says "not known yet" instead of 0 or a stretched number. (Tasks 1, 3)
4. A game was read by the PC and by the daily job on the same day: one reading, and the chart rank survives. (Task 3)
5. `git pull` brings an older or other-country daily file: newer facts and other countries' libraries stay untouched. (Task 3)

---

### Task 1: Growth across uneven readings

**Files:** Modify `lib/growth.ts`; test `tests/growth.test.ts`

**Produces:** `growthOf(history, released, source, window = { min: 0, max: 7 })`; `LIBRARY_WINDOW = { min: 3, max: 14 }`; `accelerationOf(history): number | null`

- [x] Tests: default window gives today's results unchanged; with `LIBRARY_WINDOW`, readings on days 0, 6, 14 compare 14 with 6; readings 2 days apart, or 20 days apart, give `growthSource: 'none'` and 0 days window; acceleration of gains 1000 then 2400 in equal weeks is 2.4; it is null with under two weeks or a previous gain of 0.
- [x] Run `npx vitest run tests/growth.test.ts`, expect the new tests to fail. Implement. Expect all to pass.

### Task 2: One history file per month

**Files:** Modify `lib/snapshots.ts`, `lib/catalog-job.ts` (`keepDays`), `scripts/update-catalog.mjs`, `lib/adapters/daily.ts`, `.github/workflows/daily-scrape.yml`; move `data/snapshots.json` to `data/history/2026-12.json`; tests `tests/snapshots.test.ts`, `tests/catalog-job.test.ts`

**Produces:** `monthOf(date)`, `byMonth(s: Snapshots): Map<string, Snapshots>`, `joinMonths(files: Snapshots[], country): Snapshots | null`, `HISTORY_MONTHS = 12`; `readHistory(country): Promise<Snapshots | null>` in `lib/adapters/files.ts`

- [x] Tests: splitting 40 days over a month boundary and joining gives the same data; files of another country are left out; the job keeps days older than 30.
- [x] Implement. The script reads the newest 2 months, writes only months in the result, moves an existing `data/snapshots.json` over before deleting it, and deletes files older than 12 months. The workflow stages `data` and `public/data`.
- [x] Prove the move is lossless by comparing every reading before and after.

### Task 3: Readings in the library

**Files:** Create `lib/library/watch.ts`; modify `lib/library/library.ts`, `lib/server/library.ts`, `lib/adapters/library.ts`; test `tests/readings.test.ts`, `tests/library.test.ts`

**Produces:**
- Tables `readings(appId, day, installs, ratings, rating, rank)`, `watch(appId, foundAt, dueAt, speed)`, `seen(id INTEGER PRIMARY KEY)`; column `games.measuredOn INT`
- `Library.history(appId): HistoryPoint[]`, `dueWatched(now, limit): string[]`, `mergeDaily(file: CatalogFile, days: Snapshots['days'])`, `markSeen(ids: string[]): string[]` (returns those not seen before), `pruneReadings(now)`
- `nextCheck({ game, history, foundAt, now }): { dueAt: number; speed: number } | null`

- [x] Tests: a page read on two days 7 days apart gives tracked growth; the same day twice gives one reading; readings from the PC keep the last chart rank; real readings replace demo growth; the daily file never overwrites a newer page, and merging twice changes nothing; `markSeen` returns only new ids; an old library gets the new tables with every game, queue entry and note intact, and games up to 90 days old are watched.
- [x] `nextCheck` tests: new game with 1 reading is due 7 days after it was found; 500+ gained is due in 1 day; fewer than 100 downloads after 30 days gives null; older than 90 days gives null; otherwise weekly.
- [x] Implement, then run the whole library test file including the 1,500 random filters.

### Task 4: Download limit

**Files:** Create `lib/library/budget.ts`; modify `lib/settings.ts`, `lib/server/settings.ts`, `lib/server/collector.ts`, `scripts/collect.ts`; test `tests/budget.test.ts`, `tests/settings.test.ts`

**Produces:** `Settings.dailyGb: 0 | 2 | 5 | 10` (0 is no limit), `DAILY_LIMITS`; `class Budget { spend(bytes); used(); exhausted(); resetsAt() }` storing `usage: { day, bytes }` in the library notes; `trafficMeter(): () => number`

- [x] Tests: used bytes survive a new `Budget`; they reset at local midnight; no limit is never exhausted; unknown `dailyGb` values are dropped.
- [x] Implement. A changed limit restarts the collector, as a changed speed does.

### Task 5: Finding new apps

**Files:** Create `lib/library/list-pass.ts`; modify `lib/library/collector.ts`, `lib/sitemap.ts`, `scripts/collect.ts`; test `tests/list-pass.test.ts`, `tests/collector.test.ts`

**Produces:** `class ListPass { due(now); step(); }`; note `list: { completed, finishedAt, first, next, of, restarts, found }`; note `freeList` (the `completed` count for which the limit does not apply); phases `listing`, `watching`, `resting`; `PRIORITY.fresh = 2.2`

- [x] Tests: the first pass opens no page because of it; the second pass queues exactly the ids that were added; a stopped pass continues at the same file; a vanished edition restarts, keeps known ids and counts a restart; a pass is due again after 7 days; the collector rests when the limit is reached and carries on after midnight; with `freeList` the list is read even though the limit is reached; due games are read before anything else.
- [x] Implement. Keep the existing collector tests passing. Raise the sample from 60 to 260 files, adding to an existing sample.

### Task 6: Radar data

**Files:** Create `lib/radar.ts`, `app/api/radar/route.ts`; modify `lib/adapters/{types,library,daily,charts}.ts`, `lib/playStoreService.ts`, `lib/library/library.ts`; test `tests/radar.test.ts`

**Produces:** `RadarQuery { days: 7 | 30 | 90; genre: Genre | null }`, `Radar { rows: RadarRow[]; total; asOf; list: ListStatus | null; market: MarketRow[] | null }`, `RadarRow = Game & { acceleration: number | null }`, `MarketRow { genre; perMonth: [low, high] | null; reach: number | null; sampled: number }`

- [x] Tests: only games released within the chosen days; ordered by downloads a day, measured if known, otherwise average since release; the library and in-memory versions return the same order; estimates hidden below 15 sampled games and scaled by files read.
- [x] Implement.

### Task 7: Radar page and controls

**Files:** Create `components/radar/{RadarView,useRadar}.tsx`, `components/explorer/section.ts`, `app/(explorer)/radar/page.tsx`; modify `Explorer`, `ExplorerContext`, `Header`, `CollectorBar`, `SettingsPanel`, `GrowthTab`, `parts`, `lib/tooltips.ts`

- [x] Header links Explore and Fresh Radar. Days and genre are in the address. Opening a game keeps the Radar underneath, and closing returns to it. Searching from the Radar goes to Explore.
- [x] The Radar says how far the first list pass is, what it costs, and offers to read it without the limit.
- [x] Settings row "Daily download limit"; the collector bar shows real use today.

### Task 8: Prove it

- [x] `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
- [x] Upgrade a copy of the real library: same number of games and queue entries, time taken, query times before and after.
- [x] Run the real collector on the copy with a small limit: it rests at the limit, and counted bytes match.
- [x] Browser: Radar on desktop and at 375 px, dark mode, keyboard, open and close a game, reload, Back.
- [x] Update `README.md`, `CLAUDE.md`, `data/README.md`, `.env.example` if needed. Remove test files.
