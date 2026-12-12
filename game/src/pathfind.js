// Breadth-first search over maze cells. `passable(x, y)` decides which cells a
// search may enter (explored-only routing for clicks, everything for the shade).

import { cellIndex, openNeighbors } from './maze-gen.js';

// Full BFS distance field from (sx, sy). Unreachable cells stay at -1.
export function bfsDistances(maze, sx, sy, passable) {
  const dist = new Int32Array(maze.width * maze.height).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(maze, sx, sy)] = 0;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const d = dist[cellIndex(maze, cur.x, cur.y)];
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const idx = cellIndex(maze, n.x, n.y);
      if (dist[idx] !== -1) continue;
      if (passable && !passable(n.x, n.y)) continue;
      dist[idx] = d + 1;
      queue.push({ x: n.x, y: n.y });
    }
  }
  return dist;
}

// Shortest path from (sx, sy) to (tx, ty) as a list of cells excluding the
// start, including the target. Returns null when unreachable.
export function bfsPath(maze, sx, sy, tx, ty, passable) {
  if (sx === tx && sy === ty) return [];
  const prev = new Int32Array(maze.width * maze.height).fill(-2);
  const queue = [{ x: sx, y: sy }];
  prev[cellIndex(maze, sx, sy)] = -1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const idx = cellIndex(maze, n.x, n.y);
      if (prev[idx] !== -2) continue;
      if (passable && !passable(n.x, n.y)) continue;
      prev[idx] = cellIndex(maze, cur.x, cur.y);
      if (n.x === tx && n.y === ty) {
        const path = [];
        let at = idx;
        while (at !== -1) {
          path.push({ x: at % maze.width, y: Math.floor(at / maze.width) });
          at = prev[at];
        }
        path.reverse();
        path.shift();
        return path;
      }
      queue.push({ x: n.x, y: n.y });
    }
  }
  return null;
}

// The reachable cell with the greatest BFS distance — where the exit gate goes.
export function farthestCell(maze, dist) {
  let best = { x: 0, y: 0, dist: 0 };
  for (let y = 0; y < maze.height; y++) {
    for (let x = 0; x < maze.width; x++) {
      const d = dist[cellIndex(maze, x, y)];
      if (d > best.dist) best = { x, y, dist: d };
    }
  }
  return best;
}

// Nearest cell (by BFS through `passable`) satisfying `wanted`, or null.
export function nearestCell(maze, sx, sy, passable, wanted) {
  const seen = new Uint8Array(maze.width * maze.height);
  const queue = [{ x: sx, y: sy }];
  seen[cellIndex(maze, sx, sy)] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (wanted(cur.x, cur.y)) return cur;
    for (const n of openNeighbors(maze, cur.x, cur.y)) {
      const idx = cellIndex(maze, n.x, n.y);
      if (seen[idx]) continue;
      if (passable && !passable(n.x, n.y)) continue;
      seen[idx] = 1;
      queue.push({ x: n.x, y: n.y });
    }
  }
  return null;
}
