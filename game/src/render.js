// Maze viewport rendering: ink-on-paper atlas look, lamp fog, the crimson
// thread, gold exit gate with its light pillar, pickups, shade, and effects.

import { DIRS, hasWall, cellIndex } from './maze-gen.js';
import { deadEndAhead, isExplored, lampRadiusCells } from './state.js';

export const VIEW_W = 880;
export const VIEW_H = 720;
export const CELL = 56;

const INK = '#22304f';
const INK_DARK = '#16213a';
const PAPER = '#f6eeda';
const GOLD = '#e8a81c';
const GOLD_LIGHT = '#ffd95e';
const CRIMSON = '#b3243c';

function cellTint(x, y) {
  const h = ((x * 73856093) ^ (y * 19349663)) % 5;
  return ['#f6eeda', '#f3e8d2', '#f8efdc', '#f1e5cc', '#f5ebd6'][Math.abs(h)];
}

// Camera in cell units, centered on the player, clamped to the maze.
export function cameraFor(state) {
  const viewCellsX = VIEW_W / CELL;
  const viewCellsY = VIEW_H / CELL;
  const maxX = Math.max(0, state.maze.width - viewCellsX);
  const maxY = Math.max(0, state.maze.height - viewCellsY);
  return {
    x: Math.min(maxX, Math.max(0, state.player.px + 0.5 - viewCellsX / 2)),
    y: Math.min(maxY, Math.max(0, state.player.py + 0.5 - viewCellsY / 2)),
  };
}

function toPx(cam, cx, cy) {
  return { x: (cx - cam.x) * CELL, y: (cy - cam.y) * CELL };
}

function drawStar(ctx, x, y, r, fill) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = x + Math.cos(a) * rad;
    const py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function drawKeyIcon(ctx, x, y, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.arc(x - s * 0.3, y, s * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - s * 0.02, y);
  ctx.lineTo(x + s * 0.55, y);
  ctx.moveTo(x + s * 0.38, y);
  ctx.lineTo(x + s * 0.38, y + s * 0.26);
  ctx.moveTo(x + s * 0.55, y);
  ctx.lineTo(x + s * 0.55, y + s * 0.34);
  ctx.stroke();
}

function drawFlaskIcon(ctx, x, y, s) {
  ctx.fillStyle = '#c96a1e';
  ctx.beginPath();
  ctx.moveTo(x - s * 0.12, y - s * 0.5);
  ctx.lineTo(x + s * 0.12, y - s * 0.5);
  ctx.lineTo(x + s * 0.16, y - s * 0.18);
  ctx.quadraticCurveTo(x + s * 0.42, y + s * 0.05, x + s * 0.34, y + s * 0.32);
  ctx.quadraticCurveTo(x + s * 0.28, y + s * 0.52, x, y + s * 0.52);
  ctx.quadraticCurveTo(x - s * 0.28, y + s * 0.52, x - s * 0.34, y + s * 0.32);
  ctx.quadraticCurveTo(x - s * 0.42, y + s * 0.05, x - s * 0.16, y - s * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,150,0.85)';
  ctx.beginPath();
  ctx.ellipse(x, y + s * 0.28, s * 0.2, s * 0.14, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawShardIcon(ctx, x, y, s) {
  ctx.fillStyle = '#1f8a8c';
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.55);
  ctx.lineTo(x + s * 0.34, y);
  ctx.lineTo(x, y + s * 0.55);
  ctx.lineTo(x - s * 0.34, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.55);
  ctx.lineTo(x + s * 0.34, y);
  ctx.lineTo(x, y);
  ctx.closePath();
  ctx.fill();
}

function drawExitGate(ctx, state, cam, now) {
  const p = toPx(cam, state.exit.x, state.exit.y);
  const cx = p.x + CELL / 2;
  const cy = p.y + CELL / 2;
  const locked = state.level.locked && !state.hasKey && !state.finished;

  // Light pillar rising from the gate.
  const beamH = CELL * 3.2;
  const grad = ctx.createLinearGradient(0, cy - beamH, 0, cy);
  grad.addColorStop(0, 'rgba(255,217,94,0)');
  grad.addColorStop(1, 'rgba(255,217,94,0.5)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - CELL * 0.16, cy);
  ctx.lineTo(cx - CELL * 0.42, cy - beamH);
  ctx.lineTo(cx + CELL * 0.42, cy - beamH);
  ctx.lineTo(cx + CELL * 0.16, cy);
  ctx.closePath();
  ctx.fill();

  // Pulsing ring.
  const pulse = 0.5 + 0.5 * Math.sin(now * 2.4);
  ctx.strokeStyle = `rgba(232,168,28,${0.35 + pulse * 0.3})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, CELL * (0.34 + pulse * 0.05), 0, Math.PI * 2);
  ctx.stroke();

  // Gate doors slide apart as it opens.
  const open = state.gateOpen;
  ctx.fillStyle = GOLD;
  const doorW = CELL * 0.3;
  ctx.fillRect(cx - doorW - open * CELL * 0.22, cy - CELL * 0.34, doorW, CELL * 0.68);
  ctx.fillRect(cx + open * CELL * 0.22, cy - CELL * 0.34, doorW, CELL * 0.68);
  ctx.strokeStyle = '#9a6a0d';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - doorW - open * CELL * 0.22, cy - CELL * 0.34, doorW, CELL * 0.68);
  ctx.strokeRect(cx + open * CELL * 0.22, cy - CELL * 0.34, doorW, CELL * 0.68);

  drawStar(ctx, cx, cy - CELL * 0.02, CELL * 0.21, GOLD_LIGHT);
  ctx.strokeStyle = '#9a6a0d';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy - CELL * 0.02, CELL * 0.21, 0, Math.PI * 2);
  ctx.stroke();

  if (locked) {
    ctx.fillStyle = INK_DARK;
    ctx.fillRect(cx - 7, cy + CELL * 0.16, 14, 11);
    ctx.strokeStyle = INK_DARK;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy + CELL * 0.16, 5.5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = GOLD_LIGHT;
    ctx.beginPath();
    ctx.arc(cx, cy + CELL * 0.16 + 5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShade(ctx, state, cam, now) {
  const shade = state.shade;
  if (!shade) return;
  const p = toPx(cam, shade.px, shade.py);
  const cx = p.x + CELL / 2;
  const cy = p.y + CELL / 2 + Math.sin(now * 3.1) * 2;
  // Smoky trail.
  for (let i = 3; i >= 1; i--) {
    ctx.fillStyle = `rgba(22,26,48,${0.1 * i})`;
    ctx.beginPath();
    ctx.arc(cx - i * 7, cy + i * 3, CELL * 0.3 - i * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const grad = ctx.createRadialGradient(cx, cy - 4, 4, cx, cy, CELL * 0.42);
  grad.addColorStop(0, '#3a4066');
  grad.addColorStop(1, '#10142a');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, CELL * 0.34, 0, Math.PI * 2);
  ctx.fill();
  // Pale eyes track the player.
  const dx = state.player.px - shade.px;
  const dy = state.player.py - shade.py;
  const len = Math.hypot(dx, dy) || 1;
  const ex = (dx / len) * 3;
  const ey = (dy / len) * 3;
  ctx.fillStyle = '#dfe6ff';
  ctx.beginPath();
  ctx.arc(cx - 7 + ex, cy - 3 + ey, 3.4, 0, Math.PI * 2);
  ctx.arc(cx + 7 + ex, cy - 3 + ey, 3.4, 0, Math.PI * 2);
  ctx.fill();
  if (shade.stun > 0) {
    ctx.strokeStyle = 'rgba(223,230,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy - CELL * 0.3, 8, now * 4, now * 4 + Math.PI * 1.4);
    ctx.stroke();
  }
}

export function drawMaze(ctx, state, now) {
  const cam = cameraFor(state);
  const maze = state.maze;
  const warn = !state.finished && deadEndAhead(state);
  const flicker = warn ? Math.sin(now * 31) * 0.35 + Math.sin(now * 47) * 0.2 : 0;
  const radius = Math.max(1.4, lampRadiusCells(state) + flicker);

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, VIEW_W, VIEW_H);
  ctx.clip();

  // Margin beyond the maze: deep ink.
  ctx.fillStyle = INK_DARK;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  const x0 = Math.max(0, Math.floor(cam.x) - 1);
  const y0 = Math.max(0, Math.floor(cam.y) - 1);
  const x1 = Math.min(maze.width - 1, Math.ceil(cam.x + VIEW_W / CELL) + 1);
  const y1 = Math.min(maze.height - 1, Math.ceil(cam.y + VIEW_H / CELL) + 1);

  // Floors.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = toPx(cam, x, y);
      ctx.fillStyle = cellTint(x, y);
      ctx.fillRect(p.x, p.y, CELL, CELL);
    }
  }

  // Start marker.
  {
    const p = toPx(cam, state.start.x, state.start.y);
    ctx.strokeStyle = 'rgba(34,48,79,0.4)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x + CELL / 2, p.y + CELL / 2, CELL * 0.22, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crimson thread along the walked trail.
  if (state.trail.length > 1) {
    ctx.strokeStyle = CRIMSON;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = 'rgba(179,36,60,0.45)';
    ctx.shadowBlur = 5;
    ctx.beginPath();
    state.trail.forEach((c, i) => {
      const p = toPx(cam, c.x, c.y);
      const px = p.x + CELL / 2;
      const py = p.y + CELL / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    const pp = toPx(cam, state.player.px, state.player.py);
    ctx.lineTo(pp.x + CELL / 2, pp.y + CELL / 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // Pickups (bobbing gently).
  const bob = Math.sin(now * 2.6) * 3;
  if (state.key && !state.key.taken) {
    const p = toPx(cam, state.key.x, state.key.y);
    drawKeyIcon(ctx, p.x + CELL / 2, p.y + CELL / 2 + bob, 30, '#b07d10');
  }
  for (const oil of state.oils) {
    if (oil.taken) continue;
    const p = toPx(cam, oil.x, oil.y);
    drawFlaskIcon(ctx, p.x + CELL / 2, p.y + CELL / 2 + bob * 0.6, 26);
  }
  for (const shard of state.compasses) {
    if (shard.taken) continue;
    const p = toPx(cam, shard.x, shard.y);
    drawShardIcon(ctx, p.x + CELL / 2, p.y + CELL / 2 - bob * 0.6, 24);
  }

  drawExitGate(ctx, state, cam, now);

  // Walls: shadow pass, body pass, highlight pass for depth.
  const drawWalls = (offsetX, offsetY, style, width) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const p = toPx(cam, x, y);
        for (const dir of DIRS) {
          if (!hasWall(maze, x, y, dir)) continue;
          if (dir.name === 'north') {
            ctx.moveTo(p.x + offsetX, p.y + offsetY);
            ctx.lineTo(p.x + CELL + offsetX, p.y + offsetY);
          } else if (dir.name === 'west') {
            ctx.moveTo(p.x + offsetX, p.y + offsetY);
            ctx.lineTo(p.x + offsetX, p.y + CELL + offsetY);
          } else if (dir.name === 'east' && x === maze.width - 1) {
            ctx.moveTo(p.x + CELL + offsetX, p.y + offsetY);
            ctx.lineTo(p.x + CELL + offsetX, p.y + CELL + offsetY);
          } else if (dir.name === 'south' && y === maze.height - 1) {
            ctx.moveTo(p.x + offsetX, p.y + CELL + offsetY);
            ctx.lineTo(p.x + CELL + offsetX, p.y + CELL + offsetY);
          }
        }
      }
    }
    ctx.stroke();
  };
  drawWalls(3, 4, 'rgba(22,33,58,0.28)', 7);
  drawWalls(0, 0, INK, 7);
  drawWalls(-1, -1, 'rgba(140,165,215,0.35)', 2);

  // Corner posts where walls meet.
  ctx.fillStyle = INK;
  for (let y = y0; y <= y1 + 1; y++) {
    for (let x = x0; x <= x1 + 1; x++) {
      const p = toPx(cam, x, y);
      ctx.fillRect(p.x - 3.5, p.y - 3.5, 7, 7);
    }
  }

  drawShade(ctx, state, cam, now);

  const pp = toPx(cam, state.player.px, state.player.py);
  const pcx = pp.x + CELL / 2;
  const pcy = pp.y + CELL / 2;
  const f = state.player.facing;

  // Cold-draft warning wisps drifting into a dead end ahead.
  if (warn) {
    const tx = state.player.cx + f.dx;
    const ty = state.player.cy + f.dy;
    const tp = toPx(cam, tx, ty);
    ctx.strokeStyle = 'rgba(170,200,235,0.55)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const phase = (now * 1.6 + i * 0.33) % 1;
      const wx = pcx + (tp.x + CELL / 2 - pcx) * phase;
      const wy = pcy + (tp.y + CELL / 2 - pcy) * phase + Math.sin(now * 5 + i * 2) * 4;
      ctx.beginPath();
      ctx.arc(wx, wy, 5 + phase * 5, Math.PI * 0.2, Math.PI * 1.3);
      ctx.stroke();
    }
  }

  // Finish particles.
  for (const p of state.particles) {
    const sp = toPx(cam, p.x, p.y);
    ctx.fillStyle = ['#ffd95e', '#e8a81c', '#fff3c4'][p.hue];
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath();
    ctx.arc(sp.x + CELL / 2, sp.y + CELL / 2, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Fog: per-cell darkness from lamp distance; explored cells stay readable.
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = x - state.player.px;
      const dy = y - state.player.py;
      const dist = Math.hypot(dx, dy);
      const explored = isExplored(state, x, y);
      let alpha;
      if (dist <= radius * 0.62) alpha = 0;
      else if (dist >= radius * 1.25) alpha = explored ? 0.58 : 0.965;
      else {
        const t = (dist - radius * 0.62) / (radius * 0.63);
        alpha = t * (explored ? 0.58 : 0.965);
      }
      if (alpha <= 0.01) continue;
      const p = toPx(cam, x, y);
      ctx.fillStyle = `rgba(18,24,48,${alpha})`;
      ctx.fillRect(p.x - 1, p.y - 1, CELL + 2, CELL + 2);
    }
  }

  // Lamp glow, player and compass guidance sit above the fog so the
  // lamp-bearer and the gold beam read instantly, even at thumbnail size.
  const glow = ctx.createRadialGradient(pcx, pcy, 2, pcx, pcy, radius * CELL);
  glow.addColorStop(0, 'rgba(255,230,160,0.30)');
  glow.addColorStop(0.55, 'rgba(255,214,120,0.10)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(pcx - radius * CELL, pcy - radius * CELL, radius * CELL * 2, radius * CELL * 2);

  if (state.compassPulse > 0) {
    const ep = toPx(cam, state.exit.x, state.exit.y);
    const ex = ep.x + CELL / 2;
    const ey = ep.y + CELL / 2;
    const angle = Math.atan2(ey - pcy, ex - pcx);
    ctx.strokeStyle = 'rgba(232,168,28,0.9)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(pcx + Math.cos(angle) * 18, pcy + Math.sin(angle) * 18);
    ctx.lineTo(pcx + Math.cos(angle) * CELL * 2.6, pcy + Math.sin(angle) * CELL * 2.6);
    ctx.stroke();
    const tipX = pcx + Math.cos(angle) * CELL * 2.85;
    const tipY = pcy + Math.sin(angle) * CELL * 2.85;
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - Math.cos(angle - 0.42) * 16, tipY - Math.sin(angle - 0.42) * 16);
    ctx.lineTo(tipX - Math.cos(angle + 0.42) * 16, tipY - Math.sin(angle + 0.42) * 16);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      const ringR = ((state.pulseAge * 2.2 + i * 0.33) % 1) * CELL * 3.4;
      ctx.strokeStyle = `rgba(64,190,195,${0.75 * (1 - ringR / (CELL * 3.4))})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(pcx, pcy, ringR, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  ctx.fillStyle = '#fff6dd';
  ctx.beginPath();
  ctx.arc(pcx, pcy, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,246,221,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(pcx, pcy, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = CRIMSON;
  ctx.beginPath();
  ctx.arc(pcx + f.dx * 14, pcy + f.dy * 14, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // The gate's star glimmers through fog so the goal is always findable.
  {
    const ep = toPx(cam, state.exit.x, state.exit.y);
    const ex = ep.x + CELL / 2;
    const ey = ep.y + CELL / 2;
    if (ex > -CELL && ex < VIEW_W + CELL && ey > -CELL && ey < VIEW_H + CELL) {
      drawStar(ctx, ex, ey, 11 + Math.sin(now * 2.4) * 1.6, GOLD_LIGHT);
    }
  }

  ctx.restore();
}
