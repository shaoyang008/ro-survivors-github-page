const playerLifecycles = new WeakMap();

export function captureNinjaSkillScene(game, key, cleanup) {
  const player = game.player;
  let lifecycle = playerLifecycles.get(player);
  if (!lifecycle) {
    lifecycle = { death: 0, cleanups: new Map() };
    const nativeDie = player.die;
    if (typeof nativeDie !== "function") throw new Error("Missing native player death method");
    if (!Array.isArray(game.cleanup)) throw new Error("Missing native game cleanup registry");
    playerLifecycles.set(player, lifecycle);
    // Combat ticks can stop while dead, so invalidate before a revival.
    const wrappedDie = function(...args) {
      try {
        return nativeDie.apply(this, args);
      } finally {
        lifecycle.death++;
        for (const clear of lifecycle.cleanups.values()) clear(game);
      }
    };
    player.die = wrappedDie;
    game.cleanup.push(() => {
      for (const clear of lifecycle.cleanups.values()) clear(game, "destroy");
      lifecycle.cleanups.clear();
      if (player.die === wrappedDie) player.die = nativeDie;
      playerLifecycles.delete(player);
    });
  }
  lifecycle.cleanups.set(key, cleanup);
  return {
    lifecycle,
    death: lifecycle.death,
    revivesUsed: game.revivesUsed,
    player,
    stage: game.stageId,
    map: game.map,
    walk: game.walk,
    lowerFloor: game.lowerFloor,
    towerFloor: game.endless?.wave?.n
  };
}

export function isNinjaSkillSceneCurrent(game, scene) {
  return scene.lifecycle.death === scene.death &&
    game.player === scene.player && !game.player.dead &&
    game.revivesUsed === scene.revivesUsed &&
    game.state !== "over" && game.state !== "cutscene" &&
    game.stageId === scene.stage && game.map === scene.map &&
    game.walk === scene.walk && game.lowerFloor === scene.lowerFloor &&
    game.endless?.wave?.n === scene.towerFloor;
}

export function installNinjaSkillSceneCleanup(skill, cleanup) {
  const nativeClearScene = skill.clearScene;
  skill.clearScene = function(game, ...args) {
    try {
      return nativeClearScene.call(this, game, ...args);
    } finally {
      cleanup(game);
    }
  };
}
