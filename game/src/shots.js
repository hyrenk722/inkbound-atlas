// Deterministic screenshot scenes (?shot=1..4). Each scene builds a real run
// state — same generator, same rules — then walks the solution route to a
// chosen point, inks the atlas to a target share, and freezes the effects at
// a readable frame so screenshots are identical on every load.

import { cellIndex, openNeighbors } from './maze-gen.js';
import { createRun, exploredPercent, revealAround, starRating } from './state.js';

// Walk the player along the solution path up to `pathIndex`, inking the map
// the way real play would (lamp reveals around every visited cell).
function walkSolution(state, pathIndex) {
  const route = [{ x: state.start.x, y: state.start.y }, ...state.solution];
  const upto = Math.min(pathIndex, route.length - 1);
  state.trail = [];
  for (let i = 0; i <= upto; i++) {
    const c = route[i];
    state.trail.push({ x: c.x, y: c.y });
    revealAround(state, c.x, c.y);
  }
  const at = route[upto];
  state.player.cx = at.x;
  state.player.cy = at.y;
  state.player.px = at.x;
  state.player.py = at.y;
  state.player.tx = at.x;
  state.player.ty = at.y;
  state.player.moving = false;
  state.steps = upto;
  state.safeTrail = [{ x: at.x, y: at.y }];
  return at;
}

// Rebuild the inked map from scratch: a lamp disc around every trail cell,
// then ink grows outward from the walked route (multi-source BFS) until the
// explored share reaches `target` — detours into side passages, exactly the
// shape real play leaves on the atlas.
function inkToShare(state, target, trailRadius) {
  const total = state.maze.width * state.maze.height;
  const want = Math.floor(total * target);
  state.explored = new Uint8Array(total);
  state.exploredCount = 0;
  const ink = (x, y) => {
    const idx = cellIndex(state.maze, x, y);
    if (!state.explored[idx]) {
      state.explored[idx] = 1;
      state.exploredCount++;
    }
  };
  const rInt = Math.ceil(trailRadius);
  for (const c of state.trail) {
    for (let y = c.y - rInt; y <= c.y + rInt; y++) {
      for (let x = c.x - rInt; x <= c.x + rInt; x++) {
        if (x < 0 || y < 0 || x >= state.maze.width || y >= state.maze.height) continue;
        const dx = x - c.x;
        const dy = y - c.y;
        if (dx * dx + dy * dy <= trailRadius * trailRadius) ink(x, y);
      }
    }
  }
  if (state.exploredCount >= want) return;
  const seen = new Uint8Array(total);
  const queue = [];
  for (const c of state.trail) {
    const idx = cellIndex(state.maze, c.x, c.y);
    if (!seen[idx]) {
      seen[idx] = 1;
      queue.push({ x: c.x, y: c.y });
    }
  }
  let head = 0;
  while (head < queue.length && state.exploredCount < want) {
    const cur = queue[head++];
    for (const n of openNeighbors(state.maze, cur.x, cur.y)) {
      const idx = cellIndex(state.maze, n.x, n.y);
      if (seen[idx]) continue;
      seen[idx] = 1;
      ink(n.x, n.y);
      queue.push({ x: n.x, y: n.y });
      if (state.exploredCount >= want) break;
    }
  }
}

// Pick a late solution-path index for the cover shot: the player has walked
// most of the route (long crimson thread), stands a few cells short of the
// gate, and the key and gate both sit inside the camera view when geometry
// allows. The exit can fold back near the start, so "earliest in view"
// would put the player at step 1 — search only the final stretch instead.
function coverIndex(state) {
  const route = [{ x: state.start.x, y: state.start.y }, ...state.solution];
  const halfX = 7;
  const halfY = 5;
  const firstAllowed = Math.max(1, route.length - 26);
  const lastAllowed = route.length - 5;
  let best = lastAllowed;
  let bestScore = Infinity;
  for (let i = firstAllowed; i <= lastAllowed; i++) {
    const c = route[i];
    const dExit = Math.max(Math.abs(c.x - state.exit.x), Math.abs(c.y - state.exit.y));
    const dKey = state.key
      ? Math.max(Math.abs(c.x - state.key.x), Math.abs(c.y - state.key.y))
      : 0;
    const bothInView = Math.abs(c.x - state.exit.x) <= halfX && Math.abs(c.y - state.exit.y) <= halfY
      && (!state.key || (Math.abs(c.x - state.key.x) <= halfX && Math.abs(c.y - state.key.y) <= halfY));
    const score = Math.max(dExit, dKey) - (bothInView ? 100 : 0) - i * 0.01;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function freeze(state) {
  state.frozen = true;
  state.started = true;
  return state;
}

export function buildShot(n) {
  if (n === 1) {
    // COVER: mid-run on level 3 — thread laid, key and gold gate in view,
    // atlas about 55% inked, full HUD.
    const state = createRun(2);
    const at = walkSolution(state, coverIndex(state));
    if (state.key) {
      state.key.taken = false;
      state.hasKey = false;
    }
    inkToShare(state, 0.55, 1.0);
    // A good run's pace: most of the route walked, still inside par time,
    // so the cover's numbers tell the same story as the finish card.
    state.elapsed = 30.0;
    state.oil = 68;
    state.shards = 2;
    state.message = 'Brass key in sight — then the gold gate.';
    state.messageAge = 0.4;
    if (state.shade) {
      const route = state.solution;
      const behind = route[Math.max(0, coverIndex(state) - 6)] ?? state.start;
      state.shade.cx = behind.x;
      state.shade.cy = behind.y;
      state.shade.px = behind.x;
      state.shade.py = behind.y;
      state.shade.tx = behind.x;
      state.shade.ty = behind.y;
    }
    return freeze(state);
  }
  if (n === 2) {
    // Early run: thick fog, atlas ~15% inked, compass pulse mid-ring.
    const state = createRun(1);
    walkSolution(state, 9);
    inkToShare(state, 0.15, 1.6);
    state.elapsed = 12.8;
    state.oil = 92;
    state.shards = 1;
    state.compassPulse = 3.2;
    state.pulseAge = 0.55;
    state.message = 'Compass shard spent — follow the gold beam.';
    state.messageAge = 0.3;
    return freeze(state);
  }
  if (n === 3) {
    // Finish: standing at the open gold gate, burst frozen, summary card up.
    const state = createRun(2);
    // Stand one cell before the gate so player, open gate and burst all show.
    walkSolution(state, state.solution.length - 1);
    if (state.key) state.key.taken = true;
    state.hasKey = true;
    inkToShare(state, 0.6, 1.3);
    if (state.shade) {
      const away = state.solution[40] ?? state.start;
      state.shade.cx = away.x;
      state.shade.cy = away.y;
      state.shade.px = away.x;
      state.shade.py = away.y;
      state.shade.tx = away.x;
      state.shade.ty = away.y;
    }
    // Inside par with most of the atlas inked, and the stars come from the
    // same starRating the real finish uses — the card shows what the rules
    // would actually award this run.
    state.elapsed = 36.4;
    state.oil = 44;
    state.finished = true;
    state.gateOpen = 1;
    const pct = exploredPercent(state);
    state.finishStats = {
      seconds: state.elapsed,
      parSeconds: state.parSeconds,
      steps: state.steps,
      parSteps: state.parSteps,
      explored: pct,
      stars: starRating(state.elapsed, state.parSeconds, pct),
    };
    for (let i = 0; i < 90; i++) {
      const angle = (i / 90) * Math.PI * 2;
      const spread = 0.4 + ((i * 53) % 17) / 10;
      state.particles.push({
        x: state.exit.x + Math.cos(angle) * spread,
        y: state.exit.y + Math.sin(angle) * spread - spread * 0.35,
        vx: 0, vy: 0, life: 0.9, hue: i % 3,
      });
    }
    return freeze(state);
  }
  // Level 5 depth: shade closing in, locked gate ahead, atlas ~80% inked.
  const state = createRun(4);
  const route = [{ x: state.start.x, y: state.start.y }, ...state.solution];
  const at = walkSolution(state, route.length - 6);
  inkToShare(state, 0.8, 2.1);
  revealAround(state, at.x, at.y);
  state.elapsed = 203.4;
  state.oil = 31;
  state.shards = 1;
  state.hasKey = false;
  if (state.key) state.key.taken = false;
  state.message = 'The shade is close. Keep the lamp lit.';
  state.messageAge = 0.5;
  if (state.shade) {
    const behind = route[Math.max(0, route.length - 9)] ?? state.start;
    state.shade.cx = behind.x;
    state.shade.cy = behind.y;
    state.shade.px = behind.x;
    state.shade.py = behind.y;
    state.shade.tx = behind.x;
    state.shade.ty = behind.y;
  }
  return freeze(state);
}
