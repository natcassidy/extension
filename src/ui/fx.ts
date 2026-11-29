// Juice: pixel bursts, chiptune blips and speech. All optional, all local.
import { PALETTE } from '../sprites/palette.ts';

/**
 * Reduced motion: the Motion setting (set on <html data-motion>) wins;
 * "system" follows prefers-reduced-motion.
 */
export function reducedMotion(): boolean {
  const pref = typeof document !== 'undefined' ? document.documentElement.dataset.motion : undefined;
  if (pref === 'reduce') return true;
  if (pref === 'full') return false;
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// ---------- Pixel burst ----------

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  colour: string;
  size: number;
}

let layer: HTMLCanvasElement | null = null;
let particles: Particle[] = [];
let frame = 0;

function ensureLayer(): CanvasRenderingContext2D | null {
  if (!layer) {
    layer = document.createElement('canvas');
    layer.className = 'burst-layer';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);
  }
  if (layer.width !== innerWidth || layer.height !== innerHeight) {
    layer.width = innerWidth;
    layer.height = innerHeight;
  }
  return layer.getContext('2d');
}

const WIN_COLOURS = [PALETTE.yellow, PALETTE.green, PALETTE.orange, PALETTE.pink, PALETTE.sky, PALETTE.cream];

/** Throws a burst of square pixels out from (x, y) in page coordinates. */
export function pixelBurst(x: number, y: number, colours: readonly string[] = WIN_COLOURS): void {
  const ctx = ensureLayer();
  if (!ctx) return;
  const count = reducedMotion() ? 8 : 28;
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = reducedMotion() ? 1.5 : 4 + Math.random() * 5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      colour: colours[i % colours.length]!,
      size: Math.random() < 0.3 ? 12 : 8,
    });
  }
  frame = 0;
  requestAnimationFrame(tick);
}

function tick(): void {
  const ctx = layer?.getContext('2d');
  if (!ctx || !layer) return;
  ctx.clearRect(0, 0, layer.width, layer.height);
  frame += 1;
  for (const p of particles) {
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.35;
    p.vx *= 0.96;
    ctx.fillStyle = p.colour;
    // Snap to a 4 px grid so the burst stays crisp and pixel-like.
    ctx.fillRect(Math.round(p.x / 4) * 4, Math.round(p.y / 4) * 4, p.size, p.size);
  }
  if (frame < 32) {
    requestAnimationFrame(tick);
  } else {
    particles = [];
    ctx.clearRect(0, 0, layer.width, layer.height);
  }
}

// ---------- Sound (off by default) ----------

let audio: AudioContext | null = null;

export type SoundPack = 'chiptune' | 'soft' | 'bubbly';

/** How each pack reshapes the same notes: waveform, pitch, length, loudness and a little slide. */
const PACKS: Record<SoundPack, { wave?: OscillatorType; pitch: number; length: number; gain: number; slide: number }> = {
  chiptune: { pitch: 1, length: 1, gain: 1, slide: 1 },
  soft: { wave: 'sine', pitch: 0.5, length: 1.6, gain: 1.4, slide: 1 },
  bubbly: { wave: 'triangle', pitch: 1, length: 1.2, gain: 1.5, slide: 1.5 },
};

let soundOptions: { pack: SoundPack; volume: number } = { pack: 'chiptune', volume: 0.6 };

/** Pack and volume (0..1) from Settings. */
export function setSoundOptions(pack: SoundPack, volume: number): void {
  soundOptions = { pack, volume: Math.max(0, Math.min(1, volume)) };
}

function blip(notes: readonly [freq: number, start: number, dur: number][], type: OscillatorType, baseVolume: number): void {
  const pack = PACKS[soundOptions.pack];
  // 0.6 is the old fixed loudness, so the default volume sounds as before.
  const volume = baseVolume * pack.gain * (soundOptions.volume / 0.6);
  if (volume <= 0) return;
  try {
    audio ??= new AudioContext();
    const t0 = audio.currentTime;
    for (const [rawFreq, rawStart, rawDur] of notes) {
      const freq = rawFreq * pack.pitch;
      const start = rawStart * pack.length;
      const dur = rawDur * pack.length;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = pack.wave ?? type;
      osc.frequency.setValueAtTime(freq, t0 + start);
      if (pack.slide !== 1) osc.frequency.exponentialRampToValueAtTime(freq * pack.slide, t0 + start + dur);
      gain.gain.setValueAtTime(volume, t0 + start);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + start + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(t0 + start);
      osc.stop(t0 + start + dur + 0.02);
    }
  } catch {
    // No audio available: stay silent.
  }
}

export const sounds = {
  correct: () =>
    blip(
      [
        [1046.5, 0, 0.08],
        [1568, 0.07, 0.12],
      ],
      'square',
      0.06,
    ),
  /** Soft and low: a miss is information, not a punishment. */
  miss: () => blip([[392, 0, 0.12]], 'triangle', 0.05),
  /** Pip eating: two short noisy crunches. */
  crunch: () =>
    blip(
      [
        [140, 0, 0.05],
        [110, 0.07, 0.05],
      ],
      'sawtooth',
      0.035,
    ),
  /** New trait: a rising arpeggio; rarer traits get more notes. */
  jingle: (notes = 4) =>
    blip(
      [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568].slice(0, Math.max(3, notes)).map((f, i) => [f, i * 0.09, 0.14] as const),
      'square',
      0.05,
    ),
  hatch: () =>
    blip(
      [
        [392, 0, 0.1],
        [523.25, 0.1, 0.1],
        [659.25, 0.2, 0.1],
        [1046.5, 0.32, 0.3],
      ],
      'square',
      0.05,
    ),
  /** A raid hit: a short thump. */
  hit: () =>
    blip(
      [
        [196, 0, 0.06],
        [147, 0.05, 0.08],
      ],
      'square',
      0.05,
    ),
  /** A door opens, an envelope unfolds. */
  open: () =>
    blip(
      [
        [659.25, 0, 0.08],
        [880, 0.08, 0.14],
      ],
      'triangle',
      0.05,
    ),
  crack: () =>
    blip(
      [
        [220, 0, 0.04],
        [180, 0.05, 0.04],
      ],
      'square',
      0.04,
    ),
};

// ---------- Food flying into Pip's beak ----------

/**
 * Flies a sprite canvas from one page point to another on a little arc, in
 * whole-frame steps so it stays pixel-crisp. Resolves when it lands.
 */
export function flyTo(icon: HTMLCanvasElement, from: { x: number; y: number }, to: { x: number; y: number }): Promise<void> {
  const ms = reducedMotion() ? 1 : 420;
  icon.className = 'flying-food';
  icon.setAttribute('aria-hidden', 'true');
  icon.style.left = `${from.x - icon.width / 2}px`;
  icon.style.top = `${from.y - icon.height / 2}px`;
  document.body.appendChild(icon);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const lift = Math.min(-60, dy * 0.5 - 40);
  const frames = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    const x = dx * t;
    const y = dy * t + lift * 4 * t * (1 - t);
    const s = 1 - 0.4 * t;
    return { transform: `translate(${Math.round(x / 4) * 4}px, ${Math.round(y / 4) * 4}px) scale(${s})` };
  });
  return new Promise((resolve) => {
    if (typeof icon.animate !== 'function') {
      icon.remove();
      resolve();
      return;
    }
    const anim = icon.animate(frames, { duration: ms, easing: 'steps(8, end)', fill: 'forwards' });
    anim.onfinish = () => {
      icon.remove();
      resolve();
    };
  });
}

// ---------- Speech (French cards) ----------

export function canSpeak(): boolean {
  return typeof speechSynthesis !== 'undefined';
}

export function speak(text: string, lang: string): void {
  if (!canSpeak()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  u.rate = 0.9;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang.slice(0, 2).toLowerCase()));
  if (voice) u.voice = voice;
  speechSynthesis.speak(u);
}
