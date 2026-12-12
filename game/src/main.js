// Inkbound Atlas — entry point. Wires input, state, rendering, HUD and
// audio into the frame loop. Everything runs from static files, offline.

import { createRun, updateRun, activateCompass, routeClick, LEVELS } from './state.js';
import { createInput } from './input.js';
import { drawMaze, cameraFor, CELL, VIEW_W, VIEW_H } from './render.js';
import { drawPanel, drawSummaryCard, buttonAt } from './hud.js';
import { ensureAudio, playEvent, setMuted, isMuted } from './audio.js';
import { buildShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(window.location.search);
const shotParam = params.get('shot');
const shotMode = shotParam !== null;
if (shotMode) document.body.classList.add('shot');

let state = shotMode ? buildShot(Math.min(4, Math.max(1, Number(shotParam) || 1))) : createRun(0);

function restart() {
  if (shotMode) return;
  const muted = state.muted;
  state = createRun(state.levelIndex);
  state.muted = muted;
}

function nextLevel() {
  if (shotMode || !state.finished) return;
  const muted = state.muted;
  state = createRun((state.levelIndex + 1) % LEVELS.length);
  state.muted = muted;
}

function toggleMute() {
  state.muted = !state.muted;
  setMuted(state.muted);
}

function clickCell(px, py) {
  if (px < 0 || py < 0 || px >= VIEW_W || py >= VIEW_H) return;
  const cam = cameraFor(state);
  const cx = Math.floor(cam.x + px / CELL);
  const cy = Math.floor(cam.y + py / CELL);
  if (cx < 0 || cy < 0 || cx >= state.maze.width || cy >= state.maze.height) return;
  routeClick(state, cx, cy);
}

const input = createInput(canvas, {
  onFirstGesture: () => ensureAudio(),
  onRestart: restart,
  onToggleMute: toggleMute,
  onCompass: () => {
    if (!shotMode) activateCompass(state);
  },
  onNextLevel: nextLevel,
  onClick: (x, y) => {
    const button = buttonAt(x, y, state);
    if (button === 'compass') {
      if (!shotMode) activateCompass(state);
    } else if (button === 'restart') restart();
    else if (button === 'sound') toggleMute();
    else if (button === 'next') nextLevel();
    else if (!shotMode && !state.finished) clickCell(x, y);
  },
});

let lastTime = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastTime) / 1000);
  lastTime = nowMs;
  if (!shotMode) {
    updateRun(state, dt, input.heldDir);
    for (const kind of state.events.splice(0)) playEvent(kind);
  }
  const now = nowMs / 1000;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMaze(ctx, state, now);
  drawPanel(ctx, state, input.mouse);
  drawSummaryCard(ctx, state, input.mouse);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
