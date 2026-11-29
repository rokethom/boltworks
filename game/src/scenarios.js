// The builds the screenshot scenes use, written as plain data so the same recipe
// drives the browser scenes and the headless check: level, placed parts, the links
// between them, and the timed events of the run that follows.

export const SCENES = {
  // A half-finished bridge over the ravine, ghost plank in hand.
  'bridge-build': {
    level: 'ravine',
    parts: [
      { type: 'plank', x: -144, y: 548 },
      { type: 'plank', x: -48, y: 548 },
      { type: 'plank', x: 48, y: 548 },
    ],
    links: [
      { kind: 'weld', a: 0, b: 1 },
      { kind: 'weld', a: 1, b: 2 },
    ],
    tool: 'plank',
    ghost: { x: 144, y: 548, angle: 0 },
    mode: 'build',
  },

  // The crate crossing the finished bridge, dust under the wheels-to-be.
  'bridge-cross': {
    level: 'ravine',
    parts: [
      { type: 'plank', x: -144, y: 548 },
      { type: 'plank', x: -48, y: 548 },
      { type: 'plank', x: 48, y: 548 },
      { type: 'plank', x: 144, y: 548 },
    ],
    links: [
      { kind: 'weld', a: 0, b: 1 },
      { kind: 'weld', a: 1, b: 2 },
      { kind: 'weld', a: 2, b: 3 },
    ],
    script: [
      { at: 0.3, do: 'shove', x: -350, y: 514 },
      { at: 1.5, do: 'shove', x: 150, y: 530 },
    ],
    duration: 1.05,
  },

  // The crate in the landing zone, challenge cleared.
  'bridge-clear': {
    level: 'ravine',
    parts: [
      { type: 'plank', x: -144, y: 548 },
      { type: 'plank', x: -48, y: 548 },
      { type: 'plank', x: 48, y: 548 },
      { type: 'plank', x: 144, y: 548 },
    ],
    links: [
      { kind: 'weld', a: 0, b: 1 },
      { kind: 'weld', a: 1, b: 2 },
      { kind: 'weld', a: 2, b: 3 },
    ],
    script: [
      { at: 0.3, do: 'shove', x: -350, y: 514 },
      { at: 1.5, do: 'shove', x: 150, y: 530 },
      
    ],
    duration: 9,
    stopOnResult: true,
    settle: 0.9,
  },

  // A charge takes the base out from under the concrete stack.
  'stack-blast': {
    level: 'stack',
    parts: [
      { type: 'bomb', x: 588, y: 566 },
      { type: 'bomb', x: 592, y: 470 },
      { type: 'bomb', x: 596, y: 372 },
    ],
    links: [],
    script: [
      { at: 0.24, do: 'explode', index: 2 },
      { at: 0.34, do: 'explode', index: 1 },
      { at: 0.44, do: 'explode', index: 0 },
    ],
    duration: 0.52,
  },

};

/** Parts a scene names that do not exist in the catalogue are skipped, not fatal. */
export function sceneList() {
  return Object.keys(SCENES);
}
