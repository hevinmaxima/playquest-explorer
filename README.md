# PlayQuest Explorer

Collect and analyse the Android games on Google Play: filter by genre, rating, downloads, price, release
date, last update, growth and more, open any game to see how it really behaves, and export the results as a spreadsheet.

## Start it

1. Get the code: on GitHub choose **Code → Download ZIP** and extract all of it, or `git clone` it.
2. **Windows:** double-click **PlayQuest.cmd**. **Mac and Linux:** install [Node.js](https://nodejs.org) 24 or
   newer, then run `npm run open`.

Your browser opens with the app running. The first start needs internet and takes a few minutes while it sets itself
up; after that it is almost instant. On Windows it also downloads Node.js into this folder (`.node`) if the computer
does not have version 24 or newer. If Windows warns about a file from the internet, choose **More info → Run anyway**.

Everything else is done from the page. The games you collect are kept in `.playquest`, which is not part of the
repository: to take them to another computer, shut PlayQuest down in Settings and copy that folder too.

## Getting complete data

Google Play has roughly 540,000 games, about 140,000 of them with 10,000+ downloads (measured from random
samples in December 2026). There is no official list, so PlayQuest combines three sources:

1. **A built-in list** of 220,000 games from November 2025, added automatically within a minute. It has basic
   facts only: title, genre, downloads, number of ratings, price, ads, in-app purchases and dates. Some of these
   games have left the store since.
2. **A newer list**, which you can import in Settings. AppGoblin publishes one every few months; it needs a free
   account and adds most games released since the built-in list.
3. **Collecting** reads the store itself. It checks every listed game, adds what the list does not have (rating,
   icon, tags, offline play, age rating), removes games that are gone, and finds the ones no list contains.

Collecting starts with a random sample of the store, which is what makes "X games, of about Y in the store"
possible. Then come listed games with 10K+ downloads, links between games, smaller listed games, and finally
Google's public list of all 4.4 million apps, likely games first and apps known to be something else last.

| Goal | Pages to read | Rough time | Rough download |
|---|---|---|---|
| Most games with 10K+ downloads | 5-10% | about half a day | 50-80 GB |
| 70% of all games | 14% | about a day | 120 GB |
| 80% of all games | 24% | 1-2 days | 200 GB |
| 90% of all games | 44% | 2-3 days | 380 GB |
| Every game | nearly all | 4-6 days | 750 GB |

These were measured on a random sample with the built-in list only; a newer list shortens them. Pause whenever you
like: progress is saved continuously and collecting carries on the next time the app is open. When Google asks for
a break, the app takes one, for longer each time. Games are read again after two weeks.

"All" has limits: games that are not available in the chosen country, or that Google does not list, cannot be
found. New games appear every day, so a complete copy is always a few days behind.

## Finding games that are taking off

- **Growth & Breakout Velocity** (filters), four growth sorts and the **🚀 Breakout Hits** preset find games by new
  downloads per week, growth in percent, chart climbs and downloads per day since launch.
- **Open a game** for four tabs: gameplay, monetization and recent reviews, growth and maintenance, privacy and
  permissions. Below them are games with the same gameplay, the same business model (with fairer alternatives) and
  from the same studio. "Back to ..." returns to the game you came from.

Weekly growth can only be measured by looking at the same game on several days. **Until you set that up, weekly growth
is simulated** for the 5,750 games that ship with the app, and marked "demo" everywhere, also in exports. Downloads per
day since launch need no history, so they are real as soon as this version has read a game's page. Games collected by an
older version get their exact counter when they are read again or opened.

## Free daily tracking

A scheduled job on GitHub measures 1,500 games once a day and saves the result in your repository. It costs nothing:
no paid service, no database, no keys.

1. Put this project in a GitHub repository of your own. The job only runs on the **default branch**.
2. Open **Settings → Actions → General → Workflow permissions**, choose **Read and write permissions**, and save.
   This lets the job store its results. The workflow asks for that right itself, but some accounts and organizations
   block it until this is set.
3. Open **Actions → Daily catalog → Run workflow** for the first run (roughly 10 to 15 minutes). After that it runs by
   itself every day at 04:17 UTC.
4. Get the results with `git pull`, or let your host redeploy on every push.
5. Copy `.env.example` to `.env.local`, set `DATA_MODE=live` and restart the app.

Weekly numbers appear on the second day, as the pace so far, and are complete after seven days. History is kept for 30 days.

| To change | Do this |
|---|---|
| Games that are always tracked | Edit `data/watchlist.json`. The id is the part after `id=` in a game's Google Play address. |
| Country | Add the variable `PLAY_COUNTRY` (such as `in`) under **Settings → Secrets and variables → Actions → Variables**. The history starts over, because charts and ratings differ per country. |
| Number of games | Add the variable `CATALOG_LIMIT` (1 to 3000) in the same place |
| Time of day | The `cron` line in `.github/workflows/daily-scrape.yml` |

The job reads the top free, paid and grossing charts of all 17 genres, then one page per game, three at a time with
pauses, and waits longer after every error. When more than a fifth of the pages fail it saves nothing. Private
repositories spend that time from GitHub's free monthly minutes. To run it on your own computer: `npm run catalog:update`.

## Where the games come from: `DATA_MODE`

| Mode | Games | Weekly growth |
|---|---|---|
| `mock` (default, "Seed Mode") | The library on this computer, starting with the bundled games. Collecting and settings work. | Simulated, bundled games only |
| `live` | `public/data/games.json` from the daily job. Falls back to the bundled games while that file is missing. | Measured |
| `charts` | The current top charts, read fresh and kept in memory | None |

The badge at the top of the page always says which one is in use and how old it is.

## Settings (the gear, top right)

| Setting | What it does |
|---|---|
| Country | Which store prices, sales, age ratings and availability come from. Each country has its own library. |
| Import a newer list | Adds a published list of apps: `.tsv` or `.csv`, also packed as `.gz` or `.xz`. Any file with an app id and a category column works. |
| Collecting speed | How many pages are read at the same time |
| Shut down | Stops the app. Otherwise it keeps running in the background until you restart the computer. |

Settings and libraries are kept in the `.playquest` folder; delete a `library-xx.db` file there to start
that country over. Only this computer can reach the app when it is started this way.

## Google's rules

- The collector only reads pages that Google's `robots.txt` allows: app pages and the sitemap.
- Searching the store, reviews, data safety and permissions use addresses that `robots.txt` asks bots to avoid. The
  app requests those only when you search or open a game, never in bulk. The daily job, `DATA_MODE=charts` and
  `npm run seed:refresh` also use top charts, which fall under the same rule.
- Google's terms of service restrict automated access in general. Whether your use is acceptable is your
  decision, especially before publishing the data or running this for others.
- `google-play-scraper` is unofficial and can break when Google changes its pages.

## For developers

```bash
npm install
npm run dev          # http://localhost:3000, with collecting and settings
```

- **Hosting:** `npm run build && npm start` serves the library read-only: no collecting, no settings, no store
  search, because visitors share the server.
- **Opening a game** calls `/api/game/[appId]`, which reads the 60 newest reviews, permissions, similar games and the
  studio's other games. A complete answer may be cached by a CDN for 24 hours; demo figures never are.
- **Another provider:** implement `GameDataAdapter` (`lib/adapters/types.ts`) for SerpApi or anything else and
  return it from `lib/adapters/index.ts`. Components only use `lib/playStoreService.ts`, so none need changing.
- **Games that ship with the app:** `npm run seed:refresh` rebuilds them from the top charts.

## What is measured and what is estimated

Ratings, rating counts, installs, prices, sales, ads, IAP, Play Pass, dates, versions, data safety and
reviews come from Google Play. Google does not publish the rest on the web:

| Field | Where it comes from |
|---|---|
| Download size | Hand-entered estimates for 135 games in `data/curation.ts`. Others show "Not listed" and are left out while a size filter is on. |
| Offline, multiplayer, controller | Worked out from store tags and descriptions, with corrections in `data/curation.ts` |
| Editor's Choice | Our own list in `data/curation.ts`, not Google's badge |
| Weekly growth, chart climbs | Measured by the daily job. Otherwise simulated and marked "demo". |
| Exact installs | Google's own counter, which is more precise than the public "1M+" |
| Monetization tier | Worked out from price, ads and the most expensive purchase. $50 or more counts as heavy. |
| Gameplay DNA | Worked out from store tags and the description |
| What recent players mention | English keywords in the 60 newest reviews, so a hint rather than an exact count |
| "Of about Y in the store" | Scaled up from the random sample; can be off by a quarter or so |

Date filters count back from the last time data was collected. Reviewer names are reduced to initials.
Listing text and artwork belong to
their publishers. The built-in list is by [AppGoblin](https://appgoblin.info) under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); keep that credit if you publish the data (see
`data/README.md`).

## Project layout

```
PlayQuest.cmd   Double-click to start
app/            Pages and API routes
components/     explorer (state, header) · collector · filters · game-grid · game-detail · settings · ui
data/           Games that ship with the app, hand-maintained facts
lib/            Types, filter rules, URL state, normaliser, adapters, tooltip copy
lib/library/    Database, list import, collector, game guesser
lib/adapters/   One file per data source, plus the on-demand inspector
scripts/        Launcher, collector process, daily job, seed refresh
.github/        Schedule of the daily job
tests/          Everything above, against a pretend store
```

- **The URL is the state.** Filters, search, sort, view and the open game all live in it, so any view can be
  bookmarked or shared. Bookmarks and theme are kept in `localStorage`.
- **Filter rules** exist twice: in `lib/filters.ts` for data in memory, and as SQL in `lib/library/where.ts`.
  A test compares them on 1,500 random combinations, so change both together.
- **"Highest Rated"** is weighted by the number of ratings, so a 5.0 from a dozen people does not outrank a
  4.8 from a million.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npm run build
```
