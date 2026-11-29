// The part catalogue. Every placeable object is described here once: its shape, its
// material, what it costs out of the level's part budget, and how a body of it is
// built. The toolbar, the builder and the shot scenes all read this table.

import { Body, boxVerts } from './physics/body.js';
import { MATERIALS, PHYSICS } from './config.js';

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
  block: {
    id: 'block',
    name: 'Concrete Block',
    hotkey: '3',
    cost: 1,
    material: 'stone',
    shape: 'poly',
    size: { w: 46, h: 46 },
    hint: 'Heavy footing. Stack it high or drop it on something.',
  },
  wheel: {
    id: 'wheel',
    name: 'Rubber Wheel',
    hotkey: '4',
    cost: 1,
    material: 'rubber',
    shape: 'circle',
    size: { radius: 18 },
    hint: 'Grips the ground. Bolt it to a plank and the rig rolls.',
  },
  balloon: {
    id: 'balloon',
    name: 'Lift Bag',
    hotkey: '5',
    cost: 2,
    material: 'balloon',
    shape: 'circle',
    size: { radius: 23 },
    hint: 'Ropes itself to the part below it and pulls upward.',
  },
  bomb: {
    id: 'bomb',
    name: 'Powder Charge',
    hotkey: '6',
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
    hotkey: '7',
    cost: 0,
    hint: 'Pins two parts at a joint so they can swing.',
  },
  weld: {
    id: 'weld',
    name: 'Weld',
    hotkey: '8',
    cost: 1,
    hint: 'Locks two parts rigid, as one piece.',
  },
  rope: {
    id: 'rope',
    name: 'Rope',
    hotkey: '9',
    cost: 1,
    hint: 'A slack line between two parts, good for swinging loads.',
  },
  motor: {
    id: 'motor',
    name: 'Drive Motor',
    hotkey: '0',
    cost: 2,
    hint: 'Click a wheel, then a body, to power the wheel.',
  },
};

/** Toolbar order, parts first then linkers. */
export const TOOL_ORDER = ['plank', 'beam', 'block', 'wheel', 'balloon', 'bomb', 'bolt', 'weld', 'rope', 'motor'];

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
    density: material.density,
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
  return PHYSICS.breakLoad.bolt;
}
