// Keyboard + mouse input. Tracks the most recently pressed movement key so
// holding a direction walks continuously and turning feels immediate.

import { DIRS } from './maze-gen.js';

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function createInput(canvas, handlers) {
  const held = []; // stack of direction objects, last = most recent
  const input = {
    heldDir: null,
    mouse: { x: 0, y: 0, down: false },
  };

  function refreshHeld() {
    input.heldDir = held.length > 0 ? held[held.length - 1] : null;
  }

  window.addEventListener('keydown', (e) => {
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      const dir = KEY_DIRS[e.code];
      const at = held.indexOf(dir);
      if (at !== -1) held.splice(at, 1);
      held.push(dir);
      refreshHeld();
      handlers.onFirstGesture();
    } else if (e.code === 'KeyR') {
      handlers.onRestart();
    } else if (e.code === 'KeyM') {
      handlers.onToggleMute();
    } else if (e.code === 'KeyC' || e.code === 'Space') {
      e.preventDefault();
      handlers.onCompass();
    } else if (e.code === 'Enter' || e.code === 'KeyN') {
      handlers.onNextLevel();
    }
  });

  window.addEventListener('keyup', (e) => {
    const dir = KEY_DIRS[e.code];
    if (!dir) return;
    const at = held.indexOf(dir);
    if (at !== -1) held.splice(at, 1);
    refreshHeld();
  });

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousemove', (e) => {
    const pos = canvasPos(e);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
  });

  canvas.addEventListener('mousedown', (e) => {
    const pos = canvasPos(e);
    input.mouse.x = pos.x;
    input.mouse.y = pos.y;
    input.mouse.down = true;
    handlers.onFirstGesture();
    handlers.onClick(pos.x, pos.y);
  });

  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });

  return input;
}
