// The part catalogue. Every placeable object is described here once: its shape, its
// material, what it costs out of the level's part budget, and how a body of it is
// built. The toolbar, the builder and the shot scenes all read this table.

import { Body, boxVerts } from './physics/rigid-body.js';
import { MATERIALS, PHYSICS } from './tuning-and-materials.js';

/** The parts a player can place, in toolbar order. */
export const PARTS = {
  plank: {
    id: 'plank',
    name: 'Pine Plank',
    hotkey: '1',
    cost: 1,
    material: 'wood',
    shape: 'poly',
    size: { w: 96, h: 16 },
    hint: 'A light beam. Bolts onto anything, breaks under a heavy load.',
  },
  beam: {
    id: 'beam',
    name: 'Steel Girder',
    hotkey: '2',
    cost: 2,
    material: 'steel',
    shape: 'poly',
    size: { w: 168, h: 22 },
    hint: 'Long and strong. Spans a gap that planks cannot.',
  },
  truss: {
    id: 'truss',
    name: 'Lattice Truss',
    hotkey: '3',
    cost: 2,
    material: 'steel',
    shape: 'poly',
    size: { w: 240, h: 30 },
    densityScale: 0.42,
    hint: 'Light for its reach. One truss crosses a whole ravine.',
  },
  block: {
    id: 'block',
    name: 'Concrete Block',
    hotkey: '4',
    cost: 1,
    material: 'stone',
    shape: 'poly',
    size: { w: 46, h: 46 },
    hint: 'Heavy footing. Stack it high or drop it on something.',
  },
  ball: {
    id: 'ball',
    name: 'Steel Ball',
    hotkey: '5',
    cost: 1,
    material: 'steel',
    shape: 'circle',
    size: { radius: 22 },
    hint: 'A rolling counterweight. Send it down a ramp.',
  },
  wheel: {
    id: 'wheel',
    name: 'Rubber Wheel',
    hotkey: '6',
    cost: 1,
    material: 'rubber',
    shape: 'circle',
    size: { radius: 18 },
    hint: 'Grips the ground. Bolt it to a plank and the rig rolls.',
  },
  pad: {
    id: 'pad',
    name: 'Foam Pad',
    hotkey: '7',
    cost: 1,
    material: 'foam',
    shape: 'poly',
    size: { w: 76, h: 20 },
    hint: 'Soft and springy. Catch a falling crate without breaking it.',
  },
  balloon: {
    id: 'balloon',
    name: 'Lift Bag',
    hotkey: '8',
    cost: 2,
    material: 'balloon',
    shape: 'circle',
    size: { radius: 23 },
    hint: 'Ropes itself to the part below it and pulls upward.',
  },
  bomb: {
    id: 'bomb',
    name: 'Powder Charge',
    hotkey: '9',
    cost: 2,
    material: 'bomb',
    shape: 'circle',
    size: { radius: 14 },
    hint: 'Fuses on play and throws everything nearby outward.',
  },
};

/** Tools that connect two existing parts instead of placing a new one. */
export const LINKERS = {
  bolt: {
    id: 'bolt',
    name: 'Bolt',
    hotkey: 'z',
    cost: 0,
    hint: 'Pins two parts at a joint so they swing freely.',
  },
  weld: {
    id: 'weld',
    name: 'Weld',
    hotkey: 'x',
    cost: 1,
    hint: 'Locks two parts rigid, as one piece. Strong, but it cannot flex.',
  },
  rope: {
    id: 'rope',
    name: 'Rope',
    hotkey: 'c',
    cost: 1,
    hint: 'A slack line between two parts, good for swinging loads.',
  },
  hinge: {
    id: 'hinge',
    name: 'Hinge',
    hotkey: 'v',
    cost: 1,
    hint: 'A bolt with stops: it folds a quarter turn each way, then holds.',
  },
  spring: {
    id: 'spring',
    name: 'Spring',
    hotkey: 'b',
    cost: 1,
    hint: 'A soft link that stretches and rebounds: absorbs a hard landing.',
  },
  motor: {
    id: 'motor',
    name: 'Drive Motor',
    hotkey: 'f',
    cost: 2,
    hint: 'Click a wheel, then a body, to power the wheel.',
  },
};

/** Toolbar order, parts first then linkers. */
export const TOOL_ORDER = [
  'plank', 'beam', 'truss', 'block', 'ball', 'wheel', 'pad', 'balloon', 'bomb',
  'bolt', 'weld', 'rope', 'hinge', 'spring', 'motor',
];

/** Build the body for one placed part, already tuned with its material. */
export function createPart(type, x, y, angle = 0) {
  const def = PARTS[type];
  if (!def) throw new Error(`unknown part: ${type}`);
  const material = MATERIALS[def.material];
  const body = new Body({
    shape: def.shape,
    verts: def.shape === 'poly' ? boxVerts(def.size.w / 2, def.size.h / 2) : undefined,
    radius: def.size.radius,
    x,
    y,
    angle,
    density: material.density * (def.densityScale ?? 1),
    friction: material.friction,
    restitution: material.restitution,
    material: def.material,
    tag: 'part',
    partType: type,
  });
  body.cost = def.cost;
  if (type === 'balloon') {
    body.liftAccel = -9000;
    body.linearDamping = 1.6;
    body.angularDamping = 1.2;
  }
  if (type === 'bomb') {
    body.fuse = 2.6;
    body.armed = false;
  }
  if (type === 'wheel') {
    body.isWheel = true;
  }
  return body;
}

/** The cargo crate is the object the player's contraption has to move; levels spawn it. */
export function createCargo(x, y, angle = 0, size = 54) {
  const material = MATERIALS.cargo;
  const body = new Body({
    shape: 'poly',
    verts: boxVerts(size / 2, size / 2),
    x,
    y,
    angle,
    density: material.density,
    friction: material.friction,
    restitution: material.restitution,
    material: 'cargo',
    tag: 'cargo',
    partType: 'cargo',
  });
  body.cost = 0;
  return body;
}

/** The cargo ball of the bridge chapter: a rolling steel payload. */
export function createCargoBall(x, y, radius = 26) {
  const body = new Body({
    shape: 'circle',
    radius,
    x,
    y,
    density: 1.7,
    friction: 0.55,
    restitution: 0.1,
    material: 'steel',
    tag: 'cargo',
    partType: 'payload',
  });
  body.linearDamping = 0.02;
  body.angularDamping = 0.05;
  body.cost = 0;
  return body;
}

/** Default break strength for a joint kind, so a collapse looks like a structure failing. */
export function jointStrength(kind) {
  if (kind === 'rope') return PHYSICS.breakLoad.rope;
  if (kind === 'weld') return PHYSICS.breakLoad.weld;
  if (kind === 'hinge') return PHYSICS.breakLoad.hinge;
  if (kind === 'spring') return PHYSICS.breakLoad.spring;
  return PHYSICS.breakLoad.bolt;
}
