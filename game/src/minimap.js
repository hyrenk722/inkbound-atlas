// The atlas panel map: explored cells are inked in as the lamp touches them,
// uncharted paper stays blank. The gold star marks the exit gate.

import { DIRS, hasWall } from './maze-gen.js';
import { exploredPercent, isExplored } from './state.js';

export const MAP_X = 904;
export const MAP_Y = 216;
export const MAP_W = 352;
export const MAP_H = 282;

const INK = '#22304f';
const PAPER = '#efe3c8';
const GOLD = '#e8a81c';
const CRIMSON = '#b3243c';

export function drawMinimap(ctx, state) {
  const maze = state.maze;
  const cellW = MAP_W / maze.width;
  const cellH = MAP_H / maze.height;
  const cell = Math.min(cellW, cellH);
  const mapW = cell * maze.width;
  const mapH = cell * maze.height;
  const ox = MAP_X + (MAP_W - mapW) / 2;
  const oy = MAP_Y + (MAP_H - mapH) / 2;

  // Paper card with a stitched border.
  ctx.fillStyle = PAPER;
  ctx.fillRect(MAP_X - 6, MAP_Y - 6, MAP_W + 12, MAP_H + 12);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.strokeRect(MAP_X - 6, MAP_Y - 6, MAP_W + 12, MAP_H + 12);
  ctx.strokeStyle = 'rgba(34,48,79,0.35)';
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 4]);
  ctx.strokeRect(MAP_X - 1, MAP_Y - 1, MAP_W + 2, MAP_H + 2);
  ctx.setLineDash([]);

  // Faint survey dots on uncharted paper.
  ctx.fillStyle = 'rgba(34,48,79,0.14)';
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (isExplored(state, x, y)) continue;
      ctx.fillRect(ox + x * cell + cell / 2 - 1, oy + y * cell + cell / 2 - 1, 2, 2);
    }
  }

  // Inked corridors: explored cells get a warm wash, then their walls.
  ctx.fillStyle = '#fbf4e0';
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!isExplored(state, x, y)) continue;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    }
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.2, cell * 0.16);
  ctx.beginPath();
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      if (!isExplored(state, x, y)) continue;
      const px = ox + x * cell;
      const py = oy + y * cell;
      for (const dir of DIRS) {
        if (!hasWall(maze, x, y, dir)) continue;
        if (dir.name === 'north') {
          ctx.moveTo(px, py);
          ctx.lineTo(px + cell, py);
        } else if (dir.name === 'west') {
          ctx.moveTo(px, py);
          ctx.lineTo(px, py + cell);
        } else if (dir.name === 'east' && x === maze.width - 1) {
          ctx.moveTo(px + cell, py);
          ctx.lineTo(px + cell, py + cell);
        } else if (dir.name === 'south' && y === maze.height - 1) {
          ctx.moveTo(px, py + cell);
          ctx.lineTo(px + cell, py + cell);
        }
      }
    }
  }
  ctx.stroke();

  // Walked thread on the map.
  if (state.trail.length > 1) {
    ctx.strokeStyle = 'rgba(179,36,60,0.75)';
    ctx.lineWidth = Math.max(1.4, cell * 0.2);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    state.trail.forEach((c, i) => {
      const px = ox + c.x * cell + cell / 2;
      const py = oy + c.y * cell + cell / 2;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }

  // Key marker once its cell is charted.
  if (state.key && !state.key.taken && isExplored(state, state.key.x, state.key.y)) {
    ctx.fillStyle = '#b07d10';
    ctx.beginPath();
    ctx.arc(ox + state.key.x * cell + cell / 2, oy + state.key.y * cell + cell / 2, Math.max(2.6, cell * 0.26), 0, Math.PI * 2);
    ctx.fill();
  }

  // Shade marker once charted.
  if (state.shade && isExplored(state, state.shade.cx, state.shade.cy)) {
    ctx.fillStyle = '#10142a';
    ctx.beginPath();
    ctx.arc(ox + state.shade.px * cell + cell / 2, oy + state.shade.py * cell + cell / 2, Math.max(2.8, cell * 0.3), 0, Math.PI * 2);
    ctx.fill();
  }

  // Exit star — always charted, it is the destination the atlas points to.
  const ex = ox + state.exit.x * cell + cell / 2;
  const ey = oy + state.exit.y * cell + cell / 2;
  const r = Math.max(5, cell * 0.52);
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = ex + Math.cos(a) * rad;
    const py = ey + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = GOLD;
  ctx.fill();
  ctx.strokeStyle = '#9a6a0d';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Player marker.
  ctx.fillStyle = CRIMSON;
  ctx.beginPath();
  ctx.arc(ox + state.player.px * cell + cell / 2, oy + state.player.py * cell + cell / 2, Math.max(3, cell * 0.32), 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff6dd';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  return { explored: exploredPercent(state) };
}
