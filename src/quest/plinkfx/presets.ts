// Softened, warm CC0 Sound presets adapted from maximilianfeix/plinkfx (https://github.com/maximilianfeix/plinkfx)
import type { Sound } from './types';

export type PlinkEffectName =
  | 'celia_gust'
  | 'ignis_flame'
  | 'grimli_axe'
  | 'kadan_slash'
  | 'gate_open'
  | 'companion_join'
  | 'elite_alert';

export const PLINK_PRESETS: Record<PlinkEffectName, Sound> = {
  // Soft airy wind chime (Celia gust)
  celia_gust: {
    gain: 0.16,
    vary: 0.25,
    verb: [0.3, 0.18],
    layers: [
      { wave: 'pink', bp: 750, bpTo: 1350, q: 0.8, a: 0.04, d: 0.22, shape: 2, gain: 0.45 },
      { wave: 'sine', freq: 523, to: 659, a: 0.02, d: 0.18, shape: 2, gain: 0.35 },
    ],
  },
  // Warm muffled whoosh (Ignis fireball)
  ignis_flame: {
    gain: 0.18,
    vary: 0.25,
    verb: [0.22, 0.12],
    layers: [
      { wave: 'brown', lp: 480, lpTo: 220, a: 0.025, h: 0.04, d: 0.24, shape: 2, gain: 0.8 },
      { wave: 'pink', lp: 1100, lpTo: 420, a: 0.02, d: 0.2, shape: 2, gain: 0.35 },
    ],
  },
  // Deep cushioned thud (Grimli rune axe)
  grimli_axe: {
    gain: 0.2,
    varyF: 1,
    varyG: 1,
    verb: [0.2, 0.1],
    layers: [
      { wave: 'sine', freq: 115, to: 48, a: 0.002, d: 0.2, shape: -4, gain: 0.75 },
      { wave: 'pink', lp: 900, lpTo: 240, a: 0.002, d: 0.14, shape: -4, gain: 0.4 },
    ],
  },
  // Subtle blade swish (Kadan slash)
  kadan_slash: {
    gain: 0.14,
    varyF: 1,
    layers: [
      { wave: 'pink', bp: 1100, bpTo: 520, q: 0.8, a: 0.002, d: 0.075, shape: -3, gain: 0.5 },
      { wave: 'triangle', freq: 240, to: 130, a: 0.002, d: 0.055, shape: -3, gain: 0.3 },
    ],
  },
  // Gentle harmonic swell (Gate unsealed)
  gate_open: {
    gain: 0.2,
    vary: 0.05,
    verb: [0.45, 0.2],
    layers: [
      { wave: 'triangle', freq: 262, arp: [0, 4, 7, 12], arpRate: 0.09, a: 0.02, h: 0.22, d: 0.35, lp: 1600, gain: 0.5 },
      { wave: 'sine', freq: 523, arp: [0, 4, 7, 12], arpRate: 0.09, a: 0.02, h: 0.22, d: 0.35, gain: 0.35 },
    ],
  },
  // Warm chime (Companion joined)
  companion_join: {
    gain: 0.18,
    vary: 0.05,
    verb: [0.35, 0.18],
    layers: [
      { wave: 'triangle', freq: 392, arp: [0, 4, 7, 12], arpRate: 0.08, a: 0.01, h: 0.2, d: 0.3, lp: 1800, gain: 0.55 },
      { wave: 'sine', freq: 784, at: 0.16, a: 0.01, d: 0.32, shape: 2, gain: 0.35 },
    ],
  },
  // Soft low pulse (Field Elite quote alert)
  elite_alert: {
    gain: 0.14,
    vary: 0.1,
    layers: [
      { wave: 'triangle', freq: 330, at: 0, a: 0.008, h: 0.04, d: 0.05, lp: 1200, gain: 0.6 },
      { wave: 'triangle', freq: 392, at: 0.09, a: 0.008, h: 0.04, d: 0.06, lp: 1300, gain: 0.5 },
    ],
  },
};
