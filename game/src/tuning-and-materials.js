// Tuning constants and the shared vocabulary of the game: every material, its look
// and its physical character, the joint strengths, and the palette the renderer and
// the UI both paint with. Bright daylight palette: the workshop is lit, not dusky.

export const STEP = 1 / 120;
export const MAX_STEPS_PER_FRAME = 8;
export const GRAVITY = 1150;

export const COLORS = {
  skyTop: '#6fa9d8',
  skyMid: '#a7c9e4',
  skyLow: '#dde9ec',
  haze: '#c8d6dd',
  hillFar: '#93aab8',
  hillNear: '#6d8797',
  ground: '#b9b2a3',
  groundTop: '#d3ccbb',
  grid: 'rgba(36, 58, 82, 0.17)',
  ink: '#f7f2e6',
  inkDim: '#cfc9bb',
  accent: '#ffb454',
  accentHot: '#ff7a3d',
  danger: '#ff5d5d',
  good: '#6ee08a',
  panel: 'rgba(14, 22, 32, 0.86)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  goal: '#6ee08a',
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
    fill: '#c08a4e',
    fillDark: '#94622f',
    edge: '#5c3a1c',
    grain: 'rgba(70, 42, 18, 0.35)',
    label: 'Pine plank',
  },
  steel: {
    density: 1.85,
    friction: 0.55,
    restitution: 0.12,
    fill: '#aebbc9',
    fillDark: '#7b8797',
    edge: '#3d454f',
    grain: 'rgba(240, 248, 255, 0.30)',
    label: 'Steel beam',
  },
  stone: {
    density: 2.35,
    friction: 0.88,
    restitution: 0.02,
    fill: '#a9a294',
    fillDark: '#807a69',
    edge: '#403c33',
    grain: 'rgba(255, 250, 230, 0.16)',
    label: 'Concrete block',
  },
  rubber: {
    density: 1.05,
    friction: 1.35,
    restitution: 0.42,
    fill: '#4a525c',
    fillDark: '#2c333b',
    edge: '#151a20',
    grain: 'rgba(170, 188, 208, 0.24)',
    label: 'Rubber tyre',
  },
  cargo: {
    density: 1.25,
    friction: 0.7,
    restitution: 0.04,
    fill: '#e0a63c',
    fillDark: '#a8761d',
    edge: '#4d3608',
    grain: 'rgba(255, 246, 214, 0.24)',
    label: 'Cargo crate',
  },
  balloon: {
    density: 0.16,
    friction: 0.4,
    restitution: 0.3,
    fill: '#e2655c',
    fillDark: '#a03f38',
    edge: '#4d1a17',
    grain: 'rgba(255, 235, 225, 0.42)',
    label: 'Hot-air bag',
  },
  bomb: {
    density: 1.1,
    friction: 0.6,
    restitution: 0.16,
    fill: '#3a4048',
    fillDark: '#1b1f24',
    edge: '#0e1116',
    grain: 'rgba(255, 150, 96, 0.6)',
    label: 'Powder charge',
  },
  foam: {
    density: 0.14,
    friction: 1.05,
    restitution: 0.72,
    fill: '#cfe8dd',
    fillDark: '#9dbfb2',
    edge: '#4f6f63',
    grain: 'rgba(255, 255, 255, 0.34)',
    label: 'Foam pad',
  },
  ice: {
    density: 0.94,
    friction: 0.04,
    restitution: 0.15,
    fill: '#bfe6f2',
    fillDark: '#84bccd',
    edge: '#3f7d92',
    grain: 'rgba(255, 255, 255, 0.45)',
    label: 'Ice block',
  },
};

/** Physics character of the parts and links: shared by the builder, the catalogue and the shots. */
export const PHYSICS = {
  solveBias: 0.22,
  breakLoad: {
    bolt: 26000,
    weld: 19000,
    hinge: 23500,
    rope: 21000,
    spring: 15000,
  },
  hinge: {
    // A hinge is a bolt that stops after a quarter turn each way: it folds, it does
    // not spin free, and it does not lock like a weld.
    minAngle: -0.95,
    maxAngle: 0.95,
  },
  spring: {
    stiffness: 1400,
    damping: 46,
  },
  motor: {
    speed: 30,
    torque: 260000,
  },
  blast: {
    radius: 280,
    power: 980,
  },
};
