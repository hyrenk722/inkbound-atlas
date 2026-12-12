// Right-hand panel: title, run timer and step counter (large, readable at
// thumbnail size), lamp oil, key and shard status, buttons, and the
// end-of-run summary card.

import { exploredPercent } from './state.js';
import { drawMinimap } from './minimap.js';

export const PANEL_X = 880;
export const PANEL_W = 400;

const INK = '#22304f';
const INK_DARK = '#16213a';
const PAPER = '#f1e5cc';
const GOLD = '#e8a81c';
const CRIMSON = '#b3243c';

export const BUTTONS = [
  { id: 'compass', label: 'Compass', hint: 'C', x: 904, y: 630, w: 112, h: 40 },
  { id: 'restart', label: 'Restart', hint: 'R', x: 1024, y: 630, w: 112, h: 40 },
  { id: 'sound', label: 'Sound', hint: 'M', x: 1144, y: 630, w: 112, h: 40 },
  { id: 'next', label: 'Next level', hint: 'Enter', x: 300, y: 440, w: 280, h: 48 },
];

export function buttonAt(x, y, state) {
  for (const b of BUTTONS) {
    if (b.id === 'next' && !state.finished) continue;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  const whole = Math.floor(s);
  const tenth = Math.floor((s - whole) * 10);
  return `${String(m).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenth}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawButton(ctx, b, state, mouse) {
  const hover = mouse.x >= b.x && mouse.x <= b.x + b.w && mouse.y >= b.y && mouse.y <= b.y + b.h;
  let label = b.label;
  if (b.id === 'sound') label = state.muted ? 'Muted' : 'Sound on';
  if (b.id === 'compass') label = `Compass ×${state.shards}`;
  const disabled = b.id === 'compass' && state.shards <= 0;
  ctx.fillStyle = disabled ? '#d8cba9' : hover ? GOLD : INK;
  roundRect(ctx, b.x, b.y, b.w, b.h, 9);
  ctx.fill();
  ctx.fillStyle = disabled ? '#8a7c5c' : hover ? INK_DARK : '#f6eeda';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, b.x + b.w / 2, b.y + b.h / 2 - 6);
  ctx.font = '11px system-ui, sans-serif';
  ctx.globalAlpha = 0.75;
  ctx.fillText(b.hint, b.x + b.w / 2, b.y + b.h / 2 + 11);
  ctx.globalAlpha = 1;
}

export function drawPanel(ctx, state, mouse) {
  // Panel paper with a spine edge.
  ctx.fillStyle = PAPER;
  ctx.fillRect(PANEL_X, 0, PANEL_W, 720);
  ctx.fillStyle = INK;
  ctx.fillRect(PANEL_X, 0, 5, 720);
  ctx.fillStyle = 'rgba(34,48,79,0.08)';
  for (let y = 12; y < 720; y += 26) ctx.fillRect(PANEL_X + 18, y, PANEL_W - 36, 1);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK_DARK;
  ctx.font = 'bold 27px Georgia, "Times New Roman", serif';
  ctx.fillText('INKBOUND ATLAS', PANEL_X + 24, 42);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#5a4a2c';
  ctx.fillText('the maze that draws its own map', PANEL_X + 24, 66);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = INK;
  ctx.fillText(`LEVEL ${state.levelIndex + 1} OF 5 — ${state.level.name.toUpperCase()}`, PANEL_X + 24, 94);

  // Timer and steps, big enough to read at thumbnail size.
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a45';
  ctx.fillText('RUN TIME', PANEL_X + 24, 122);
  ctx.fillText('STEPS', PANEL_X + 216, 122);
  ctx.fillStyle = INK_DARK;
  ctx.font = 'bold 40px ui-monospace, "SF Mono", Menlo, monospace';
  ctx.fillText(formatTime(state.elapsed), PANEL_X + 22, 162);
  ctx.fillText(String(state.steps), PANEL_X + 232, 162);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a45';
  ctx.fillText(`par ${formatTime(state.parSeconds)}`, PANEL_X + 24, 182);
  ctx.fillText(`par ${state.parSteps} steps`, PANEL_X + 234, 182);

  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a45';
  ctx.fillText('ATLAS — INKED AS YOU WALK', PANEL_X + 24, 206);
  drawMinimap(ctx, state);

  // Explored percentage, large.
  ctx.fillStyle = INK_DARK;
  ctx.font = 'bold 34px ui-monospace, Menlo, monospace';
  ctx.fillText(`${exploredPercent(state)}%`, PANEL_X + 24, 540);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a45';
  ctx.fillText('EXPLORED', PANEL_X + 24, 558);

  // Lamp oil bar.
  const barX = PANEL_X + 150;
  const barW = 226;
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText('LAMP OIL', barX, 518);
  ctx.fillStyle = '#d8cba9';
  roundRect(ctx, barX, 526, barW, 16, 8);
  ctx.fill();
  const oilW = Math.max(0, (state.oil / 100) * barW);
  ctx.fillStyle = state.oil < 25 ? CRIMSON : '#c96a1e';
  if (oilW > 4) {
    roundRect(ctx, barX, 526, oilW, 16, 8);
    ctx.fill();
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  roundRect(ctx, barX, 526, barW, 16, 8);
  ctx.stroke();

  // Key + shard status chips.
  ctx.font = 'bold 14px system-ui, sans-serif';
  const keyText = !state.level.locked
    ? 'Gate: open'
    : state.hasKey
      ? 'Brass key: held'
      : 'Brass key: find it';
  ctx.fillStyle = state.hasKey || !state.level.locked ? '#2e6b34' : CRIMSON;
  ctx.fillText(keyText, PANEL_X + 24, 592);
  ctx.fillStyle = INK;
  ctx.fillText(`Compass shards: ${state.shards}`, PANEL_X + 216, 592);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#5a4a2c';
  const goalText = state.level.locked && !state.hasKey
    ? 'Goal: find the brass key, then reach the gold gate ★'
    : 'Goal: reach the gold gate ★';
  ctx.fillText(goalText, PANEL_X + 24, 614);

  for (const b of BUTTONS) {
    if (b.id === 'next') continue;
    drawButton(ctx, b, state, mouse);
  }

  // Status message + controls.
  ctx.textAlign = 'left';
  if (state.message && state.messageAge < 6) {
    ctx.font = 'italic 14px Georgia, serif';
    ctx.fillStyle = INK_DARK;
    ctx.fillText(state.message, PANEL_X + 24, 694);
  }
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#7a6a45';
  ctx.fillText('WASD / arrows move · click a cell to walk · C compass · R restart · M sound', PANEL_X + 24, 714);
}

export function drawSummaryCard(ctx, state, mouse) {
  if (!state.finished || !state.finishStats) return;
  const stats = state.finishStats;
  const x = 210;
  const y = 316;
  const w = 460;
  const h = 330;
  ctx.fillStyle = 'rgba(22,33,58,0.45)';
  ctx.fillRect(0, 0, 880, 720);
  ctx.fillStyle = '#fbf4e0';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(34,48,79,0.3)';
  ctx.lineWidth = 1;
  roundRect(ctx, x + 8, y + 8, w - 16, h - 16, 10);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = INK_DARK;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('RUN COMPLETE', x + w / 2, y + 52);
  ctx.font = 'italic 15px Georgia, serif';
  ctx.fillStyle = '#5a4a2c';
  ctx.fillText(`${state.level.name} — the atlas keeps your ink`, x + w / 2, y + 78);

  ctx.font = '40px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  const stars = '★★★'.slice(0, stats.stars) + '☆☆☆'.slice(0, 3 - stats.stars);
  ctx.fillText(stars, x + w / 2, y + 128);

  ctx.textAlign = 'left';
  ctx.font = 'bold 19px ui-monospace, Menlo, monospace';
  ctx.fillStyle = INK_DARK;
  const rows = [
    ['Time', `${formatTime(stats.seconds)}  (par ${formatTime(stats.parSeconds)})`],
    ['Steps', `${stats.steps}  (par ${stats.parSteps})`],
    ['Explored', `${stats.explored}% of the atlas`],
  ];
  rows.forEach(([label, value], i) => {
    const ry = y + 172 + i * 34;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillStyle = '#7a6a45';
    ctx.fillText(label.toUpperCase(), x + 52, ry);
    ctx.font = 'bold 19px ui-monospace, Menlo, monospace';
    ctx.fillStyle = INK_DARK;
    ctx.fillText(value, x + 168, ry);
  });

  const next = BUTTONS.find((b) => b.id === 'next');
  next.x = x + (w - next.w) / 2;
  next.y = y + h - 72;
  drawButton(ctx, next, state, mouse);
  ctx.textAlign = 'left';
}
