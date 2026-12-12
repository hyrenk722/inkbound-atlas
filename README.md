# Inkbound Atlas — the maze that draws its own map

[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/hyrenk722/inkbound-atlas/rank.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/hyrenk722/inkbound-atlas/reward.svg)](https://make.fun/competitions/best-maze-game-20261212-1200)

An ink-on-paper maze game for the desktop browser. You carry a lamp through
five hand-seeded mazes; every corridor your light touches is inked onto the
atlas panel beside you, so the map literally draws itself as you walk. A
crimson thread marks your route, a gold gate with a pillar of light waits at
the far end, and the run is timed to the tenth of a second.

## What is in the mazes

- **Five levels** that grow from 15×11 to 31×19, each with its own seed and
  name — First Ink, The Keyed Gate, Cold Drafts, Narrow Margins, The Deep Atlas.
- **Brass key & locked gate** (level 2+): the gold gate stays locked until
  you detour to the key hidden in a far dead end.
- **Lamp oil**: your light radius shrinks as oil burns down; oil flasks in
  dead ends refill it. Wrong turns cost oil and time.
- **Compass shards**: spend one (C or the Compass button) for a pulse of
  rings and a gold beam pointing at the gate for a few seconds.
- **The shade** (level 3+): a shadow that pathfinds toward you through the
  maze, slower than you but relentless. A touch spills oil and knocks you
  back to the nearest safe junction.
- **Cold-draft warnings**: your lamp flickers and pale wisps drift ahead
  when the next step leads into a dead end.
- **Run summary**: time vs par, steps vs par, percent of the atlas inked,
  and a 1–3 star rating when you step through the gate.

## How to play

- **Move**: WASD or arrow keys (hold to keep walking), or click a cell and
  walk there through charted corridors — clicking uncharted paper walks you
  to the nearest explored frontier in that direction.
- **Compass**: C, Space, or the Compass button.
- **Restart level**: R or the Restart button.
- **Sound**: M or the Sound button (synthesized WebAudio, no audio files).
- **Next level**: Enter or the button on the summary card.

## Running it

The game is plain static files — open `game/index.html` in a desktop browser,
or serve the `game/` folder with any static server. No network requests, no
external fonts, no dependencies.

```
game/index.html      page shell (one 1280×720 canvas)
game/style.css       page styling
game/src/            ES modules, one job each:
  maze-gen.js        seeded recursive-backtracker maze + braiding
  pathfind.js        BFS distances, paths, frontier search
  state.js           levels, rules, oil/compass/shade, scoring
  input.js           keyboard + mouse
  render.js          maze viewport, lamp fog, thread, gate, effects
  minimap.js         the self-inking atlas panel map
  hud.js             timer, steps, oil bar, buttons, summary card
  audio.js           synthesized WebAudio effects
  shots.js           deterministic ?shot=1..4 screenshot scenes
  main.js            frame loop and wiring
main.ts              make.fun entry program: copies game/ + screenshots/
                     to the output directory and writes dossier.json
screenshots/         1-cover.jpg … 4-depth.jpg
```

Add `?shot=1` … `?shot=4` to the page URL to see the four staged scenes used
for the screenshots.

## License

MIT — see [LICENSE](LICENSE).
