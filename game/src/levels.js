// The workshop challenges. A level owns its terrain, the cargo it spawns, the
// part budget, the goal areas the renderer draws, and a check() that reads the live
// simulation and says when the challenge is cleared or has failed.

import { Body, boxVerts } from './physics/body.js';
import { MATERIALS } from './config.js';
import { createCargo, createCargoBall } from './parts.js';

/** A static slab of terrain: a rectangle of stone at a position, optionally tilted. */
function slab(x, y, w, h, angle = 0, material = 'stone') {
  const m = MATERIALS[material] ?? MATERIALS.stone;
  return new Body({
    shape: 'poly',
    verts: boxVerts(w / 2, h / 2),
    x,
    y,
    angle,
    kind: 'static',
    friction: 0.92,
    restitution: 0.02,
    material: 'stone',
    tag: 'terrain',
  });
}

const still = (body, limit = 55) => Math.hypot(body.vel.x, body.vel.y) < limit;

/** The four challenges plus the free bench, in board order. */
export const LEVELS = [
  {
    id: 'ravine',
    name: 'Span the Ravine',
    subtitle: 'Chapter 1 · Bridge work',
    goal: 'Roll the steel payload into the landing bay across the ravine.',
    hint: 'Weld planks into a deck across the gap, then shove the payload across.',
    budget: 9,
    view: { x: 60, y: 400, w: 1500 },
    build() {
      // The ravine: two cliff tops at y = 540 with a 16-deep seating notch cut at
      // each lip, so a plank deck laid in the notches sits flush with the ground.
      const bodies = [
        slab(-510, 710, 620, 340), // left cliff, top face at y = 540
        slab(-180, 696, 40, 280), // left seating notch, floor at y = 556
        slab(180, 696, 40, 280), // right seating notch, floor at y = 556
        slab(575, 710, 750, 340), // right cliff, top face at y = 540
        slab(640, 490, 20, 100), // backstop post at the end of the landing bay
        slab(-404, 526, 24, 28), // kerb behind the payload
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
    subtitle: 'Chapter 2 · Demolition',
    goal: 'Flatten the concrete stack: knock five blocks below the red line.',
    hint: 'Build a ramp and send a weight into it, or bolt a charge to the base.',
    budget: 9,
    view: { x: 690, y: 440, w: 1040 },
    build() {
      const bodies = [slab(60, 700, 2400, 220)]; // floor, top face at y = 590
      const tower = [];
      for (let i = 0; i < 7; i += 1) {
        const block = new Body({
          shape: 'poly',
          verts: boxVerts(23, 23),
          x: 640 + (i % 2 === 0 ? 0 : 1.5),
          y: 567 - i * 47,
          density: MATERIALS.stone.density,
          friction: 0.85,
          restitution: 0.02,
          material: 'stone',
          tag: 'tower',
        });
        bodies.push(block);
        tower.push(block);
      }
      return {
        bodies,
        tower,
        goalLine: { y: 470, from: 480, to: 820, label: 'COLLAPSE LINE' },
        check(state) {
          const down = state.tower.filter((b) => b.pos.y > 470).length;
          const standing = state.tower.filter((b) => b.pos.y < 470 && Math.abs(b.vel.y) < 20).length;
          if (state.time > 0.6 && down >= 5) {
            return { status: 'cleared', reason: `${down} of 7 blocks down` };
          }
          return {
            status: 'running',
            progress: down / 5,
            readout: `${down} of 5 blocks down`,
            _standing: standing,
          };
        },
      };
    },
  },
  {
    id: 'highrise',
    name: 'Raise the High-Rise',
    subtitle: 'Chapter 3 · Structures',
    goal: 'Stack a structure whose top passes the target beam and holds still.',
    hint: 'Wide footing, narrow top. Weld the joints so the tower does not fold.',
    budget: 12,
    view: { x: -40, y: 350, w: 1560 },
    build() {
      const bodies = [slab(0, 700, 2400, 220)]; // floor, top face at y = 590
      return {
        bodies,
        goalLine: { y: 250, from: -240, to: 240, label: 'TARGET HEIGHT' },
        check(state) {
          const parts = state.bodies.filter((b) => b.tag === 'part');
          if (parts.length === 0) return { status: 'running', progress: 0, readout: 'Nothing built yet' };
          const highest = Math.min(...parts.map((b) => b.aabb.minY));
          const reached = highest < 250;
          const calm = Math.hypot(...parts.map((b) => b.vel.x)) < 400 && parts.every((b) => Math.hypot(b.vel.x, b.vel.y) < 40);
          if (reached && calm && state.holdTimer > 1.4) {
            return { status: 'cleared', reason: `Top of the tower at ${Math.round(590 - highest)} units` };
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
    id: 'freight',
    name: 'Float the Freight',
    subtitle: 'Chapter 4 · Lift',
    goal: 'Lift the cargo crate onto the mesa and set it in the landing zone.',
    hint: 'Lift bags pull up. Rope two of them to the crate and steer with a shove.',
    budget: 10,
    view: { x: 120, y: 380, w: 1600 },
    build() {
      const bodies = [
        slab(60, 780, 2400, 240), // floor, top face at y = 660
        slab(700, 560, 520, 520), // mesa, top face at y = 300
      ];
      const cargo = createCargo(-260, 620);
      return {
        bodies,
        cargo,
        goalAreas: [{ x: 620, y: 300, w: 300, h: 120, label: 'LANDING' }],
        check(state) {
          const c = state.cargo;
          if (!c || c.destroyed) return { status: 'failed', reason: 'Cargo lost' };
          if (c.pos.y > 1000) return { status: 'failed', reason: 'Cargo fell' };
          const inside = c.pos.x > 620 - 150 && c.pos.x < 620 + 150 && c.pos.y < 340;
          if (inside && still(c, 45)) return { status: 'cleared', reason: 'Freight delivered' };
          return {
            status: 'running',
            progress: Math.max(0, Math.min(1, (620 - c.pos.y) / 320)),
            readout: inside ? 'Almost there: let it settle' : `Height ${Math.round(660 - c.pos.y)} / 320`,
          };
        },
      };
    },
  },
  {
    id: 'yard',
    name: 'The Yard',
    subtitle: 'Free bench · no goal',
    goal: 'No goal. Build whatever you like and press play.',
    hint: 'Unlimited parts. Drag the view with the wheel, right-click to scrap a part.',
    budget: 99,
    free: true,
    view: { x: 0, y: 380, w: 1700 },
    build() {
      return {
        bodies: [slab(0, 760, 3000, 300)],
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
