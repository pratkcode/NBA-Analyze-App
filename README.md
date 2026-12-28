# NBA Analytics

A full-stack NBA analytics app: win predictions, player and team stats, shot charts, game logs,
clutch stats, comparisons and standings, all from real NBA.com data (free, no API key).

![Win predictions page](docs/predictions.png)

## Highlights

- **Win predictions** from an Elo model, with its measured accuracy shown next to it
- **PER calculated from scratch** and tested against Basketball-Reference's published values
- **Shot charts** with shooting by zone against the league average
- **Player and team comparisons** by league percentile, with shareable links
- **Keeps working when NBA.com doesn't**: throttling, two layers of caching, retries, and a fallback
  to saved data

![Dashboard](docs/dashboard.png)

## How it works

```
React app  →  Express (/api)  →  Python service  →  NBA.com (via nba_api)
              memory cache       throttle, retries,
                                 disk cache, Elo, PER
```

- `client/`: React, Vite, Tailwind, Recharts
- `server/`: Express API, which starts and supervises the Python service
- `server/python/`: NBA.com access and the statistics, using [nba_api](https://github.com/swar/nba_api)

See [server/README.md](server/README.md) for the endpoints, caching rules and NBA.com's limitations.

## The prediction model

Every team has an [Elo rating](https://en.wikipedia.org/wiki/Elo_rating_system) that moves after each
game, more for upsets and big wins. The rating gap, home court and back-to-back games give each
team's chance to win ([elo.py](server/python/elo.py)).

Its settings were chosen on 2019-20 to 2022-23 only, then tested on three full seasons it had not
seen. Each game is predicted using only earlier games.

| 2023-24 to 2025-26 (3,690 games) | Correct picks | Brier score (lower is better) |
| --- | --- | --- |
| **Elo model** | **67.1%** | **0.208** |
| Always pick the home team | 54.7% | |
| Coin flip | 50% | 0.250 |

Its probabilities also hold up: teams given a 70–80% chance won 77% of the time. Reproduce the results
with `cd server && .venv/bin/python python/backtest.py`.

**Limits:** regular season results only, and it doesn't know about injuries, trades or lineups.
Upcoming neutral-site games are predicted as if the listed home team were at home.

## Run it

You need Node.js 20.19+ and Python 3.9+.

```bash
npm install                      # from the project root, installs client + server
cd server && npm run setup:py    # one time: installs nba_api into server/.venv
```

Then use two terminals:

```bash
cd server && npm run dev         # API on http://localhost:4000
cd client && npm run dev         # website on http://localhost:5173
```

## Tests

```bash
npm test                         # from the project root: client, server and Python
```

No test contacts NBA.com. GitHub Actions runs them, plus a production build, on every pull request
and every push to `main`.
