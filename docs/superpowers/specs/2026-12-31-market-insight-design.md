# Market insight: Fresh Radar, reality filters and the Market page

Status: all three stages are built (31 December 2026). See "As built" at the end for what differs from the plan.

## Intent

The owner wants to understand the Google Play games market: what players want, what is trending, which
games keep their players, and which ones look good but disappoint. It should cover as many games as
possible, **especially recent ones**.

*Assumption, not confirmed:* the main use is deciding which game to make next.

## What was measured (31 December 2026, US store)

| Question | Result | What it means |
|---|---|---|
| How fresh is today's data? | 31 of the 1,500 daily games and 235 of 204,472 library games came out in the last 30 days / in December | Charts only show games that already succeeded |
| How big is the store? | About 4.5 million apps in Google's public list, 3.2 million of them unknown to the library | Reading all of them is not realistic, see below |
| How many games are new? | About 70,000 in 30 days, from 30 sampled games (likely range 45,000-105,000) | Far more than any chart shows |
| Do they succeed? | Of 69 sampled games up to 90 days old, 10 had 1,000+ downloads and 3 had 10,000+ | Most can be checked rarely |
| Do new games have ratings? | 1 of those 69 had a public rating | Quality can't be judged in the first weeks |
| How soon does the list show a game? | Games under a week old are about 4 times rarer than expected | Most games appear about a week after release |
| Can a game be spotted by its id? | Reading the likeliest 50% of ids finds about 65% of games | Helps with order, not enough to skip any |
| What does one store page cost? | About 210 KB compressed; the category is near the end, so stopping early saves little | **All 3.2 million pages would be about 670 GB** |
| What does the full list cost? | 90,498 files of about 210 KB: 19 GB, roughly an hour | Affordable now and then, not daily |
| Which signs show disappointment? | Growing games at 3.8 stars or less: median 32% 1-star ratings. At 4.5 or more: 4% | The 1-star share separates them clearly |
| Can a high rating hide a problem? | Wordscapes: 4.7 stars overall, but its newest 150 reviews average 2.7 | Recent reviews reveal what the rating hides |
| What is a normal gap? | Newest reviews of well-rated games average 4.2, a few tenths below their rating | The current "Recent Rating Drop" badge at -0.5 is too sensitive |
| Do reviews hint at retention? | Long-term play ("for 3 years", "every day") is in 11-15% of reviews of NYT Games, Wordscapes and GeoGuessr; the median is 1-2% | Useful, but only as an estimate |

## Goals

1. Find most new games within about two weeks of release, without reading the whole store.
2. Follow new games and show which ones take off before they reach a chart.
3. Answer four questions with filters: hype or real, likely to keep players, unhappy demand, rising early.
4. Compare genres and game styles on one page.
5. Never exceed the daily download limit the owner chose.

**Not goals:** revenue estimates, true retention numbers (Google does not publish them), other stores,
several countries at once, AI services, accounts.

**This fails if** a number looks more certain than it is, demo numbers mix with real ones, or the app
fills the owner's internet connection.

## Approaches considered

- **A. Bigger daily job on GitHub.** Works with the PC off, but still sees only charts.
- **B. Full search on the PC.** Finds nearly everything, but only while the app runs.
- **C. Both.** Chosen by the owner. PC for discovery, GitHub for chart games.

The owner chose C when told it would download 19 GB per pass. That left out the store pages, about
670 GB for the first pass. So C is kept, with a cheaper way to discover:

> **Remember the list, then read only what is new.** The first pass saves every app id without opening
> any page. In later passes, an id that was not there before is a new app, and only those are read.
> The existing backlog is covered by a small random sample, which is enough for market numbers.

## Stage 1: Fresh Radar

**Finding**
- A *list pass* reads Google's full list and remembers every id. The first complete pass is the baseline.
- Ids that are missing from a completed baseline are new apps. Interrupted passes still add ids, but only a
  pass that covered one whole edition of the list counts as complete.
- New ids are read first, ordered by the existing game guess. Nothing is skipped for good.
- Until the second pass, the Radar fills from charts, page links and the random sample, and says so.
- *To check first:* that ids do not disappear and come back between editions. If they do, an id counts as
  new only when its page shows a release date within the last 90 days.

**Watching**
- Every reading of a game is stored on the PC: day, downloads, ratings, stars.
- New games are read again about 7, 14 and 30 days after they were found.
- Games that gained 500+ downloads since the last reading are read daily, up to 5,000 games, fastest first.
- Games under 100 downloads after 30 days fall back to the normal refresh.
- Growth uses the reading closest to 7 days earlier, between 3 and 14 days. Without one, growth is
  "not known yet", never 0.

**Download limit**
- New setting: 2, 5 (default) or 10 GB a day, or no limit. The app shows today's use.
- It counts compressed bytes, and covers everything the collector does, including what it does today.
- Order of spending: growing games, list pass when due, new ids, random sample, backlog.
- A list pass is due after 7 days, and may be spread over several days within one edition. If the limit makes
  that impossible, the app says so and suggests a time to allow it, instead of quietly going over.

**The page** (`/radar`)

```
Fresh Radar            [7 days] [30 days] [90 days]     Genre: All v
Found 1,240 new games so far · next full check in 3 days
-------------------------------------------------------------------
Game              Age   Downloads   Last 7 days   Speed    Rating
Example Quest     12d      8,400       +6,100     2.4x up  too new
...
-------------------------------------------------------------------
New games by genre, and how many reach 1,000 downloads (estimate)
Puzzle   ~9,000 a month    1 in 6
```

- Estimates come from the random sample, show a range, and are hidden below 15 sampled games.
- "Too new" replaces the rating until a public one exists.
- A game opens in the normal inspector.

**History**
- The daily job stores one file per month and keeps 12 months (about 29 MB a year). The present history
  is moved over without loss.
- The PC library takes over the readings from the daily file. Real readings replace demo growth, so one mode
  shows both the full library and real growth.

## Stage 2: Reality filters and the Market page

The daily job and the collector also save each game's 1-5 star split, which is already on the page they read.

| Filter | Rule |
|---|---|
| **Hype vs Reality** | Gains 10,000+ a week, and at least one of: 3.8 stars or less, 25%+ 1-star ratings, recent reviews 1.0+ stars below the rating |
| **Unhappy Demand** | 1M+ downloads, still gaining 10,000+ a week, 3.8 stars or less with 1,000+ ratings |
| **Rising Early** | Up to 90 days old, in no chart, gained 1,000+ in 7 days and at least twice the 7 days before |
| **Likely High Retention** | At least 1 year old, growing faster than the middle of its genre, and in the top third of its genre for ratings per download |

- Every match shows its reasons, for example "31% 1-star ratings".
- A game with missing data does not match, and the filter shows how many could not be judged.
- Star signs need 100+ ratings.
- "Recent Rating Drop" changes from -0.5 to -1.0.
- Limits are first proposals. They live in one place, and are checked against the real catalog before release: a
  filter that matches under 1% or over 15% of the daily games is adjusted, and the change is reported.

**Market page** (`/market`): one row per genre or game style with typical weekly growth, total new downloads,
typical rating, share of unhappy games, share of new downloads taken by the top 5, and new games a month.
- *Possible opening* marks rows that grow faster than the middle, are rated below the middle, and where the
  top 5 take less than half. The three reasons are shown; there is no mystery score.
- Rows need 15 games. Clicking one opens the explorer with that filter.
- The page says that chart games are winners, not the whole market, and warns while there is under 28 days
  of history. The first days were a holiday week.

## Stage 3: What players feel

- Reads the newest 150 reviews of each daily game about once a week, roughly 215 games a day.
- Measures praise and complaints: ads, paywalls, bugs, boredom, misleading ads, quitting, long-term play.
- Adds recent reviews to **Hype vs Reality**, and long-term play against quitting to **Likely High Retention**.
- Shows the top complaints and praise per genre on the Market page.
- Saves only counts and averages, never review text or names.
- English keywords only, and the page says so.

**This changes a project rule.** Today the daily job reads charts and pages only. Google's robots file also asks
automated tools to stay away from the address that reviews come from; the app already uses it when a game is
opened. This would be a small but regular use. Without it, stages 1 and 2 still work fully.

## Rules for all stages

- The existing library is only added to. An upgrade is first tested on a copy.
- Filter rules stay the same in memory and in SQL, with the existing comparison test extended.
- Estimates say "estimate", demo numbers say "demo", and missing data says "not known yet".
- If Google asks to slow down, the collector waits, as it does today.
- Filtering the library should stay under 1 second as it grows (0.3-0.4 s today), measured before release.
- Phone layout, keyboard use, dark mode and tooltips match the present app.

## Order and checks

Each stage works on its own and is finished, tested and shown before the next begins. Stage 1 comes first because
history can't be collected afterwards. All four project checks must pass, and each stage is tried in a browser
with real data.

## Left to the builder

Table and file layouts, how ids are stored, component structure, and exact wording of labels and tooltips.

## As built

Limits that changed after checking them on real games. The current values are in `LIMITS` in `lib/insights.ts`.

| Rule | Designed | Built | Why |
|---|---|---|---|
| 1-star share in Hype vs Reality | 25% | 20% | At 25% it found nothing that the star rating missed |
| Recent reviews below the rating | 1.0 stars | 1.25 stars | 1.0 flagged 22% of the sampled games; reviews are usually 0.5 stars stricter |
| Possible opening | faster than the middle | at least 25% faster | 0.6% against 0.5% is noise |
| Closely watched games | any game with 500+ new downloads | 500+ a week, up to 90 days old | Keeps the daily limit for new games |
| Likely High Retention | ratings per download | also long-time players in recent reviews; left out when they mostly talk about giving up | Uses the review counts of stage 3 |

Not proven yet, because it needs time:

- A complete pass through Google's list, and the first weekly comparison on the full list. A rehearsal on part of it worked.
- Whether ids disappear from the list and come back. That would only cost extra downloads, because the Radar goes by release date.
- Rising Early, which needs two weeks of readings (about 9 January 2027).
- Reviews read by the scheduled job. The same script worked when run by hand.
