# DRIFTLIGHT

**You are the lone survey ship SV Pelita, charting the Veil Cluster before your fuel runs out.** Every planet is a gamble: burn fuel to reach it, scan it, and whatever you find goes into the Survey Log — ruins, life signs, a derelict that has waited forty years to be found.

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wandy90/driftlight/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wandy90/driftlight/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An entry for [make.fun's Best Space Exploration Game competition](https://make.fun/c/best-space-exploration-game-20261204-1200).

## How it plays

- **Fly the chart.** Click any of the 14 bodies on the neon star-chart — rocky worlds, a ringed giant, an ice moon, a storm gas giant, a derelict wreck, an anomaly — to set course. Travel burns **Fuel** by distance, so every route is a decision.
- **Scan on arrival.** Press Space (or SCAN) to reveal what is there: ruins, a buried riverbed, a subglacial ocean, a wreck, or nothing but dust.
- **Log & harvest.** Press Enter (or LOG & HARVEST) to bank **Data** — and sometimes fuel, refined from ice. Discoveries have rarities; the derelict, the anomaly and the ancient Veil Gate are the story beats that pay big.
- **Scoop fuel at Orun.** The storm gas giant lets you refuel mid-run — if you can hold your ship inside the wandering amber stream while the storm shakes you. Drift out too long and you take a hull scare.
- **Finish the survey.** Catalogue all six major sites and the survey completes, graded by Data plus fuel left. Run dry far from a scoop source and you strand — a rescue beacon, and the charts you made.

A run lasts about 5–8 minutes. The Survey Log panel records every find in flavour text, so the run reads like a captain's diary.

## Controls

| Input | Action |
|---|---|
| Click a body | Set course (fuel burns by distance) |
| Arrow keys / WASD | Nudge course (and steer inside the fuel scoop) |
| Space | Scan the body you are at |
| Enter | Log & harvest the find |
| R | Restart |

Everything is also clickable, so the game plays mouse-only.

## Screenshots

![The chart — SV Pelita mid-course toward the ringed giant Tal](screenshots/1-chart.jpg)
![The find — scanning the derelict SV Lumen](screenshots/2-find.jpg)
![The scoop — holding the storm stream at Orun](screenshots/3-scoop.jpg)
![The reckoning — survey complete, the full log](screenshots/4-end.jpg)

## Tech

Vanilla JavaScript + Canvas 2D, no libraries, no network requests — every pixel is procedural and every file the game loads lives under `game/`. Open `game/index.html` in a desktop browser and play offline.

- `game/src/world.js` — the Veil Cluster: bodies, discoveries, starfield
- `game/src/log.js` — the Survey Log
- `game/src/input.js` — mouse + keyboard input
- `game/src/render.js` — all Canvas 2D drawing
- `game/src/main.js` — game loop and state machine (travel, scan, harvest, scoop, end states)
- `main.ts` — hands the entry in (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)

## License

MIT — see [LICENSE](LICENSE).
