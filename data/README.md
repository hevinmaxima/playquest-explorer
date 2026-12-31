# Data that ships with the app

| File | What it is |
|---|---|
| `catalog.json`, `details.json` | 5,750 games read from Google Play in December 2026 (`npm run seed:refresh`) |
| `app-list.tsv.gz` | 219,947 games with basic facts, and the ids of 1,356,754 other apps, as of November 2025 |
| `curation.ts`, `seed-ids.ts` | Maintained by hand |
| `watchlist.json` | Edit this: games the daily job always tracks |
| `history/` | Written by the daily job: installs, ratings and chart ranks of every day, one file per month, 12 months |

The bundled games have no growth history. The app simulates one when it loads them (`lib/demo.ts`) and marks it as demo.

## Credit for `app-list.tsv.gz`

Data provided by [AppGoblin](https://appgoblin.info) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
from [appgoblin-data](https://github.com/appgoblin-dev/appgoblin-data) (`live_store_apps` and `store_apps_metrics`,
17 November 2025).

Changes: the two files were joined, Apple apps were removed, and for apps that are not games only the id was kept.

Keep this credit, and the one at the bottom of the page, if you publish the app or anything made with this data,
including exports.
