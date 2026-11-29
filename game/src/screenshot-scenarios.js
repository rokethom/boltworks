// The four builds the screenshot scenes use, written as plain data so the same
// recipe drives the browser scenes and the headless check: level, camera, placed
// parts, the links between them, and the timed events of the run that follows.
// Every scene ends on a resolved challenge, so the frame carries a real result.

export const SCENES = {
  // Cover: a braced truss bridge over the ravine, the payload rolling into the bay.
  'span-clear': {
    level: 'ravine',
    view: { x: 120, y: 500, w: 1120 },
    parts: [
      { type: 'plank', x: -144, y: 548 },
      { type: 'plank', x: -48, y: 548 },
      { type: 'plank', x: 48, y: 548 },
      { type: 'plank', x: 144, y: 548 },
      { type: 'truss', x: 0, y: 572 },
    ],
    links: [
      { kind: 'weld', a: 0, b: 1 },
      { kind: 'weld', a: 1, b: 2 },
      { kind: 'weld', a: 2, b: 3 },
      { kind: 'weld', a: 4, b: 1, anchor: { x: -48, y: 560 } },
      { kind: 'weld', a: 4, b: 2, anchor: { x: 48, y: 560 } },
    ],
    script: [
      { at: 0.3, do: 'shove', x: -350, y: 514 },
      { at: 1.5, do: 'shove', x: 150, y: 530 },
    ],
    duration: 10,
    stopOnResult: true,
    settle: 1.1,
  },

  // Demolition: four charges walk up the stack and the tower goes down in dust.
  'stack-clear': {
    level: 'stack',
    view: { x: 660, y: 380, w: 820 },
    parts: [
      { type: 'bomb', x: 586, y: 566 },
      { type: 'bomb', x: 590, y: 520 },
      { type: 'bomb', x: 594, y: 470 },
      { type: 'bomb', x: 598, y: 420 },
    ],
    links: [],
    script: [
      { at: 0.24, do: 'explode', index: 3 },
      { at: 0.32, do: 'explode', index: 2 },
      { at: 0.4, do: 'explode', index: 1 },
      { at: 0.48, do: 'explode', index: 0 },
    ],
    duration: 2.6,
    stopOnResult: true,
    settle: 0.25,
  },

  // Structures: a two-column steel frame braced by three trusses, welded solid.
  'highrise-clear': {
    level: 'highrise',
    view: { x: 0, y: 300, w: 1050 },
    parts: [
      { type: 'beam', x: -90, y: 506, angle: Math.PI / 2 },
      { type: 'beam', x: 90, y: 506, angle: Math.PI / 2 },
      { type: 'beam', x: -90, y: 338, angle: Math.PI / 2 },
      { type: 'beam', x: 90, y: 338, angle: Math.PI / 2 },
      { type: 'truss', x: 0, y: 422 },
      { type: 'truss', x: 0, y: 254 },
      { type: 'truss', x: 0, y: 230 },
    ],
    links: [
      { kind: 'weld', a: 0, b: 2, anchor: { x: -90, y: 422 } },
      { kind: 'weld', a: 1, b: 3, anchor: { x: 90, y: 422 } },
      { kind: 'weld', a: 4, b: 2, anchor: { x: -60, y: 422 } },
      { kind: 'weld', a: 4, b: 3, anchor: { x: 60, y: 422 } },
      { kind: 'weld', a: 5, b: 2, anchor: { x: -60, y: 254 } },
      { kind: 'weld', a: 5, b: 3, anchor: { x: 60, y: 254 } },
      { kind: 'weld', a: 6, b: 2, anchor: { x: -60, y: 240 } },
      { kind: 'weld', a: 6, b: 3, anchor: { x: 60, y: 240 } },
    ],
    duration: 6,
    stopOnResult: true,
    settle: 0.8,
  },

  // Failure: a bolted deck sags and the payload never crosses before the clock runs out.
  'span-fail': {
    level: 'ravine',
    view: { x: 120, y: 500, w: 1120 },
    parts: [
      { type: 'plank', x: -144, y: 548 },
      { type: 'plank', x: -48, y: 548 },
      { type: 'plank', x: 48, y: 548 },
      { type: 'plank', x: 144, y: 548 },
    ],
    links: [
      { kind: 'bolt', a: 0, b: 1 },
      { kind: 'bolt', a: 1, b: 2 },
      { kind: 'bolt', a: 2, b: 3 },
    ],
    script: [
      { at: 0.3, do: 'shove', x: -350, y: 514 },
    ],
    duration: 23,
    stopOnResult: true,
    settle: 0.5,
  },
};

/** Names of the scenes, for tools and the shot URL check. */
export function sceneList() {
  return Object.keys(SCENES);
}
