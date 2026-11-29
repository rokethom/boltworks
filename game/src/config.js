// Tuning constants and the shared vocabulary of the game: materials, their look and
// their physical character, plus the colours the renderer and the UI both use.

export const STEP = 1 / 120;
export const MAX_STEPS_PER_FRAME = 8;
export const GRAVITY = 1150;

export const COLORS = {
  skyTop: '#1d2537',
  skyMid: '#2f3b55',
  skyLow: '#5a6480',
  haze: '#7d869c',
  hillFar: '#2a3247',
  hillNear: '#232a3b',
  ground: '#3c3f47',
  groundTop: '#565b66',
  grid: 'rgba(190, 205, 235, 0.055)',
  ink: '#f2ede2',
  inkDim: '#a9a49a',
  accent: '#ffb454',
  accentHot: '#ff7a3d',
  danger: '#ff5d5d',
  good: '#7ee08a',
  panel: 'rgba(16, 20, 30, 0.82)',
  panelEdge: 'rgba(255, 255, 255, 0.10)',
  goal: '#7ee08a',
};

/**
 * Materials: `density` drives mass, `friction` the grip, `restitution` the bounce,
 * and the three colours are what the renderer paints bodies of that material with.
 */
export const MATERIALS = {
  wood: {
    density: 0.72,
    friction: 0.78,
    restitution: 0.05,
    fill: '#a9733f',
    fillDark: '#7d5027',
    edge: '#5c3a1c',
    grain: 'rgba(60, 36, 16, 0.30)',
    label: 'Pine plank',
  },
  steel: {
    density: 1.85,
    friction: 0.55,
    restitution: 0.12,
    fill: '#8d99a8',
    fillDark: '#5c6674',
    edge: '#3d454f',
    grain: 'rgba(210, 226, 240, 0.22)',
    label: 'Steel beam',
  },
  stone: {
    density: 2.35,
    friction: 0.88,
    restitution: 0.02,
    fill: '#8b8579',
    fillDark: '#66614f',
    edge: '#403c33',
    grain: 'rgba(255, 250, 230, 0.10)',
    label: 'Concrete block',
  },
  rubber: {
    density: 1.05,
    friction: 1.35,
    restitution: 0.42,
    fill: '#3a4048',
    fillDark: '#242a31',
    edge: '#151a20',
    grain: 'rgba(140, 155, 175, 0.20)',
    label: 'Rubber tyre',
  },
  cargo: {
    density: 1.25,
    friction: 0.7,
    restitution: 0.04,
    fill: '#c9902f',
    fillDark: '#8d6218',
    edge: '#4d3608',
    grain: 'rgba(255, 240, 200, 0.18)',
    label: 'Cargo crate',
  },
  balloon: {
    density: 0.16,
    friction: 0.4,
    restitution: 0.3,
    fill: '#d2554f',
    fillDark: '#8f332e',
    edge: '#4d1a17',
    grain: 'rgba(255, 220, 210, 0.35)',
    label: 'Hot-air bag',
  },
  bomb: {
    density: 1.1,
    friction: 0.6,
    restitution: 0.16,
    fill: '#2e3238',
    fillDark: '#1b1f24',
    edge: '#0e1116',
    grain: 'rgba(255, 140, 90, 0.55)',
    label: 'Powder charge',
  },
};

/** Physics character of the parts: shared by the builder, the catalogue and the shots. */
export const PHYSICS = {
  solveBias: 0.22,
  breakLoad: {
    bolt: 26000,
    weld: 19000,
    rope: 21000,
  },
  motor: {
    speed: 9.5,
    torque: 260000,
  },
  blast: {
    radius: 260,
    power: 880,
  },
};
