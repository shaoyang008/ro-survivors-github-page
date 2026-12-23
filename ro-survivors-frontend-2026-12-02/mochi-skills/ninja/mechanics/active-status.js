const states = new WeakMap();

function collection() {
  return { members: new Set(), ordered: [], cursor: -1, iterating: false, currentPosition: -1 };
}

function stateFor(game) {
  let state = states.get(game);
  if (state) return state;
  if (!Array.isArray(game.cleanup)) throw new Error("Missing native game cleanup registry");
  state = {
    marks: collection(),
    bleeds: collection(),
    enemies: null,
    indexedLength: 0,
    positions: new WeakMap(),
    batchDepth: 0,
    restore: null
  };
  states.set(game, state);
  game.cleanup.push(() => {
    state.marks.members.clear();
    state.marks.ordered.length = 0;
    state.bleeds.members.clear();
    state.bleeds.ordered.length = 0;
    if (state.restore && game.restore === state.restore.wrapper) {
      if (state.restore.own) Object.defineProperty(game, "restore", state.restore.own);
      else delete game.restore;
    }
    state.enemies = null;
    states.delete(game);
  });
  return state;
}

function removeFromCollection(group, enemy) {
  if (!group.members.delete(enemy)) return;
  const index = group.ordered.indexOf(enemy);
  if (index < 0) throw new Error("Invalid Ninja active status collection");
  group.ordered.splice(index, 1);
  if (group.iterating && index <= group.cursor) group.cursor--;
}

function releaseEnemyIndexIfIdle(state) {
  if (state.marks.members.size || state.bleeds.members.size) return;
  state.enemies = null;
  state.indexedLength = 0;
  state.positions = new WeakMap();
}

function syncEnemies(game, state) {
  const enemies = game.enemies;
  if (!Array.isArray(enemies)) throw new Error("Missing native enemy list");
  let rebuild = state.enemies !== enemies || enemies.length < state.indexedLength;
  if (!rebuild) {
    for (const group of [state.marks, state.bleeds]) {
      for (const enemy of group.ordered) {
        const index = state.positions.get(enemy);
        if (index !== undefined && enemies[index] !== enemy) {
          rebuild = true;
          break;
        }
      }
      if (rebuild) break;
    }
  }
  if (rebuild) {
    state.enemies = enemies;
    state.indexedLength = 0;
    state.positions = new WeakMap();
  }
  for (let index = state.indexedLength; index < enemies.length; index++) {
    state.positions.set(enemies[index], index);
  }
  state.indexedLength = enemies.length;
  if (rebuild) {
    for (const group of [state.marks, state.bleeds]) {
      for (let index = group.ordered.length - 1; index >= 0; index--) {
        const enemy = group.ordered[index];
        if (state.positions.get(enemy) === undefined) {
          if (group === state.marks) delete enemy.ninjaWaterSlowUntil;
          removeFromCollection(group, enemy);
        }
      }
    }
  }
}

export function trackNinjaStatus(game, kind, enemy) {
  const state = stateFor(game);
  const group = state[kind];
  if (!group) throw new Error(`Unknown Ninja status collection: ${kind}`);
  if (group.members.has(enemy)) return;
  if (!state.batchDepth || state.enemies !== game.enemies || state.indexedLength !== game.enemies.length) {
    syncEnemies(game, state);
  }
  let position = state.positions.get(enemy);
  if (position === undefined || game.enemies[position] !== enemy) {
    state.enemies = null;
    syncEnemies(game, state);
    position = state.positions.get(enemy);
  }
  if (position === undefined) throw new Error("Ninja status target is not in the native enemy list");
  let low = 0, high = group.ordered.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (state.positions.get(group.ordered[middle]) < position) low = middle + 1;
    else high = middle;
  }
  group.members.add(enemy);
  group.ordered.splice(low, 0, enemy);
  if (group.iterating && position <= group.currentPosition) group.cursor++;
}

export function beginNinjaStatusBatch(game) {
  const state = stateFor(game);
  if (!state.batchDepth) syncEnemies(game, state);
  state.batchDepth++;
  return () => {
    state.batchDepth--;
    if (!state.batchDepth && states.get(game) === state) syncEnemies(game, state);
  };
}

export function untrackNinjaStatus(game, kind, enemy) {
  const state = states.get(game);
  if (state) {
    removeFromCollection(state[kind], enemy);
    releaseEnemyIndexIfIdle(state);
  }
}

export function forEachNinjaStatus(game, kind, callback) {
  const state = states.get(game);
  if (!state || !state[kind].ordered.length) return;
  syncEnemies(game, state);
  const group = state[kind];
  if (group.iterating) throw new Error("Reentrant Ninja status update");
  group.iterating = true;
  try {
    for (group.cursor = 0; group.cursor < group.ordered.length; group.cursor++) {
      const enemy = group.ordered[group.cursor];
      group.currentPosition = state.positions.get(enemy);
      callback(enemy);
    }
  } finally {
    group.cursor = -1;
    group.iterating = false;
    group.currentPosition = -1;
    releaseEnemyIndexIfIdle(state);
  }
}

export function installNinjaStatusLifecycle(hooks) {
  hooks.start.push(game => {
    const state = stateFor(game);
    if (state.restore) return;
    const nativeRestore = game.restore;
    if (typeof nativeRestore !== "function") throw new Error("Missing native game restore method");
    const own = Object.getOwnPropertyDescriptor(game, "restore");
    const wrapper = function(...args) {
      const result = nativeRestore.apply(this, args);
      state.marks.members.clear();
      state.marks.ordered.length = 0;
      state.bleeds.members.clear();
      state.bleeds.ordered.length = 0;
      state.enemies = null;
      for (const enemy of game.enemies) {
        if (enemy.ninjaBurnMark || enemy.ninjaFrostMark || enemy.ninjaConductionMarkUntil || enemy.ninjaWaterSlowUntil ||
            enemy.ninjaCrimsonPetalScatterBurn) trackNinjaStatus(game, "marks", enemy);
        if (enemy.ninjaShurikenBleeds) trackNinjaStatus(game, "bleeds", enemy);
      }
      return result;
    };
    state.restore = { own, wrapper };
    game.restore = wrapper;
  });
}
