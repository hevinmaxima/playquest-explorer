# PlayQuest Explorer

A market research tool for Android games. It runs on your own computer, collects games from Google Play, and shows what
players want, which games are taking off, and which ones look better than they are.

| Question | Where to look |
|---|---|
| Which new games are taking off right now? | **Fresh Radar** |
| Which genres and game styles are growing, and where is there room for a new game? | **Market** |
| What do players love and hate in each genre? | **Market → What players feel** |
| Which popular games disappoint their players? | **Hype vs Reality** and **Unhappy Demand** filters |
| Which games probably keep their players? | **Likely High Retention** filter |
| How does one game really behave? | Open it: growth, reviews, monetization, privacy |

It is free: no paid service, no account, no keys.

**Contents:** [Start it](#start-it) · [First steps](#first-steps) · [The pages](#the-pages) ·
[Where the data comes from](#where-the-data-comes-from) · [Free daily tracking](#free-daily-tracking) ·
[Settings](#settings) · [What is measured, estimated or simulated](#what-is-measured-estimated-or-simulated) ·
[Troubleshooting](#troubleshooting) · [For developers](#for-developers) · [Google's rules](#googles-rules) ·
[Credits](#credits)

## Start it

1. Get the code: on GitHub choose **Code → Download ZIP** and extract all of it, or `git clone` it. Cloning is better,
   because `git pull` then brings the daily measurements.
2. **Windows:** double-click **PlayQuest.cmd**.
   **Mac and Linux:** install [Node.js](https://nodejs.org) 24 or newer, then run `npm run open`.

Your browser opens with the app running. The first start needs internet and takes a few minutes while it sets itself
up; after that it is almost instant. On Windows it also downloads Node.js into this folder (`.node`) if the computer
does not have version 24 or newer. If Windows warns about a file from the internet, choose **More info → Run anyway**.

To stop it, use **Settings → Shut down**. Closing the browser tab leaves it running in the background, which is what
lets it keep collecting. After an update of the code, just start it again: it rebuilds itself.

## First steps

1. **Press "Collect all games".** From then on the app finds new games and fills your library whenever it is running.
   It downloads up to 5 GB a day, which you can change in the settings.
2. **Set up the [daily tracking](#free-daily-tracking).** The Market page and the reality filters need it.
3. **Run `git pull` at least once a week.** It brings the daily measurements to your computer. The app takes them over by
   itself.

What you can expect, and when:

| After | You have |
|---|---|
| A minute | 220,000 games with basic facts to search and filter |
| 3 to 4 days | Measured growth for the tracked games |
| About a week | All reviews of the tracked games counted once |
| 1 to 2 weeks | Brand-new apps found by comparing Google's full list |
| 2 weeks | Whether a game is speeding up or slowing down |
| 4 weeks | Market numbers that a holiday or a single hit no longer distorts |

Whatever is not known yet says so. Nothing is made up to fill a gap.

## The pages

### Explore

Every game in your library, as cards or as a table for comparing side by side.

- **Filters:** search, genre, reality check, game style, growth, stars, number of ratings, downloads, price, ads and
  purchases, monetization tier, offline, multiplayer, controller, release date, last update, size and age rating.
  Different filters are combined with "and", several choices inside one filter with "or".
- **One-click presets:** Recently Published, Recently Updated, 10K+ Downloads, Hidden Gems, Pure Experience, Lightweight
  Picks, Fresh Releases, Breakout Hits, and the four reality filters below.
- **13 ways to sort,** such as fastest growing, highest growth %, biggest chart climbers and hidden gems.
- **Export** saves the results as a spreadsheet. **Saved** keeps your bookmarks.
- The address holds all filters, so any view can be bookmarked or shared.

### Reality check

Four filters look behind the numbers. Every game they find shows the reasons on its card.

| Filter | Finds |
|---|---|
| **Hype vs Reality** | 10,000+ new downloads a week, but 3.8 stars or less, 20%+ 1-star ratings, or recent reviews 1.25+ stars below the rating |
| **Unhappy Demand** | 1M+ downloads and still gaining 10,000+ a week, although 1,000+ people rate it 3.8 or less: a better version could win |
| **Rising Early** | Up to 90 days old, in no top chart, and at least twice the downloads of the week before |
| **Likely High Retention** | At least a year old and growing faster than its genre, with more ratings per download than two thirds of its genre, or with recent reviews full of long-time players |

Google does not publish retention, so the last one is an estimate. The filters only judge games whose growth was measured in
the past 7 days, and the page says how many those are.

### Fresh Radar

Games released in the last 7, 30 or 90 days, those with the most downloads a day first. Top charts only show games that
have already made it, so PlayQuest looks for new ones itself:

1. **Remember.** The first time, it notes the id of every app on Google's public list, without opening any page. That is
   about 19 GB: four days at 5 GB a day, or one to two hours with **Read the list now**.
2. **Compare.** A week after a pass is finished, it goes through the list again. Whatever was not there before is new, and
   only those apps are opened, likely games first.
3. **Follow.** New games are read again after 7, 14 and 30 days. Those with 500+ new downloads a week are read daily, up
   to 5,000 of them, until they are 90 days old.

Until the second pass, the page shows new games found through charts, links between games and a random sample. Google adds
games to its list about a week after their release, so the very newest are missing.

**How crowded is each genre?** estimates how many new games appear each month and how many of them reach 1,000 downloads.
It comes from a random sample, gives a range, and leaves out genres with fewer than 15 sampled games.

### Market

Compares genres, or game styles such as roguelike and open world:

- **Typical growth and rating:** the game in the middle, so a single hit cannot distort them.
- **Unhappy games:** share of games with 3.8 stars or less.
- **Top 5 take:** how much of the new downloads goes to the five biggest winners.
- **Possible openings:** grow at least a quarter faster than the middle, are rated lower, and are not owned by five games.
  A place to look more closely, not a promise.
- **What players feel:** how often recent reviews complain about ads, paywalls, bugs, boredom, unfairness, misleading ads or
  giving up, and how often they praise long-time play, relaxation, brain training, friends and family, looks, story or
  fairness. Coloured cells stand out against all games together.

Most tracked games are in a top chart, so this page shows what works among successful games, not the whole store.

### A single game

Open any game for the full picture. The badges under its title sum it up; point at one to see what it is based on.

| Tab | Shows |
|---|---|
| Overview & Gameplay | Key figures, screenshots, game styles, description |
| Monetization & Players | How it earns money, rating against recent reviews, what the 60 newest reviews mention |
| Growth & Health | Downloads per day as a chart, chart position, updates, how often the studio answers |
| Privacy & Device | Data it collects and shares, permissions in plain words |

Below the tabs are games with the same gameplay, games with the same business model (with fairer alternatives), and other
games by the studio.

## Where the data comes from

Two parts work together:

| | Your computer | GitHub |
|---|---|---|
| Does | Runs the app, finds new games, fills the library | Measures about 1,500 chart games and counts reviews |
| Feeds | Explore and Fresh Radar | Market, reality filters, growth of the tracked games |
| Runs | While PlayQuest is running | Every day, also with your computer off |
| Uses your internet | Up to your daily limit | Only for `git pull` |

### The library on your computer

Google Play has roughly 540,000 games, about 140,000 of them with 10,000+ downloads (measured from random samples in
December 2026). There is no official list of games, so three sources are combined:

1. **A built-in list** of 220,000 games from November 2025, added within a minute. It has basic facts only: title, genre,
   downloads, number of ratings, price, ads, in-app purchases and dates. Some of these games have left the store since.
2. **A newer list,** which you can import in the settings. AppGoblin publishes one every few months; it needs a free account.
3. **Collecting,** which reads the store itself. It checks listed games, adds what the list lacks (rating, icon, tags,
   offline play, age rating), removes games that are gone, and finds the ones no list contains.

Collecting works in this order: new games that are taking off, Google's full list once a week, apps that are new on it, a
random sample for the estimates, listed games with 10K+ downloads, links between games, and then everything else, likely
games first. It rests when the daily limit is reached and carries on after midnight. When Google asks for a break, it
takes one. Progress is saved all the time, so you can pause or close the app whenever you like.

Without a daily limit, filling the library takes about this long:

| Goal | Rough time | Rough download |
|---|---|---|
| Most games with 10K+ downloads | half a day | 50-80 GB |
| 70% of all games | a day | 120 GB |
| 80% of all games | 1-2 days | 200 GB |
| 90% of all games | 2-3 days | 380 GB |
| Every game | 4-6 days | 750 GB |

At 5 GB a day, the first row takes two weeks or more. You do not need a full library for Fresh Radar or the Market page.

Games that are not available in the chosen country, or that Google does not list, cannot be found.

## Free daily tracking

A scheduled job measures 1,500 games once a day and saves the result in your repository.

1. Put this project in a GitHub repository of your own. The job only runs on the **default branch**.
2. Open **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions**, and save. This lets
   the job store its results.
3. Open **Actions → Daily catalog → Run workflow** for the first run (roughly 10 to 15 minutes), and check that it ends
   with a green tick. After that it is scheduled daily for 04:17 UTC; GitHub often starts it some hours later.
4. Run `git pull` on your computer to get the results.

Each day it reads the top free, paid and grossing charts of all 17 genres, one page per game, and the newest 150 reviews of
about 215 games, so that every game gets its turn once a week. Only counts and averages of reviews are saved, never a text
or a name. When more than a fifth of the pages fail, it saves nothing. History is kept for a year, one file per month in
`data/history` (created by the first run). Private repositories spend the time from GitHub's free monthly minutes.

| To change | Do this |
|---|---|
| Games that are always tracked | Edit `data/watchlist.json`. The id is the part after `id=` in a game's Google Play address. |
| Country | Variable `PLAY_COUNTRY`, such as `in`. The history starts over, because charts and ratings differ per country. |
| Number of games | Variable `CATALOG_LIMIT`, 1 to 3000 |
| Reviews | Variable `REVIEWS_PER_DAY`: games whose reviews are counted each day, 0 for none |
| Time of day | The `cron` line in `.github/workflows/daily-scrape.yml` |

Variables are added under **Settings → Secrets and variables → Actions → Variables**. To run the job on your own computer:
`npm run catalog:update`.

The country has to be the same as in the app's settings, or the app does not use the measurements.

## Settings

The gear at the top right:

| Setting | What it does |
|---|---|
| Country | The store that prices, sales, age ratings and availability come from. Each country has its own library. |
| Import a newer list | Adds a published list of apps: `.tsv` or `.csv`, also packed as `.gz` or `.xz`. Any file with an app id and a category column works. |
| Collecting speed | How many pages are read at the same time |
| Daily download limit | 2, 5 (default) or 10 GB, or no limit. Counts real traffic and starts again at midnight. |
| Shut down | Stops the app |

Settings and libraries are in the `.playquest` folder, which is **not** part of the repository. To back them up or take them
to another computer, shut PlayQuest down and copy that folder. Delete a `library-xx.db` file there to start that country
over. Only this computer can reach the app when it is started this way.

## What is measured, estimated or simulated

Ratings, installs, prices, sales, ads, purchases, Play Pass, dates, versions, data safety and reviews come from Google
Play. Google does not publish the rest on the web:

| Field | Where it comes from |
|---|---|
| Exact installs | Google's own counter, which is more precise than the public "1M+" |
| Weekly growth | Two readings of that counter: by the daily job, or by the collector if they are 3 to 14 days apart |
| Chart climbs | The daily job |
| Game styles | Worked out from store tags and the description |
| Monetization tier | Worked out from price, ads and the most expensive purchase. $50 or more counts as heavy. |
| Offline, multiplayer, controller | Worked out from store tags and descriptions, with corrections in `data/curation.ts` |
| What players mention | English keywords in recent reviews. Right most of the time, so compare rows rather than trusting one number. |
| New games a month, "of about Y in the store" | Scaled up from a random sample. The second can be off by a quarter or so. |
| Download size | Hand-entered for 135 games. Others show "Not listed". |
| Editor's Choice | Our own list, not Google's badge |

**Simulated growth is always marked "demo",** also in exports. It exists only for the 5,750 games that ship with the app, until
their real growth is measured, and is never used by the reality filters or the Market page. Reviews and privacy facts are
never simulated; when Google Play cannot be reached, the review percentages of a game are demo figures and say so.

## Troubleshooting

| Problem | What to do |
|---|---|
| The app does not start | See `.playquest/server.log`. Make sure the whole ZIP was extracted. |
| "Today's download limit is used up" | Collecting goes on after midnight. You can raise the limit in the settings. |
| Collecting takes a break | Google asked for one, or the connection dropped. It goes on by itself; a slower speed helps. |
| Market is empty, or a reality filter finds nothing | No growth was measured in the past 7 days. Check that the daily job is green, then run `git pull`. |
| Rising Early finds nothing | It needs about two weeks of readings. |
| The daily job fails when saving | Set the workflow permissions to read and write (step 2 above). |
| The daily job stopped | GitHub pauses schedules in public repositories after 60 days without activity. Enable it again under Actions. |
| `git pull` reports a conflict in `data` or `public/data` | You ran the job on your own computer as well. Undo those changes with `git checkout -- public/data data/history`, then pull again. |

## For developers

### Set up

```bash
npm install
npm run dev          # http://localhost:3000, with collecting and settings
```

| Command | Does |
|---|---|
| `npm run open` | Installs and builds when needed, starts the app, opens the browser |
| `npm run typecheck`, `npm run lint`, `npm test`, `npm run build` | The four checks. All have to pass. |
| `npm run catalog:update` | The daily job |
| `npm run seed:refresh` | Rebuilds the games that ship with the app from the top charts |

Built with Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Radix UI, Node's own SQLite, `google-play-scraper`
and Vitest.

**Work in a separate folder while the app is running** (`git worktree add ../playquest-dev`). It runs from this one, so
a restarted collector would pick up unfinished code.

### How it fits together

```
Google Play ──► collector (own process) ──► library-xx.db ──┐
     │                                          ▲           ├──► adapter ──► /api ──► pages
     └──► daily job on GitHub ──► public/data, data/history ┘
```

```
PlayQuest.cmd     Double-click to start
app/              Pages and API routes
components/       explorer · filters · game-grid · game-detail · radar · market · collector · settings · ui
data/             Games that ship with the app, history, watchlist, hand-maintained facts
docs/             Design and plans of the market features
lib/              Rules and calculations, shared by the app, the collector and the daily job
lib/adapters/     One file per data source, plus the on-demand inspector
lib/library/      Database, collector, daily limit, search for new apps, list import
lib/server/       Settings, files and processes on this computer
scripts/          Launcher, collector process, daily job, seed refresh
tests/            Everything above, against a pretend store
```

| To change | Look in |
|---|---|
| Limits of the reality filters | `LIMITS` in `lib/insights.ts` |
| Keywords for reviews | `lib/voice.ts` (Market), `lib/behavior.ts` (single game) |
| Filters | `lib/filters.ts` **and** `lib/library/where.ts`: the same rules in memory and in SQL. A test compares them on 1,500 random combinations. |
| Market calculations | `lib/market.ts` |
| When new games are read again | `lib/library/watch.ts` |
| Explanations next to the ⓘ | `lib/tooltips.ts` |

Rules for working on this project, also for AI assistants, are in `CLAUDE.md`.

### Data modes

`DATA_MODE` in `.env.local` (copy `.env.example`) picks the source. The badge at the top of the page says which is in use.

| Mode | Games | Weekly growth |
|---|---|---|
| `mock` (default) | The library on this computer. The only mode with collecting and settings. | Measured; simulated for bundled games without readings |
| `live` | Only the games of the daily job, from `public/data/games.json`. Falls back to the bundled games. | Measured |
| `charts` | The current top charts, read fresh and kept in memory | None |

Other variables: `PLAY_COUNTRY`, `PLAY_LANG`, `PLAY_CHART_SIZE` (charts mode), `PLAYQUEST_HOME` (another folder for libraries and
settings), and for the daily job `CATALOG_LIMIT`, `REVIEWS_PER_DAY` and `CATALOG_ROOT`.

### API

| Route | Returns |
|---|---|
| `POST /api/query` | A page of games for a set of filters, with totals |
| `GET /api/games/[appId]`, `.../similar` | One game, and related games from the catalog |
| `GET /api/game/[appId]` | Recent reviews, permissions and the store's own suggestions, read when a game is opened |
| `GET /api/radar`, `GET /api/market` | The two pages of the same name |
| `GET /api/export` | The results as CSV |
| `GET /api/search` | Adds matching games from the store |
| `GET` and `POST /api/settings`, `POST /api/import`, `POST /api/shutdown` | Settings, status and control. Changes are only accepted from the app's own page on this computer. |

### Good to know

- **Another provider:** implement `GameDataAdapter` (`lib/adapters/types.ts`) and return it from `lib/adapters/index.ts`.
  Components only use `lib/playStoreService.ts`, so none need changing.
- **Hosting:** `npm run build && npm start` serves the library read-only: no collecting, no settings, no store search, because
  visitors share the server. `DATA_MODE=live` needs no database.
- **Library upgrades** only add columns and tables, and happen by themselves at the next start.
- **"Highest Rated"** is weighted by the number of ratings, so a 5.0 from a dozen people does not outrank a 4.8 from a
  million.

## Google's rules

- The collector only reads pages that Google's `robots.txt` allows: app pages and the sitemap.
- Charts, reviews, store search, data safety and permissions come from addresses that `robots.txt` asks bots to avoid.
  The app requests them only when you search or open a game. The daily job uses them sparingly: 51 charts and the reviews
  of about 215 games. `DATA_MODE=charts` and `npm run seed:refresh` read charts too.
- Google's terms of service restrict automated access in general. Whether your use is acceptable is your decision,
  especially before publishing the data or running this for others.
- `google-play-scraper` is unofficial and can break when Google changes its pages.

## Credits

- The built-in list is by [AppGoblin](https://appgoblin.info) under
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Keep that credit if you publish the app, the data or exports; see
  `data/README.md`.
- Listing texts, icons and screenshots belong to their publishers. Reviewer names are reduced to initials.
- PlayQuest is not affiliated with Google.
- This repository has no licence file yet, so by default nobody else may reuse the code. Add one if you want to allow it.
