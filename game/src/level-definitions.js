// The workshop challenges. A level owns its terrain, the cargo it spawns, the part
// budget, the clock, the goal areas the renderer draws, and a check() that reads the
// live simulation and says when the challenge is cleared or has failed. Six
// challenges, each with its own win and fail state, then the free bench.

import { Body, boxVerts } from './physics/rigid-body.js';
import { MATERIALS } from './tuning-and-materials.js';
import { createCargo, createCargoBall } from './part-catalogue.js';

/** A static slab: a rectangle at a position, optionally tilted, painted as its material. */
function slab(x, y, w, h, angle = 0, material = 'stone') {
  return new Body({
    shape: 'poly',
    verts: boxVerts(w / 2, h / 2),
    x,
    y,
    angle,
    kind: 'static',
    friction: MATERIALS[material]?.friction ?? 0.92,
    restitution: 0.02,
    material,
    tag: 'terrain',
  });
}

/** Static workshop clutter: crates, posts, a crane. Reads as a busy yard, never a goal. */
function clutter() {
  return [
    slab(-566, 512, 52, 56, 0.02, 'stone'),
    slab(-506, 516, 52, 48, -0.03, 'wood'),
    slab(-470, 505, 72, 14, 0.08, 'steel'),
    slab(690, 400, 18, 280, 0, 'steel'), // crane mast on the right cliff
    slab(600, 262, 220, 16, 0, 'steel'), // crane arm
  ];
}

const still = (body, limit = 55) => Math.hypot(body.vel.x, body.vel.y) < limit;

/** The six challenges plus the free bench, in board order. */
export const LEVELS = [
  {
    id: 'ravine',
    name: 'Span the Ravine',
    chip: 'RAVINE',
    subtitle: 'Chapter 1 · Bridge work',
    goal: 'Roll the steel payload into the landing bay across the ravine.',
    hint: 'Weld planks or one truss into a deck across the gap, then shove the payload across.',
    budget: 16,
    timeLimit: 22,
    timeOutReason: 'The payload never reached the bay',
    view: { x: 40, y: 400, w: 1180 },
    build() {
      // Two cliff tops at y = 540 with a seating notch cut at each lip, so a deck
      // laid in the notches sits flush with the ground.
      const bodies = [
        slab(-510, 710, 620, 340), // left cliff, top face at y = 540
        slab(-180, 696, 40, 280), // left seating notch, floor at y = 556
        slab(180, 696, 40, 280), // right seating notch, floor at y = 556
        slab(575, 710, 750, 340), // right cliff, top face at y = 540
        slab(640, 490, 20, 100), // backstop post at the end of the landing bay
        slab(-404, 526, 24, 28), // kerb behind the payload
        ...clutter(),
      ];
      const cargo = createCargoBall(-330, 470);
      return {
        bodies,
        cargo,
        goalAreas: [{ x: 450, y: 540, w: 340, h: 120, label: 'LANDING BAY' }],
        check(state) {
          const c = state.cargo;
          if (!c || c.destroyed) return { status: 'failed', reason: 'Payload lost' };
          if (c.pos.y > 980) return { status: 'failed', reason: 'Payload fell into the ravine' };
          const inside = c.pos.x > 280 && c.pos.x < 620 && c.pos.y < 590;
          if (inside && still(c, 60)) return { status: 'cleared', reason: 'Payload delivered' };
          return {
            status: 'running',
            progress: Math.max(0, Math.min(1, (c.pos.x + 330) / 760)),
            readout: inside ? 'Payload in the bay: let it settle' : 'Payload on the way',
          };
        },
      };
    },
  },
  {
    id: 'stack',
    name: 'Bring Down the Stack',
    chip: 'STACK',
    subtitle: 'Chapter 2 · Demolition',
    goal: 'Knock the top three blocks of the stack below the red line.',
    hint: 'Bolt a charge to the base, or build a ramp and roll a steel ball into it.',
    budget: 10,
    timeLimit: 12,
    timeOutReason: 'The stack is still standing',
    view: { x: 640, y: 400, w: 980 },
    build() {
      const bodies = [
        slab(60, 700, 2400, 220), // floor, top face at y = 590
        slab(-180, 540, 260, 36, -0.16, 'steel'), // loading ramp
      ];
      const tower = [];
      for (let i = 0; i < 6; i += 1) {
        const block = new Body({
          shape: 'poly',
          verts: boxVerts(23, 23),
          x: 640,
          y: 567 - i * 46,
          density: MATERIALS.stone.density,
          friction: 0.9,
          restitution: 0.0,
          material: 'stone',
          tag: 'tower',
        });
        bodies.push(block);
        tower.push(block);
      }
      // Only blocks that started above the line count as "brought down"; the base
      // blocks are already below it, so a tower left alone can never clear itself.
      for (const block of tower) block.startAboveLine = block.pos.y < 470;
      return {
        bodies,
        tower,
        goalLine: { y: 470, from: 480, to: 820, label: 'COLLAPSE LINE' },
        check(state) {
          const down = state.tower.filter((b) => b.startAboveLine && b.pos.y > 470).length;
          if (state.time > 0.6 && down >= 3) {
            return { status: 'cleared', reason: `${down} of 3 top blocks down` };
          }
          return {
            status: 'running',
            progress: down / 3,
            readout: `${down} of 3 top blocks down`,
          };
        },
      };
    },
  },
  {
    id: 'highrise',
    name: 'Raise the High-Rise',
    chip: 'HIGH-RISE',
    subtitle: 'Chapter 3 · Structures',
    goal: 'Stack a structure whose top passes the target beam and holds still.',
    hint: 'Wide footing, narrow top. Weld the joints so the tower does not fold.',
    budget: 22,
    timeLimit: 26,
    timeOutReason: 'The tower never reached the target beam',
    view: { x: 0, y: 360, w: 1300 },
    build() {
      const bodies = [
        slab(0, 700, 2400, 220), // floor, top face at y = 590
        slab(-430, 590, 18, 380, 0, 'steel'), // scaffolding masts frame the build
        slab(-430, 410, 120, 14, 0, 'steel'),
        slab(430, 590, 18, 380, 0, 'steel'),
        slab(430, 410, 120, 14, 0, 'steel'),
      ];
      return {
        bodies,
        goalLine: { y: 250, from: -240, to: 240, label: 'TARGET HEIGHT' },
        check(state) {
          const parts = state.bodies.filter((b) => b.tag === 'part');
          if (parts.length === 0) return { status: 'running', progress: 0, readout: 'Nothing built yet' };
          const highest = Math.min(...parts.map((b) => b.aabb.minY));
          const reached = highest < 250;
          const calm = parts.every((b) => Math.hypot(b.vel.x, b.vel.y) < 40);
          if (reached && calm && state.holdTimer > 1.4) {
            return { status: 'cleared', reason: `Top of the tower at ${Math.round(590 - highest)} units` };
          }
          if (state.time > 5 && highest > 520 && calm) {
            return { status: 'failed', reason: 'The tower collapsed back to the floor' };
          }
          return {
            status: 'running',
            progress: Math.max(0, Math.min(1, (590 - highest) / 340)),
            readout: reached ? 'Hold it steady' : `Height ${Math.round(Math.max(0, 590 - highest))} / 340`,
          };
        },
      };
    },
  },
  {
    id: 'launch',
    name: 'Drop the Freight',
    chip: 'DROP',
    subtitle: 'Chapter 4 · Precision',
    goal: 'Topple the crate\'s pillar so the cargo lands inside the drop bay.',
    hint: 'A charge under the left side throws the crate right. Aim the blast, not the fall.',
    budget: 9,
    timeLimit: 20,
    timeOutReason: 'The crate never reached the drop bay',
    view: { x: 220, y: 430, w: 1250 },
    build() {
      const bodies = [slab(60, 780, 2400, 240)]; // floor, top face at y = 660
      const pillar = [];
      for (let i = 0; i < 3; i += 1) {
        const block = new Body({
          shape: 'poly',
          verts: boxVerts(23, 23),
          x: 0,
          y: 637 - i * 46,
          density: MATERIALS.stone.density,
          friction: 0.9,
          restitution: 0,
          material: 'stone',
          tag: 'pillar',
        });
        bodies.push(block);
        pillar.push(block);
      }
      const cargo = createCargo(0, 495);
      return {
        bodies,
        cargo,
        pillar,
        goalAreas: [{ x: 300, y: 660, w: 280, h: 130, label: 'DROP BAY' }],
        check(state) {
          const c = state.cargo;
          if (!c || c.destroyed) return { status: 'failed', reason: 'Cargo lost' };
          if (c.pos.y > 1000) return { status: 'failed', reason: 'Cargo fell off the bench' };
          const inside = c.pos.x > 165 && c.pos.x < 435 && c.pos.y < 650;
          if (inside && still(c, 50)) return { status: 'cleared', reason: 'Cargo in the drop bay' };
          if (c.pos.y > 630 && !inside) return { status: 'failed', reason: 'Cargo landed outside the bay' };
          return {
            status: 'running',
            progress: Math.max(0, Math.min(1, c.pos.x / 300)),
            readout: inside ? 'In the bay: let it settle' : `Distance ${Math.round(Math.max(0, c.pos.x))} / 300`,
          };
        },
      };
    },
  },
  {
    id: 'haul',
    name: 'Haul the Freight',
    chip: 'HAUL',
    subtitle: 'Chapter 5 · Transport',
    goal: 'Roll the cargo crate into the haul bay under its own power.',
    hint: 'Wheels grip, a motor drives. Bolt a cart under the crate and motor the wheels.',
    budget: 13,
    timeLimit: 22,
    timeOutReason: 'The haul ran out of time',
    view: { x: 300, y: 430, w: 1380 },
    build() {
      const bodies = [
        slab(60, 780, 2600, 240), // road, top face at y = 660
      ];
      const cargo = createCargo(-260, 600);
      return {
        bodies,
        cargo,
        goalAreas: [{ x: 410, y: 660, w: 220, h: 130, label: 'HAUL BAY' }],
        check(state) {
          const c = state.cargo;
          if (!c || c.destroyed) return { status: 'failed', reason: 'Cargo lost' };
          if (c.pos.y > 1100) return { status: 'failed', reason: 'Cargo fell off the road' };
          const inside = c.pos.x > 300 && c.pos.x < 520 && c.pos.y < 640;
          if (inside && still(c, 160)) return { status: 'cleared', reason: 'Freight in the haul bay' };
          return {
            status: 'running',
            progress: Math.max(0, Math.min(1, (c.pos.x + 260) / 1000)),
            readout: inside ? 'In the bay: let it stop' : `Distance ${Math.round(Math.max(0, c.pos.x + 260))} / 1000`,
          };
        },
      };
    },
  },
  {
    id: 'catch',
    name: 'Catch the Drop',
    chip: 'CATCH',
    subtitle: 'Chapter 6 · Impact',
    goal: 'Catch the falling crate above the floor and hold it in the catch zone.',
    hint: 'Foam pads bounce, springs absorb. Build a cradle, then press run.',
    budget: 10,
    timeLimit: 14,
    timeOutReason: 'The crate was never caught',
    view: { x: 0, y: 340, w: 1100 },
    build() {
      const bodies = [
        slab(0, 780, 2400, 240), // floor, top face at y = 660
        slab(-330, 540, 18, 240, 0, 'steel'),
        slab(330, 540, 18, 240, 0, 'steel'),
        slab(0, 120, 700, 14, 0, 'steel'), // overhead gantry the winch hangs from
      ];
      const cargo = createCargo(0, 210);
      return {
        bodies,
        cargo,
        goalAreas: [{ x: 0, y: 520, w: 360, h: 180, label: 'CATCH ZONE' }],
        check(state) {
          const c = state.cargo;
          if (!c || c.destroyed) return { status: 'failed', reason: 'Crate lost' };
          if (c.pos.y > 585) return { status: 'failed', reason: 'The crate smashed into the floor' };
          if (c.pos.y > 300 && c.pos.y < 520 && still(c, 45)) {
            return { status: 'cleared', reason: 'Crate caught above the floor' };
          }
          return {
            status: 'running',
            progress: Math.max(0, Math.min(1, (660 - c.pos.y) / 400)),
            readout: `Crate at height ${Math.round(660 - c.pos.y)}`,
          };
        },
      };
    },
  },
  {
    id: 'yard',
    name: 'The Yard',
    chip: 'YARD',
    subtitle: 'Free bench · no goal',
    goal: 'No goal. Build whatever you like and press play.',
    hint: 'Unlimited parts. Every material and joint is on the palette below.',
    budget: 99,
    free: true,
    view: { x: 0, y: 380, w: 1700 },
    build() {
      return {
        bodies: [slab(0, 760, 3000, 300), ...clutter()],
        check() {
          return { status: 'running', progress: 0, readout: 'Free play' };
        },
      };
    },
  },
];

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) ?? LEVELS[0];
}
