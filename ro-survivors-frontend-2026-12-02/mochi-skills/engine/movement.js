// Voluntary player movement events. The native loop reports one step per frame
// before warps are applied, so teleports and forced displacement never arrive here.
const listeners = new Set();

export function onPlayerMoved(listener) {
  if (typeof listener !== "function") throw new TypeError("Invalid player movement listener");
  listeners.add(listener);
}

export function playerMoved(game, fromX, fromY, unitsPerMeter) {
  for (const listener of listeners) listener(game, fromX, fromY, unitsPerMeter);
}
