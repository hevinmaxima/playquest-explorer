# Reality Filters and Market Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Four filters that separate hype from reality, each with its reasons, and a page that compares genres and game styles.

**Architecture:** One file (`lib/insights.ts`) holds the rules and limits. They run in memory and as SQL, compared by the existing random test. The Market page is worked out from the games whose growth was measured in the past week.

**Tech Stack:** As before. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-31-market-insight-design.md`, stage 2.

## Global Constraints

- Only growth measured in the past 7 days counts. Demo growth never matches an insight filter.
- Star signs need 100+ ratings. Missing data never matches, and the page says how many games could be judged.
- Every match gives its reasons. No mystery scores.
- Library changes only add. Filter rules are the same in memory and in SQL.

## Checked on the 1,500 daily games (30 December 2026)

| Filter | Matches | Change to the design |
|---|---|---|
| Hype vs Reality | 4.7% | 1-star limit lowered from 25% to 20%: at 25% it never found a game that the star rating missed |
| Unhappy Demand | 3.5% | none |
| Likely High Retention | 8.1% | none |
| Rising Early | not measurable yet | needs two weeks of history, about 9 January 2027 |

## Review Focus

1. A genre with too few measured games has no "middle": Likely High Retention must not match there.
2. Growth measured more than a week ago (no `git pull`, PC off) must stop matching.
3. An empty or demo-only catalog: the Market page explains itself instead of showing zeros.
4. A library upgraded from step 1 gets game styles for games already read.
5. A row on the Market page opens exactly the games it was worked out from, plus those not measured.

### Task 1: Facts

- [x] `Growth` gains `acceleration: number | null` and `chartRank: number | null`; `Game` gains `oneStarPct: number | null` and optional `insights: Insight[]`. The page reader fills `oneStarPct` from the star split. Older saved games read as null.

### Task 2: Rules

- [x] `lib/insights.ts`: `INSIGHTS`, `LIMITS`, `benchmarksOf(rows): Benchmarks`, `reasonsFor(id, game, context): string[] | null`, `insightsOf(game, context): Insight[]`. Tests for every limit, missing data, demo growth and stale growth.
- [x] Toggles `hype`, `unhappy`, `rising`, `retention` and the filter `style` in `lib/filters.ts`, `lib/library/where.ts`, `lib/url-state.ts`. New library columns `oneStarPct`, `exactInstalls`, `acceleration`, `chartRank`, `dna`. The 1,500 random combinations include all of them.
- [x] `QuerySummary.measured`: games whose growth was measured in the past week.

### Task 3: Market

- [x] `lib/market.ts`: `marketLines(games, by: 'genre' | 'style', asOf)`; a line needs 15 games; an opening grows faster than the middle, is rated below it, and its top 5 take less than half. `/api/market`, adapters, service.

### Task 4: Page

- [x] "Reality check" filters, "Game style" choice, four presets, reasons on cards while a filter is on, badges with reasons in the inspector, `/market` page, "Recent Rating Drop" at -1.0.

### Task 5: Prove it

- [x] All checks, upgrade of a copy of the real library, browser run, README and CLAUDE.md.
