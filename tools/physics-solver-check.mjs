// Headless smoke test for the physics core: stack a tower, roll a wheel down a
// slope, hang a plank from a bolt. Prints one line per check so a regression names
// the subsystem that broke. Usage: node tools/physics-check.mjs
import { World } from '../game/src/physics/physics-world.js';
import { Body, boxVerts } from '../game/src/physics/rigid-body.js';
import { BoltJoint, SpringJoint } from '../game/src/physics/joint-solver.js';
import { PHYSICS } from '../game/src/tuning-and-materials.js';

const DT = 1 / 120;
const run = (world, seconds) => {
  for (let i = 0; i < Math.round(seconds / DT); i += 1) world.step(DT);
};

function ground(world, y, width = 4000) {
  return world.add(new Body({
    shape: 'poly', verts: boxVerts(width / 2, 40), x: 0, y: y + 40,
    kind: 'static', friction: 0.9, material: 'stone',
  }));
}

// 1. A single box settles on the ground without sinking.
{
  const w = new World();
  ground(w, 500);
  const b = w.add(new Body({ verts: boxVerts(30, 15), x: 0, y: 400, density: 1 }));
  run(w, 2);
  const rest = 500 - b.pos.y;
  console.log(`box drop: y=${b.pos.y.toFixed(2)} rest=${rest.toFixed(2)} ${Math.abs(rest - 15) < 2.5 ? 'PASS' : 'FAIL'}`);
}

// 2. A five-box tower stays standing.
{
  const w = new World();
  ground(w, 500);
  const boxes = [];
  for (let i = 0; i < 5; i += 1) {
    boxes.push(w.add(new Body({ verts: boxVerts(28, 14), x: 0, y: 470 - i * 29, density: 1, friction: 0.8 })));
  }
  run(w, 3);
  const drift = Math.max(...boxes.map((b) => Math.abs(b.pos.x)));
  const top = Math.min(...boxes.map((b) => b.pos.y));
  console.log(`stack of 5: drift=${drift.toFixed(2)} topY=${top.toFixed(1)} ${drift < 3 && top < 380 ? 'PASS' : 'FAIL'}`);
}

// 3. A wheel rolls downhill and gains speed.
{
  const w = new World();
  const ramp = w.add(new Body({
    shape: 'poly', verts: boxVerts(400, 20), x: 0, y: 400, angle: 0.32,
    kind: 'static', friction: 0.9,
  }));
  const ball = w.add(new Body({ shape: 'circle', radius: 14, x: -160, y: 320, density: 1, friction: 1.1, restitution: 0.1 }));
  run(w, 1.5);
  console.log(`wheel on ramp: vx=${ball.vel.x.toFixed(1)} spin=${ball.angularVel.toFixed(2)} ${ball.vel.x > 40 && Math.abs(ball.angularVel) > 1 ? 'PASS' : 'FAIL'}`);
}

// 4. A bolt holds two planks: the lower one hanging from a static beam.
{
  const w = new World();
  const beam = w.add(new Body({ verts: boxVerts(60, 8), x: 0, y: 200, kind: 'static' }));
  const plank = w.add(new Body({ verts: boxVerts(50, 6), x: 40, y: 260, density: 1 }));
  w.addJoint(new BoltJoint(beam, plank, { x: 0, y: 200 }));
  run(w, 2);
  const swing = Math.hypot(plank.pos.x - 0, plank.pos.y - 250);
  console.log(`bolt pendulum: hangx=${plank.pos.x.toFixed(1)} hangy=${plank.pos.y.toFixed(1)} ${plank.pos.y > 240 && plank.pos.y < 280 ? 'PASS' : 'FAIL'}`);
}

// 5. A deep overlap resolves instead of exploding.
{
  const w = new World();
  ground(w, 500);
  const a = w.add(new Body({ verts: boxVerts(30, 30), x: 0, y: 480, density: 1 }));
  const b = w.add(new Body({ verts: boxVerts(30, 30), x: 4, y: 490, density: 1 }));
  run(w, 2);
  const sane = Number.isFinite(a.pos.y) && Number.isFinite(b.pos.y) && Math.abs(a.vel.x) < 500;
  console.log(`overlap resolve: a=${a.pos.x.toFixed(1)},${a.pos.y.toFixed(1)} b=${b.pos.x.toFixed(1)},${b.pos.y.toFixed(1)} ${sane ? 'PASS' : 'FAIL'}`);
}

// 6. Determinism: the same setup stepped twice gives the same numbers.
{
  const build = () => {
    const w = new World();
    ground(w, 500);
    for (let i = 0; i < 4; i += 1) w.add(new Body({ verts: boxVerts(24, 12), x: 10 * i, y: 460 - i * 25, density: 1 }));
    run(w, 2);
    return w.bodies.slice(1).map((b) => `${b.pos.x.toFixed(3)},${b.pos.y.toFixed(3)}`).join('|');
  };
  const a = build();
  const b = build();
  console.log(`determinism: ${a === b ? 'PASS' : 'FAIL'}`);
}

// 7. Joint breaking: a heavy load snaps a weak bolt.
{
  const w = new World();
  let broke = 0;
  w.onJointBreak = () => { broke += 1; };
  const beam = w.add(new Body({ verts: boxVerts(60, 8), x: 0, y: 100, kind: 'static' }));
  const heavy = w.add(new Body({ verts: boxVerts(40, 40), x: 0, y: 240, density: 6 }));
  w.addJoint(new BoltJoint(beam, heavy, { x: 0, y: 100 }, { breakForce: 400 }));
  run(w, 1.2);
  console.log(`weak bolt snaps: breaks=${broke} ${broke >= 1 ? 'PASS' : 'FAIL'}`);
}

// 8. A hinge folds inside its stops but does not spin free like a bolt.
{
  const w = new World();
  const beam = w.add(new Body({ verts: boxVerts(60, 8), x: 0, y: 200, kind: 'static' }));
  const plank = w.add(new Body({ verts: boxVerts(50, 6), x: 30, y: 250, density: 1 }));
  w.addJoint(new BoltJoint(beam, plank, { x: 0, y: 200 }, {
    kind: 'hinge', minAngle: PHYSICS.hinge.minAngle, maxAngle: PHYSICS.hinge.maxAngle,
    breakForce: PHYSICS.breakLoad.hinge,
  }));
  run(w, 2);
  const rel = Math.abs(plank.angle - beam.angle);
  console.log(`hinge stops: rel=${rel.toFixed(2)} limit=${PHYSICS.hinge.maxAngle} ${rel > 0.2 && rel <= PHYSICS.hinge.maxAngle + 0.06 ? 'PASS' : 'FAIL'}`);
}

// 9. A weld holds the same pair rigid: no relative rotation at all.
{
  const w = new World();
  const beam = w.add(new Body({ verts: boxVerts(60, 8), x: 0, y: 200, kind: 'static' }));
  const plank = w.add(new Body({ verts: boxVerts(50, 6), x: 30, y: 250, density: 1 }));
  w.addJoint(new BoltJoint(beam, plank, { x: 0, y: 200 }, { weld: true }));
  run(w, 2);
  const rel = Math.abs(plank.angle - beam.angle);
  console.log(`weld locks: rel=${rel.toFixed(4)} ${rel < 0.02 ? 'PASS' : 'FAIL'}`);
}

// 10. A spring stretches under a hanging weight but holds it up.
{
  const w = new World();
  const beam = w.add(new Body({ verts: boxVerts(60, 8), x: 0, y: 200, kind: 'static' }));
  const load = w.add(new Body({ verts: boxVerts(20, 20), x: 0, y: 300, density: 2 }));
  w.addJoint(new SpringJoint(beam, load, { x: 0, y: 200 }, { x: 0, y: 300 }, {
    kind: 'spring', restLength: 60, stiffness: PHYSICS.spring.stiffness, damping: PHYSICS.spring.damping,
  }));
  run(w, 2.5);
  const dist = load.pos.y - 200;
  console.log(`spring holds: dist=${dist.toFixed(1)} y=${load.pos.y.toFixed(1)} ${dist > 60 && dist < 240 ? 'PASS' : 'FAIL'}`);
}
