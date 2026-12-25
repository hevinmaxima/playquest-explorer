# PlayQuest Explorer

Collect and analyse the Android games on Google Play: filter by genre, rating, downloads, price, release
date, last update and more, open any game for details, and export the results as a spreadsheet.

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
- Searching the store, reviews and data safety use addresses that `robots.txt` asks bots to avoid. The app
  requests those only when you search or open a game, never in bulk. Live mode and `npm run seed:refresh`
  also use top charts, which fall under the same rule.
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
- **Live mode:** `DATA_MODE=live` in `.env.local` skips the library and keeps the current top charts in memory
  (see `.env.example`). It is mainly an example of a second data source.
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
scripts/        Launcher, collector process, seed refresh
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
