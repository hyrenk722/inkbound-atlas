// Game state and rules: levels, item placement, movement, lamp oil, compass,
// the shade, and run scoring. Rendering and input live in their own modules.

import { cellIndex, generateMaze, hasWall, isDeadEnd, DIRS } from './maze-gen.js';
import { bfsDistances, bfsPath, farthestCell } from './pathfind.js';

export const LEVELS = [
  { name: 'First Ink', width: 15, height: 11, seed: 1201, braid: 0.35, locked: false, shade: false, oilDrain: 0.35, parFactor: 2.6 },
  { name: 'The Keyed Gate', width: 19, height: 13, seed: 2202, braid: 0.3, locked: true, shade: false, oilDrain: 0.5, parFactor: 2.4 },
  { name: 'Cold Drafts', width: 23, height: 15, seed: 3203, braid: 0.28, locked: true, shade: true, oilDrain: 0.6, parFactor: 2.2 },
  { name: 'Narrow Margins', width: 27, height: 17, seed: 4204, braid: 0.25, locked: true, shade: true, oilDrain: 0.72, parFactor: 2.0 },
  { name: 'The Deep Atlas', width: 31, height: 19, seed: 5205, braid: 0.22, locked: true, shade: true, oilDrain: 0.85, parFactor: 1.9 },
];

export const PLAYER_SPEED = 7.2; // cells per second
export const SHADE_SPEED = 3.9; // slower than the player, relentless anyway

export function placeItems(maze, start, exit, distFromStart, level) {
  const solution = bfsPath(maze, start.x, start.y, exit.x, exit.y) ?? [];
  const onSolution = new Set(solution.map((c) => cellIndex(maze, c.x, c.y)));
  onSolution.add(cellIndex(maze, start.x, start.y));
  const deadEnds = [];
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!isDeadEnd(maze, x, y)) continue;
      if (x === start.x && y === start.y) continue;
      if (x === exit.x && y === exit.y) continue;
      deadEnds.push({ x, y, dist: distFromStart[cellIndex(maze, x, y)] });
    }
  }
  deadEnds.sort((a, b) => b.dist - a.dist);
  const taken = new Set();
  const take = (cell) => {
    taken.add(cellIndex(maze, cell.x, cell.y));
    return { x: cell.x, y: cell.y, taken: false };
  };

  let key = null;
  if (level.locked) {
    // A dead end well past halfway, branching near the solution route so the
    // detour is a decision, not a needle hunt.
    const minDist = exit.dist * 0.5;
    let candidate = deadEnds.find((c) => c.dist >= minDist && !onSolution.has(cellIndex(maze, c.x, c.y))) ?? deadEnds[0];
    if (!candidate) {
      // No dead end to hide the key in (a fully braided maze): fall back to
      // the farthest open cell from the start, off the solution when one
      // exists, so a locked gate never waits on a key that was never placed.
      let fallback = null;
      for (let y = 0; y < maze.height; y++) {
        for (let x = 0; x < maze.width; x++) {
          if (x === start.x && y === start.y) continue;
          if (x === exit.x && y === exit.y) continue;
          const idx = cellIndex(maze, x, y);
          const dist = distFromStart[idx];
          if (dist < 0) continue;
          const score = dist + (onSolution.has(idx) ? 0 : 10000);
          if (!fallback || score > fallback.score) fallback = { x, y, dist, score };
        }
      }
      candidate = fallback;
    }
    if (candidate) key = take(candidate);
  }

  const oilCount = 2 + Math.floor(maze.width / 10);
  const oils = [];
  for (const c of deadEnds) {
    if (oils.length >= oilCount) break;
    if (taken.has(cellIndex(maze, c.x, c.y))) continue;
    oils.push(take(c));
  }

  const compasses = [];
  for (const c of [...deadEnds].reverse()) {
    if (compasses.length >= 2) break;
    if (taken.has(cellIndex(maze, c.x, c.y))) continue;
    compasses.push(take(c));
  }
  return { key, oils, compasses, solution };
}

export function createRun(levelIndex) {
  const level = LEVELS[levelIndex];
  const maze = generateMaze(level.width, level.height, level.seed, level.braid);
  const start = { x: 0, y: 0 };
  const distFromStart = bfsDistances(maze, start.x, start.y);
  const exit = farthestCell(maze, distFromStart);
  const items = placeItems(maze, start, exit, distFromStart, level);
  const parSteps = items.solution.length;
  const parSeconds = Math.round((parSteps / PLAYER_SPEED) * level.parFactor);

  const state = {
    levelIndex,
    level,
    maze,
    start,
    exit: { x: exit.x, y: exit.y },
    key: items.key,
    oils: items.oils,
    compasses: items.compasses,
    solution: items.solution,
    parSteps,
    parSeconds,
    player: {
      cx: start.x, cy: start.y,
      px: start.x, py: start.y, // fractional position for smooth tweening
      tx: start.x, ty: start.y, // tween target cell
      moving: false,
      facing: DIRS[1],
    },
    shade: level.shade
      ? { cx: exit.x, cy: exit.y, px: exit.x, py: exit.y, tx: exit.x, ty: exit.y, moving: false, stun: 0, path: [] }
      : null,
    explored: new Uint8Array(maze.width * maze.height),
    exploredCount: 0,
    trail: [{ x: start.x, y: start.y }],
    safeTrail: [{ x: start.x, y: start.y }],
    hasKey: false,
    shards: 1,
    oil: 100,
    steps: 0,
    elapsed: 0,
    started: false,
    finished: false,
    finishStats: null,
    compassPulse: 0, // seconds remaining of compass guidance
    pulseAge: 0,
    clickPath: [],
    gateOpen: 0, // 0..1 gate opening animation
    particles: [],
    message: '',
    messageAge: 0,
    frozen: false,
    muted: false,
    events: [],
  };
  revealAround(state, start.x, start.y);
  return state;
}

export function lampRadiusCells(state) {
  return 1.7 + (state.oil / 100) * 3.6;
}

// Mark every cell within lamp radius (Euclidean, walls do not block the glow
// for map-inking purposes — the atlas records what the light has touched).
export function revealAround(state, cx, cy) {
  const r = lampRadiusCells(state);
  const rInt = Math.ceil(r);
  for (let y = cy - rInt; y <= cy + rInt; y++) {
    for (let x = cx - rInt; x <= cx + rInt; x++) {
      if (x < 0 || y < 0 || x >= state.maze.width || y >= state.maze.height) continue;
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const idx = cellIndex(state.maze, x, y);
      if (!state.explored[idx]) {
        state.explored[idx] = 1;
        state.exploredCount++;
      }
    }
  }
}

export function exploredPercent(state) {
  return Math.round((state.exploredCount / (state.maze.width * state.maze.height)) * 100);
}

export function isExplored(state, x, y) {
  return state.explored[cellIndex(state.maze, x, y)] === 1;
}

// The cell the player would enter going `dir`, or null if a wall blocks it.
export function stepTarget(state, dir) {
  const { cx, cy } = state.player;
  if (hasWall(state.maze, cx, cy, dir)) return null;
  return { x: cx + dir.dx, y: cy + dir.dy };
}

// True when the open cell ahead is a dead end — the lamp flickers as a warning.
export function deadEndAhead(state) {
  const target = stepTarget(state, state.player.facing);
  if (!target) return false;
  if (target.x === state.exit.x && target.y === state.exit.y) return false;
  return isDeadEnd(state.maze, target.x, target.y);
}

function say(state, text) {
  state.message = text;
  state.messageAge = 0;
}

function emit(state, kind) {
  state.events.push(kind);
}

function onEnterCell(state) {
  const { cx, cy } = state.player;
  state.steps++;
  state.trail.push({ x: cx, y: cy });
  if (state.trail.length > 400) state.trail.shift();
  const wallN = DIRS.reduce((n, d) => n + (hasWall(state.maze, cx, cy, d) ? 0 : 1), 0);
  if (wallN >= 3) {
    state.safeTrail.push({ x: cx, y: cy });
    if (state.safeTrail.length > 12) state.safeTrail.shift();
  }
  revealAround(state, cx, cy);
  emit(state, 'step');

  if (state.key && !state.key.taken && state.key.x === cx && state.key.y === cy) {
    state.key.taken = true;
    state.hasKey = true;
    say(state, 'Brass key found — the gold gate will open.');
    emit(state, 'key');
  }
  for (const oil of state.oils) {
    if (!oil.taken && oil.x === cx && oil.y === cy) {
      oil.taken = true;
      state.oil = Math.min(100, state.oil + 38);
      say(state, 'Lamp oil refilled.');
      emit(state, 'oil');
    }
  }
  for (const shard of state.compasses) {
    if (!shard.taken && shard.x === cx && shard.y === cy) {
      shard.taken = true;
      state.shards++;
      say(state, 'Compass shard — press C or tap Compass.');
      emit(state, 'shard');
    }
  }
  if (cx === state.exit.x && cy === state.exit.y) {
    if (state.level.locked && !state.hasKey) {
      say(state, 'The gold gate is locked. Find the brass key.');
      emit(state, 'locked');
    } else {
      finishRun(state);
    }
  }
}

// 1–3 stars for a finished run: 3 needs par time and most of the atlas
// inked, 2 needs a time within 1.6× par, anything else that finishes is 1.
export function starRating(seconds, parSeconds, exploredPct) {
  if (seconds <= parSeconds && exploredPct >= 55) return 3;
  if (seconds <= parSeconds * 1.6) return 2;
  return 1;
}

function finishRun(state) {
  state.finished = true;
  const pct = exploredPercent(state);
  const stars = starRating(state.elapsed, state.parSeconds, pct);
  state.finishStats = {
    seconds: state.elapsed,
    parSeconds: state.parSeconds,
    steps: state.steps,
    parSteps: state.parSteps,
    explored: pct,
    stars,
  };
  for (let i = 0; i < 90; i++) {
    const angle = (i / 90) * Math.PI * 2;
    const speed = 1.5 + ((i * 37) % 10) / 4;
    state.particles.push({
      x: state.exit.x, y: state.exit.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 1.2,
      life: 1, hue: i % 3,
    });
  }
  emit(state, 'gate');
}

export function activateCompass(state) {
  if (state.shards <= 0 || state.finished) return false;
  state.shards--;
  state.compassPulse = 4.5;
  state.pulseAge = 0;
  emit(state, 'compass');
  return true;
}

// Route a click: through explored cells to the target, or to the explored
// frontier nearest the target when the target itself is still uncharted.
export function routeClick(state, tx, ty) {
  const { cx, cy } = state.player;
  const passable = (x, y) => isExplored(state, x, y);
  // Explored cells reachable from the player through explored cells only.
  // Lamp ink can bleed across a wall into an explored island no such path
  // reaches, so the frontier must be chosen inside this set: the reachable
  // cell nearest the target by maze distance, not the geometrically nearest
  // explored cell, which may sit on an island and strand the click.
  const reach = bfsDistances(state.maze, cx, cy, passable);
  let path = null;
  if (reach[cellIndex(state.maze, tx, ty)] >= 0) {
    path = bfsPath(state.maze, cx, cy, tx, ty, passable);
  }
  if (!path) {
    const toTarget = bfsDistances(state.maze, tx, ty);
    let best = null;
    let bestScore = Infinity;
    for (let y = 0; y < state.maze.height; y++) {
      for (let x = 0; x < state.maze.width; x++) {
        const idx = cellIndex(state.maze, x, y);
        if (reach[idx] < 0 || toTarget[idx] < 0) continue;
        const score = toTarget[idx] * 10000 + reach[idx];
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }
    if (best) path = bfsPath(state.maze, cx, cy, best.x, best.y, passable);
  }
  state.clickPath = path ?? [];
  return state.clickPath.length > 0;
}

function moveActor(actor, dt, speed) {
  if (!actor.moving) return true;
  const dx = actor.tx - actor.px;
  const dy = actor.ty - actor.py;
  const dist = Math.hypot(dx, dy);
  const travel = speed * dt;
  if (dist <= travel) {
    actor.px = actor.tx;
    actor.py = actor.ty;
    actor.cx = actor.tx;
    actor.cy = actor.ty;
    actor.moving = false;
    return true;
  }
  actor.px += (dx / dist) * travel;
  actor.py += (dy / dist) * travel;
  return false;
}

function beginStep(state, target, dir) {
  const p = state.player;
  p.tx = target.x;
  p.ty = target.y;
  p.moving = true;
  if (dir) p.facing = dir;
  state.started = true;
}

function updateShade(state, dt) {
  const shade = state.shade;
  if (!shade || state.finished) return;
  if (shade.stun > 0) {
    shade.stun -= dt;
    return;
  }
  if (!shade.moving) {
    if (shade.path.length === 0) {
      shade.path = bfsPath(state.maze, shade.cx, shade.cy, state.player.cx, state.player.cy) ?? [];
    }
    const next = shade.path.shift();
    if (next) {
      shade.tx = next.x;
      shade.ty = next.y;
      shade.moving = true;
    }
  }
  if (moveActor(shade, dt, SHADE_SPEED)) {
    shade.path = [];
  }
  const dx = shade.px - state.player.px;
  const dy = shade.py - state.player.py;
  if (dx * dx + dy * dy < 0.3) {
    // Caught: lose oil, fall back to the nearest safe junction, shade recoils.
    state.oil = Math.max(4, state.oil - 26);
    const safe = state.safeTrail[state.safeTrail.length - 1] ?? state.start;
    state.player.cx = safe.x;
    state.player.cy = safe.y;
    state.player.px = safe.x;
    state.player.py = safe.y;
    state.player.tx = safe.x;
    state.player.ty = safe.y;
    state.player.moving = false;
    state.clickPath = [];
    state.trail.push({ x: safe.x, y: safe.y });
    shade.stun = 2.4;
    shade.path = [];
    say(state, 'The shade touched you — oil spilled, back to safe ground.');
    emit(state, 'shade-hit');
  }
}

// Advance the simulation. `heldDir` is the currently held movement direction
// (or null); click routes yield to the keyboard the moment a key is held.
export function updateRun(state, dt, heldDir) {
  state.messageAge += dt;
  if (state.frozen) return;
  if (state.started && !state.finished) {
    state.elapsed += dt;
    state.oil = Math.max(0, state.oil - state.level.oilDrain * dt);
  }
  if (state.compassPulse > 0) {
    state.compassPulse -= dt;
    state.pulseAge += dt;
  }
  if (state.finished && state.gateOpen < 1) state.gateOpen = Math.min(1, state.gateOpen + dt * 0.8);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 2.2 * dt;
    p.life -= dt * 0.45;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  const player = state.player;
  if (!state.finished) {
    if (heldDir) state.clickPath = [];
    if (!player.moving) {
      if (heldDir) {
        player.facing = heldDir;
        const target = stepTarget(state, heldDir);
        if (target) beginStep(state, target, heldDir);
      } else if (state.clickPath.length > 0) {
        const next = state.clickPath.shift();
        const dir = DIRS.find((d) => player.cx + d.dx === next.x && player.cy + d.dy === next.y);
        if (dir && stepTarget(state, dir)) beginStep(state, next, dir);
        else state.clickPath = [];
      }
    }
    if (moveActor(player, dt, PLAYER_SPEED)) {
      if (player.cx === player.tx && player.cy === player.ty && state.started) {
        // Arrived this frame only if we were moving; guard with trail tail.
        const tail = state.trail[state.trail.length - 1];
        if (!tail || tail.x !== player.cx || tail.y !== player.cy) onEnterCell(state);
      }
    }
  }
  updateShade(state, dt);
}
