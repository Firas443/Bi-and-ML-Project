export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const clamp = (v) => Math.min(1, Math.max(0, v));
export const smooth = (v) => v * v * (3 - 2 * v);
const part = (v) => v - Math.floor(v);

/** How far the capsule is open: 1 around each whole `progress` (a screen at rest), 0 halfway to the next. */
export const opening = (progress) => 1 - smooth(clamp((Math.abs(progress - Math.round(progress)) - 0.12) / 0.2));

export const GRAINS = 432;
const GOLDEN = 2.399963;
// Fixed scatter: the same grain always gets the same numbers.
const v = (i) => part(i * 0.754877);
const w = (i) => part(i * 0.56984);
const ball = (i, r) => {
  const y = 1 - 2 * v(i);
  const ring = Math.sqrt(1 - y * y) * r * Math.cbrt(w(i));
  return [ring * Math.cos(i * GOLDEN), y * r * Math.cbrt(w(i)), ring * Math.sin(i * GOLDEN)];
};

const ARMS = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
const GROUPS = [[0, 0.1, 0.72], [-1.75, 0.75, 0.42], [1.7, 0.85, 0.5], [-1.45, -0.85, 0.5], [1.6, -0.75, 0.38], [0.1, 1.15, 0.24]];
const COLUMNS = [0, 1, 1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 4];
const COINS = [3, 6, 4].flatMap((count, stack) => Array.from({ length: count }, (_, level) => [stack, level]));

/**
 * One scene per menu entry, in the order of MENUS. Lengths are in capsule radii, y goes up.
 * `cap` and `body`: where each half goes when open (x, y of its open end, angle of its tip, tilt showing its inside).
 * `grain(i, time)`: x, y, z and, when it comes and goes, its size.
 */
export const SCENES = [
  { // Vue d'ensemble: the pharmacy cross
    cap: [1.55, 1.7, 0.86, 0.42], body: [-1.55, -1.7, 0.86 + Math.PI, 0.3], sway: 0.6,
    grain: (i) => [ARMS[i % 5][0] * 0.86 + v(Math.floor(i / 5)) * 0.84 - 0.42, ARMS[i % 5][1] * 0.86 + w(Math.floor(i / 5)) * 0.84 - 0.42, part(i * 0.381966) * 0.7 - 0.35],
  },
  { // Direction: everything revolves around the core
    cap: [0, -0.55, -Math.PI / 2, 0.35], body: [0, 0.55, Math.PI / 2, 0.35], sway: 0.15,
    grain: (i, time) => {
      const a = (i / GRAINS) * Math.PI * 2 + time * (0.35 + 0.1 * (i % 3));
      const lean = [0.45, -0.45, Math.PI / 2][i % 3];
      const [x, y] = [Math.cos(a) * 2.75 + (v(i) - 0.5) * 0.16, Math.sin(a) * 0.85 + (w(i) - 0.5) * 0.16];
      return [x * Math.cos(lean) - y * Math.sin(lean), x * Math.sin(lean) + y * Math.cos(lean), Math.sin(a) * 2.4];
    },
  },
  { // Commercial: sales going up
    cap: [0.75, -2.5, 0, 0.35], body: [-0.75, -2.5, Math.PI, 0.35], sway: 0.35,
    grain: (i, time) => {
      const k = COLUMNS[i % 15];
      const tall = (k + 1) * 0.72 + Math.sin(time * 0.9 + k) * 0.12;
      return [(k - 2) * 0.98 + v(i) * 0.6 - 0.3, -1.15 + w(i) * tall, part(i * 0.381966) * 0.6 - 0.3];
    },
  },
  { // Clients: groups of different weight
    cap: [0, 1.75, Math.PI / 2, 0.45], body: [0, -1.75, Math.PI * 1.5, 0.45], sway: 0.45,
    grain: (i, time) => {
      const g = GROUPS[i % 6];
      const p = ball(i, g[2]);
      return [g[0] + p[0], g[1] + p[1] + Math.sin(time * 0.8 + (i % 6) * 1.7) * 0.1, p[2]];
    },
  },
  { // Stock: boxes on shelves
    cap: [1.25, -1.75, Math.PI * 1.5, 0.4], body: [-1.25, -1.75, Math.PI * 1.5, 0.4], sway: 0.5,
    grain: (i) => {
      const [box, k] = [i % 9, Math.floor(i / 9)];
      return [((box % 3) - 1) * 1.3 + ((k % 4) - 1.5) * 0.24, Math.floor(box / 3) * 1.2 - 0.45 + ((k >> 2) % 4) * 0.24, ((k >> 4) - 1) * 0.24];
    },
  },
  { // Achats: suppliers' deliveries converging on the store
    cap: [1.0, 0.35, Math.PI * 2, 0.5], body: [-0.35, -2.5, Math.PI * 3 + 0.3, 0.4], sway: 0.12,
    grain: (i, time) => {
      const f = part(i / GRAINS + time * 0.07);
      const p = ball(i, 0.26);
      return [-2.7 + f * 4.6 + p[0], 0.35 + ((i % 3) - 1) * 1.65 * (1 - smooth(clamp(f * 1.3))) + p[1], p[2], Math.min(1, f * 8, (1 - f) * 8)];
    },
  },
  { // Trésorerie: coins falling into stacks
    cap: [-1.15, 1.15, Math.PI * 2 + 2.2, 0.35], body: [1.15, 1.15, Math.PI * 4 + 0.94, 0.35], sway: 0.4,
    grain: (i, time) => {
      if (i % 9 === 0) {
        const f = part(v(i) + time * 0.4);
        return [(i % 2 ? 0.75 : -0.75) + (w(i) - 0.5) * 0.7, 1.1 - f * f * 2.2, v(i) - 0.5, Math.min(1, f * 8, (1 - f) * 8)];
      }
      const [stack, level] = COINS[i % 13];
      const r = 0.66 * Math.sqrt(w(i));
      return [(stack - 1) * 1.6 + r * Math.cos(i * GOLDEN), -2.9 + level * 0.34, r * Math.sin(i * GOLDEN)];
    },
  },
];

const sceneAt = (index) => SCENES[((index % SCENES.length) + SCENES.length) % SCENES.length];

/** Where both halves and the grains' shape are. Between two scenes the closed capsule turns the short way round. */
export function pose(progress) {
  const from = Math.floor(progress);
  const start = sceneAt(from).cap[2];
  const way = sceneAt(from + 1).cap[2] - start;
  const angle = start + (way - Math.PI * 2 * Math.round(way / (Math.PI * 2))) * smooth(clamp((progress - from - 0.32) / 0.36));
  const open = opening(progress);
  const { cap, body, sway, grain } = sceneAt(Math.round(progress));
  const near = (target, now) => now + (target - now - Math.PI * 2 * Math.round((target - now) / (Math.PI * 2))) * open;
  return {
    open,
    sway,
    grain,
    cap: { x: cap[0] * open, y: cap[1] * open, angle: near(cap[2], angle), tilt: 0.42 + (cap[3] - 0.42) * open },
    body: { x: body[0] * open, y: body[1] * open, angle: near(body[2], angle + Math.PI), tilt: -0.42 + (body[3] + 0.42) * open },
  };
}
