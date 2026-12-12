// Inkbound Atlas — make.fun entry program (v2).
//
// Hands the game in: copies game/ and screenshots/ from beside this file to
// the output directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and
// writes dossier.json with the vendored make.fun library.
//
// v2 improvements over v1:
//  - Preflight: every file the entry needs is checked up front, and ALL
//    problems are reported in one pass (missing index.html, missing module,
//    screenshot count/size/name/type) instead of failing one at a time.
//  - Deterministic copy: files are copied in sorted path order by an
//    explicit walk, so the output tree is identical on every run.
//  - Clear errors: each refusal names the file, what was measured, and the
//    cap it broke; nothing is written when preflight fails.
//
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Every file this entry is built from. If one is missing the entry is broken
// before the dossier caps even matter, so preflight names it directly.
const REQUIRED_GAME_FILES = [
  'index.html',
  'style.css',
  'src/main.js',
  'src/maze-gen.js',
  'src/pathfind.js',
  'src/state.js',
  'src/input.js',
  'src/render.js',
  'src/minimap.js',
  'src/hud.js',
  'src/audio.js',
  'src/shots.js',
];

function listFilesSorted(root: string): string[] {
  const found: string[] = [];
  const walk = (dir: string) => {
    const entries = readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(root, full));
    }
  };
  walk(root);
  return found.sort();
}

function preflight(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  const shotsDir = join(here, 'screenshots');

  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    problems.push('game/ is missing (the static game directory, index.html at its root)');
    return problems;
  }
  for (const rel of REQUIRED_GAME_FILES) {
    if (!existsSync(join(gameDir, rel))) problems.push(`game/${rel} is missing (required by this entry)`);
  }

  const gameFiles = listFilesSorted(gameDir);
  if (gameFiles.length > (caps.game_max_files ?? Infinity)) {
    problems.push(`game/ holds ${gameFiles.length} files (max ${caps.game_max_files})`);
  }
  let gameBytes = 0;
  for (const rel of gameFiles) {
    gameBytes += lstatSync(join(gameDir, rel)).size;
    const pathBytes = Buffer.byteLength(rel);
    if (pathBytes > (caps.game_path_max_bytes ?? Infinity)) {
      problems.push(`game/${rel} is a path of ${pathBytes} bytes (max ${caps.game_path_max_bytes})`);
    }
  }
  if (gameBytes > (caps.game_max_bytes ?? Infinity)) {
    problems.push(`game/ files come to ${gameBytes} bytes (max ${caps.game_max_bytes})`);
  }

  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    problems.push('screenshots/ is missing (holds 3-4 PNG/JPEG shots, first by name is the cover)');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  const maxShots = caps.screenshots?.max ?? 4;
  const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
  if (shots.length === 0) problems.push('screenshots/ holds no image (first by name is the cover)');
  if (shots.length > maxShots) problems.push(`screenshots/ holds ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const full = join(shotsDir, name);
    const bytes = lstatSync(full).size;
    if (bytes > maxShotBytes) problems.push(`screenshots/${name} is ${bytes} bytes (max ${maxShotBytes})`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      problems.push(`screenshots/${name}: names are letters, digits and . _ -, 1-128 chars, not starting with . or -`);
    }
    const head = readFileSync(full).subarray(0, 8);
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither PNG nor JPEG`);
  }
  return problems;
}

function copyTreeSorted(srcRoot: string, dstRoot: string): number {
  const files = listFilesSorted(srcRoot);
  for (const rel of files) {
    const dst = join(dstRoot, rel);
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(join(srcRoot, rel), dst);
  }
  return files.length;
}

const problems = preflight();
if (problems.length > 0) {
  console.error(`main.ts: entry not handed in — ${problems.length} problem(s) found before copying:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  const gameCount = copyTreeSorted(join(here, 'game'), join(out, 'game'));
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  const shotCount = copyTreeSorted(join(here, 'screenshots'), join(out, 'screenshots'));
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log(`dossier.json written (${gameCount} game files, ${shotCount} screenshots copied to ${out})`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: buildDossier refused this entry: ${err.message}`);
      console.error('Preflight found no problem, so re-check the caps above against the dossier rules.');
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
