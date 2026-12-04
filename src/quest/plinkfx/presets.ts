// CC0 Sound presets adapted from maximilianfeix/plinkfx (https://github.com/maximilianfeix/plinkfx)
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
  // magic.spell-cast + wind shimmer
  celia_gust: {
    gain: 0.38,
    verb: [0.45, 0.25],
    layers: [
      { wave: 'saw', freq: 260, to: 520, lp: 450, lpTo: 4800, q: 3, a: 0.08, d: 0.28, shape: 2, vib: [6, 0.25] },
      { wave: 'noise', bp: 1500, bpTo: 5500, q: 2, a: 0.06, d: 0.26, gain: 0.32 },
      { wave: 'sine', freq: 1760, fm: [2, 1, 0.18], at: 0.08, a: 0.002, d: 0.35, shape: 3, gain: 0.25 },
    ],
  },
  // magic.fireball
  ignis_flame: {
    gain: 0.42,
    verb: [0.3, 0.15],
    layers: [
      { wave: 'noise', bp: 700, bpTo: 2200, q: 0.8, a: 0.04, h: 0.08, d: 0.32, shape: 2, drive: 1.5 },
      { wave: 'brown', lp: 600, a: 0.02, d: 0.4, gain: 0.75, drive: 1 },
      { wave: 'crunch', freq: 180, hp: 2500, a: 0.04, d: 0.35, gain: 0.22 },
    ],
  },
  // hit.hit-heavy (Grimli rune axe smash)
  grimli_axe: {
    gain: 0.46,
    varyF: 2,
    varyG: 1.5,
    verb: [0.35, 0.15],
    layers: [
      { wave: 'noise', bp: 1600, q: 0.8, a: 0.001, d: 0.012, shape: -5, gain: 0.7 },
      { wave: 'crunch', freq: 2400, to: 280, a: 0.001, d: 0.18, shape: -4, lp: 4000, drive: 1, gain: 0.75 },
      { wave: 'pink', bp: 500, bpTo: 180, q: 0.9, at: 0.002, a: 0.001, d: 0.24, shape: -5, drive: 2.5 },
      { wave: 'sine', freq: 120, to: 52, at: 0.003, a: 0.001, d: 0.28, shape: -5, drive: 1.5, gain: 0.7 },
    ],
  },
  // hit.hit-light (Kadan swift slash)
  kadan_slash: {
    gain: 0.3,
    varyF: 2,
    varyG: 1.5,
    layers: [
      { wave: 'noise', bp: 2400, q: 1, a: 0.001, d: 0.012, shape: -6, drive: 2, gain: 0.55 },
      { wave: 'pink', bp: 1800, bpTo: 700, q: 0.9, at: 0.001, a: 0.001, d: 0.1, shape: -3, drive: 2.5 },
      { wave: 'triangle', freq: 340, to: 160, at: 0.002, a: 0.001, d: 0.07, shape: -4, drive: 1, gain: 0.45 },
    ],
  },
  // magic.portal (Gate unsealed)
  gate_open: {
    gain: 0.45,
    verb: [0.55, 0.25],
    layers: [
      { wave: 'saw', freq: 110, to: 220, lp: 300, lpTo: 2400, q: 4, a: 0.15, h: 0.25, d: 0.45, shape: 2 },
      { wave: 'triangle', freq: 440, arp: [0, 4, 7, 12], arpRate: 0.09, at: 0.12, a: 0.005, h: 0.35, d: 0.35, gain: 0.45 },
      { wave: 'sine', freq: 880, vib: [6, 0.8], at: 0.2, a: 0.1, h: 0.3, d: 0.4, gain: 0.2 },
    ],
  },
  // powerup.level-up (Companion joined)
  companion_join: {
    gain: 0.42,
    vary: 0.05,
    verb: [0.45, 0.25],
    layers: [
      { wave: 'triangle', freq: 523, arp: [0, 4, 7, 12], arpRate: 0.075, a: 0.003, h: 0.3, d: 0.4, shape: 2, vib: [5.5, 0.12] },
      { wave: 'square', duty: 0.25, freq: 1046, arp: [0, 4, 7, 12], arpRate: 0.075, a: 0.003, h: 0.28, d: 0.35, lp: 4000, gain: 0.28 },
      { wave: 'sine', freq: 2093, fm: [2, 1, 0.2], at: 0.3, a: 0.002, d: 0.5, shape: 3, gain: 0.3 },
    ],
  },
  // alert.warning (Field Elite alert)
  elite_alert: {
    gain: 0.32,
    vary: 0.1,
    layers: [
      { wave: 'saw', freq: 440, at: 0, a: 0.003, h: 0.06, d: 0.03, shape: 1, lp: 2400 },
      { wave: 'saw', freq: 523, at: 0.12, a: 0.003, h: 0.06, d: 0.04, shape: 1, lp: 2600 },
    ],
  },
};
