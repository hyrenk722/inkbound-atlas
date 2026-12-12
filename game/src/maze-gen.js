// Maze generation: recursive backtracker + braiding (extra loops), seeded RNG.
// Walls are a bitmask per cell: N=1, E=2, S=4, W=8 (bit set = wall present).

export const WALL_N = 1;
export const WALL_E = 2;
export const WALL_S = 4;
export const WALL_W = 8;

export const DIRS = [
  { dx: 0, dy: -1, wall: WALL_N, opposite: WALL_S, name: 'north' },
  { dx: 1, dy: 0, wall: WALL_E, opposite: WALL_W, name: 'east' },
  { dx: 0, dy: 1, wall: WALL_S, opposite: WALL_N, name: 'south' },
  { dx: -1, dy: 0, wall: WALL_W, opposite: WALL_E, name: 'west' },
];

// mulberry32: small deterministic PRNG, same seed -> same maze on every machine.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function cellIndex(maze, x, y) {
  return y * maze.width + x;
}

export function inBounds(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.width && y < maze.height;
}

export function hasWall(maze, x, y, dir) {
  return (maze.walls[cellIndex(maze, x, y)] & dir.wall) !== 0;
}

export function openNeighbors(maze, x, y) {
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (inBounds(maze, nx, ny) && !hasWall(maze, x, y, dir)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

export function wallCount(maze, x, y) {
  const w = maze.walls[cellIndex(maze, x, y)];
  return (w & WALL_N ? 1 : 0) + (w & WALL_E ? 1 : 0) + (w & WALL_S ? 1 : 0) + (w & WALL_W ? 1 : 0);
}

export function isDeadEnd(maze, x, y) {
  return wallCount(maze, x, y) === 3;
}

function removeWall(maze, x, y, dir) {
  maze.walls[cellIndex(maze, x, y)] &= ~dir.wall;
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (inBounds(maze, nx, ny)) maze.walls[cellIndex(maze, nx, ny)] &= ~dir.opposite;
}

// Recursive backtracker (iterative) carves a perfect maze, then braiding knocks
// down a share of dead-end walls so wrong turns loop back instead of always
// ending in a cul-de-sac — dead ends that remain are where pickups hide.
export function generateMaze(width, height, seed, braidShare) {
  const maze = { width, height, walls: new Uint8Array(width * height).fill(15) };
  const rand = mulberry32(seed);
  const visited = new Uint8Array(width * height);
  const stack = [{ x: 0, y: 0 }];
  visited[0] = 1;
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((dir) => {
      const nx = cur.x + dir.dx;
      const ny = cur.y + dir.dy;
      return inBounds(maze, nx, ny) && !visited[cellIndex(maze, nx, ny)];
    });
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[Math.floor(rand() * options.length)];
    removeWall(maze, cur.x, cur.y, dir);
    const nx = cur.x + dir.dx;
    const ny = cur.y + dir.dy;
    visited[cellIndex(maze, nx, ny)] = 1;
    stack.push({ x: nx, y: ny });
  }

  const deadEnds = [];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isDeadEnd(maze, x, y)) deadEnds.push({ x, y });
    }
  }
  for (const cell of deadEnds) {
    if (rand() >= braidShare) continue;
    const closed = DIRS.filter((dir) => {
      const nx = cell.x + dir.dx;
      const ny = cell.y + dir.dy;
      return inBounds(maze, nx, ny) && hasWall(maze, cell.x, cell.y, dir);
    });
    if (closed.length > 0) removeWall(maze, cell.x, cell.y, closed[Math.floor(rand() * closed.length)]);
  }
  return maze;
}
