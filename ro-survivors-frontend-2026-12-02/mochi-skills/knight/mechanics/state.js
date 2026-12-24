// Per-run Knight state. A WeakMap keeps it off the native game object and out of saves.
const states = new WeakMap();

function createState() {
  return {
    quicken: { riposteAt: 0, scars: [] },
    bowling: { rhythmAt: -1 },
    boomerang: { tracked: [], marker: null },
    riding: {
      active: false, stepped: false, movedAt: -Infinity, heading: { x: 1, y: 0 },
      touching: new Set(), records: new WeakMap(),
      speedStacks: 0, speedUntil: 0, chargeDistance: 0, ironAt: 0, wingClock: 0
    },
    brandish: null
  };
}

export function knightState(game) {
  let state = states.get(game);
  if (!state) states.set(game, state = createState());
  return state;
}

export function resetKnightState(game) {
  states.delete(game);
}
