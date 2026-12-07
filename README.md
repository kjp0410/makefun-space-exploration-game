# makefun-space-exploration-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/kjp0410/makefun-space-exploration-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/kjp0410/makefun-space-exploration-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**DRIFTLINE — a survey of the Ashfall Reach.** A complete space exploration game in one static site: a procedurally generated cluster of 26 star systems, grown fresh for every captain. Fly a survey ship with real thrust and drift, hop between systems as fuel allows, scan ten kinds of worlds, skim helium-3, mine salvage, log discoveries — glass trees, listening posts, a lake that reflects an uncharted constellation — and trade the data they earn for fuel, repairs and ship fittings at stations. Hidden on three far worlds are the lost chart fragments of the First Drift; recover all three and the far system's sealed signal will finally answer.

**How to play:** WASD/arrows thrust, Shift boosts, hold **E** to scan a nearby world, **F** to skim or mine, **M** opens the star map (click a system, click again to jump), **B** docks at a station, **T** calls an emergency tow when the tanks run dry. Watch the corona, the asteroid belts and the radiation systems — the hull keeps the score. Touch controls are included for phones.

Everything is original and self-contained: no libraries, no network requests, no assets outside `game/`. The source is split by job — `world.js` grows the Reach, `game.js` holds the rules, `render.js` draws it, `input.js` listens, `shots.js` stages the maker's screenshots.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or serve game/ with any static file server
```

`node main.ts` is the hand-in program: it copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library, exactly as the grader runs it.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4s3d9qw1&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
