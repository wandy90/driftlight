# DRIFTLIGHT

**You are the lone survey ship SV Pelita, charting the Veil Cluster before your fuel runs out — twenty bodies, one comet that will not sit still, and signals in the dark.** Every planet is a gamble: burn fuel to reach it, scan it, and whatever you find goes into the Survey Log — ruins, singing seas, a derelict that has waited forty years to be found. New in this survey: distress beacons that fade if you dawdle, solar storms that tax every burn, and discoveries that make other discoveries worth more.

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/wandy90/driftlight/rank.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/wandy90/driftlight/reward.svg)](https://make.fun/c/best-space-exploration-game-20261204-1200)

An entry for [make.fun's Best Space Exploration Game competition](https://make.fun/c/best-space-exploration-game-20261204-1200).

## How it plays

- **Fly the chart.** Click any of the 20 bodies on the neon star-chart — rocky worlds, an ocean world, a ringed giant, a glass desert, a relay station, a derelict wreck, an anomaly — to set course. Travel burns **Fuel** by distance, and hovering a body shows the course's price before you commit, so every route is a decision. **Comet Ansa** rides a slow ellipse across the chart: intercept it if you want its volatiles.
- **Scan on arrival.** Press Space (or SCAN) to reveal what is there: ruins, a buried riverbed, dome gardens still being pruned by something, a wreck, or nothing but dust. The scan answers with light, particles and a rising tone.
- **Log & harvest.** Press Enter (or LOG & HARVEST) to bank **Data** — and sometimes fuel, refined from ice. Discoveries have rarities, and some connect: chart the derelict SV Lumen first and Relay Echo-9's archive — and the Anomaly's reply — are worth far more.
- **Answer the beacon.** Distress calls light up on the chart with a ticking day-count. Reach one in time for salvage — bonus Data and fuel on top of the find. Let it fade and the log remembers that too.
- **Mind the weather.** Solar storms roll across the Veil: for 25 seconds every burn costs 60% more. Wait it out, or pay the sky its toll.
- **Scoop fuel at Orun.** The storm gas giant lets you refuel mid-run — if you can hold your ship inside the wandering amber stream while the storm shakes you. Drift out too long and you take a hull scare: screen shake, debris, −8 fuel.
- **Finish the survey.** Catalogue all six major sites ◆ and the survey completes, graded S to C on Data banked and fuel left. Run dry far from a scoop source and you strand — a rescue beacon, and the charts you made.

A run lasts about 5–8 minutes. The Survey Log panel records every find in flavour text, so the run reads like a captain's diary. Synthesized WebAudio blips (M to mute) mark every scan, harvest and warning — no audio files, everything is generated.

## Controls

| Input | Action |
|---|---|
| Click a body | Set course (fuel burns by distance; hover previews the cost) |
| Arrow keys / WASD | Nudge course (and steer inside the fuel scoop) |
| Space | Scan the body you are at |
| Enter | Log & harvest the find |
| M | Sound on / off |
| R | Restart |

Everything is also clickable, so the game plays mouse-only.

## Screenshots

![The chart — SV Pelita mid-course toward the ringed giant Tal, a distress beacon calling at Nim](screenshots/1-chart.jpg)
![The find — scanning the derelict SV Lumen](screenshots/2-find.jpg)
![The scoop — holding the storm stream at Orun](screenshots/3-scoop.jpg)
![The reckoning — survey complete, the full log](screenshots/4-end.jpg)

## Tech

Vanilla JavaScript + Canvas 2D, no libraries, no network requests — every pixel is procedural, every sound is synthesized, and every file the game loads lives under `game/`. Open `game/index.html` in a desktop browser and play offline.

- `game/src/world.js` — the Veil Cluster: 20 bodies, discoveries, synergies, Comet Ansa's orbit, the starfield
- `game/src/events.js` — the Veil pushes back: distress beacons and solar storms, their numbers and words
- `game/src/log.js` — the Survey Log
- `game/src/input.js` — mouse + keyboard input
- `game/src/audio.js` — synthesized WebAudio sound effects (no audio assets)
- `game/src/particles.js` — engine embers, scan sparks, harvest bursts, scoop spray
- `game/src/render.js` — all Canvas 2D drawing
- `game/src/main.js` — game loop and state machine (travel, scan, harvest, scoop, events, end states)
- `main.ts` — hands the entry in (copies `game/` + `screenshots/` to `/output`, writes `dossier.json`)

## License

MIT — see [LICENSE](LICENSE).
