// Synthesized sound effects with WebAudio — no audio files, no network.
// The context starts on the first user gesture; M toggles mute.

let ctx = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type, gainPeak, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noiseBurst(dur, gainPeak, filterFreq) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(gainPeak, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

export function playEvent(kind) {
  if (!ctx || muted) return;
  switch (kind) {
    case 'step':
      noiseBurst(0.05, 0.05, 900);
      break;
    case 'key':
      tone(880, 0.14, 'triangle', 0.12);
      tone(1318, 0.22, 'triangle', 0.1);
      break;
    case 'oil':
      tone(392, 0.16, 'sine', 0.1, 523);
      break;
    case 'shard':
      tone(1046, 0.12, 'sine', 0.09);
      tone(1568, 0.18, 'sine', 0.07);
      break;
    case 'compass':
      tone(523, 0.5, 'sine', 0.08, 1046);
      break;
    case 'locked':
      tone(196, 0.18, 'square', 0.05);
      tone(147, 0.24, 'square', 0.05);
      break;
    case 'shade-hit':
      tone(110, 0.4, 'sawtooth', 0.1, 55);
      noiseBurst(0.3, 0.08, 500);
      break;
    case 'gate':
      tone(523, 0.3, 'triangle', 0.11);
      tone(659, 0.3, 'triangle', 0.11);
      tone(784, 0.5, 'triangle', 0.12);
      tone(1046, 0.7, 'triangle', 0.1);
      break;
    default:
      break;
  }
}
