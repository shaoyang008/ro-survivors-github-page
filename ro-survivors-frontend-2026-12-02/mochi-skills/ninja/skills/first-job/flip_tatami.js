import { CHUNIN_JOB, NINJA_JOB } from "../../progression.js";

var flipTatamiStats = Object.freeze({
  cooldown: 15,
  damage: 55,
  damagePerRank: 0.2,
  radius: 130,
  radiusPerRank: 0.05,
  barrierAbsorptionPercent: 0.1,
  barrierSeconds: 4,
  sound: "nj_tatami_gaeshi"
});
var FLIP_TATAMI_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_tatami_gaeshi/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
const wards = new WeakMap();
const observers = new WeakMap();
const currentArrow = new WeakMap();
const cleanupRegistered = new WeakSet();
const wardBuff = "ninjaTatamiWard";
const visualConfig = Object.freeze({lowCapacity:0.3, flashSeconds:0.15});
let wardVisualFactory = null;
const tatamiRadius = 150;
const tatamiCooldown = 0.5;
const tatamiPercent = rank => 80 + 10 * Math.min(4,rank-1);
const tatamiTexts = {
  en: rank => `Reversal Wave: blocking a projectile emits a radius-${tatamiRadius} shockwave for ${tatamiPercent(rank)}% of Flip Tatami damage. Cooldown ${tatamiCooldown}s. A breaking hit emits one double-strength wave instead, even during cooldown.`,
  "zh-TW": rank => `震返之術：護壁吸收投射物傷害時，向周圍釋放半徑 ${tatamiRadius} 的震波，造成榻榻米攻擊 ${tatamiPercent(rank)}% 的傷害。冷卻 ${tatamiCooldown} 秒。破盾時改為一次雙倍震波，無視冷卻。`
};
const tatamiDeity = {
  name:{en:"Reversal Wave","zh-TW":"震返之術"},
  description:{en:tatamiTexts.en(1),"zh-TW":tatamiTexts["zh-TW"](1)},
  texts:[tatamiTexts], effects:()=>[{text:tatamiTexts.en,mod(){}}]
};

export function setTatamiWardVisualFactory(factory) {
  if (factory !== null && typeof factory !== "function") throw new TypeError("Invalid Tatami ward visual factory");
  wardVisualFactory = factory;
}

export function getTatamiWardState(game) {
  const ward = wards.get(game);
  if (!ward) return Object.freeze({
    active:false, initialCapacity:0, remainingCapacity:0, remainingDuration:0,
    expiresAt:null, lastAbsorptionAt:null, terminationReason:null
  });
  const reason = ward.reason ?? (game.player.dead ? "death" :
    game.state === "over" ? "session-ended" :
    ward.left <= 0 ? "depleted" : game.time >= ward.until ? "expired" : null);
  const active = reason === null;
  return Object.freeze({
    active, initialCapacity:ward.initial, remainingCapacity:ward.left,
    remainingDuration:active ? Math.max(0,ward.until-game.time) : 0,
    expiresAt:ward.until, lastAbsorptionAt:ward.lastAbsorptionAt, terminationReason:reason,
    position:Object.freeze({x:game.player.x,y:game.player.y}),
    lowCapacity:active && ward.left/ward.initial < visualConfig.lowCapacity,
    flashing:active && ward.lastAbsorptionAt !== null &&
      game.time-ward.lastAbsorptionAt < visualConfig.flashSeconds
  });
}

function endWard(game, reason) {
  const ward = wards.get(game);
  if (!ward || ward.reason) return;
  ward.reason = reason;
  if (game.buffs.get(wardBuff) === ward.buff) game.clearBuff(wardBuff);
  ward.visual?.dispose(getTatamiWardState(game));
  ward.visual = null;
}

function observe(game) {
  if ((game.classDef?.id !== NINJA_JOB && game.classDef?.id !== CHUNIN_JOB) || observers.has(game) ||
      typeof game.enemyArrow !== "function" || !Array.isArray(game.fx)) return;
  const original = game.enemyArrow;
  const own = Object.getOwnPropertyDescriptor(game,"enemyArrow");
  const activeBuffs = game.activeBuffs;
  const ownActiveBuffs = Object.getOwnPropertyDescriptor(game,"activeBuffs");
  function readBuffs(...args) {
    const ward = wards.get(game);
    if (ward && !ward.reason) {
      const state = getTatamiWardState(game);
      if (!state.active) endWard(game,state.terminationReason);
    }
    return activeBuffs.apply(this,args);
  }
  function launch(source,...args) {
    const index = game.fx.length;
    const result = original.call(this,source,...args);
    const arrow = game.fx[index];
    if (this === game && observers.get(game) === cleanup && game.fx.length === index+1 && arrow?.anchor && arrow.upright &&
        typeof arrow.update === "function" && source) {
      const update = arrow.update;
      arrow.update = function(...params) {
        if (observers.get(game) !== cleanup) return update.apply(this,params);
        const previous = currentArrow.get(game);
        currentArrow.set(game,{source, consumed:false});
        try { return update.apply(this,params); }
        finally {
          if (previous) currentArrow.set(game,previous);
          else currentArrow.delete(game);
        }
      };
    }
    return result;
  }
  function cleanup(reason = "session-ended") {
    if (game.enemyArrow === launch) {
      if (own) Object.defineProperty(game,"enemyArrow",own);
      else delete game.enemyArrow;
    }
    if (game.activeBuffs === readBuffs) {
      if (ownActiveBuffs) Object.defineProperty(game,"activeBuffs",ownActiveBuffs);
      else delete game.activeBuffs;
    }
    observers.delete(game);
    endWard(game,reason);
    currentArrow.delete(game);
  }
  game.enemyArrow = launch;
  if (typeof activeBuffs === "function") game.activeBuffs = readBuffs;
  observers.set(game,cleanup);
  if (!cleanupRegistered.has(game)) {
    game.cleanup.push(() => observers.get(game)?.("session-ended"));
    cleanupRegistered.add(game);
  }
}

export function raiseWard(game,weapon,stats,damage) {
  observe(game);
  let previous = wards.get(game);
  if (previous && !getTatamiWardState(game).active && !previous.reason) {
    endWard(game,getTatamiWardState(game).terminationReason);
  }
  previous = wards.get(game);
  const initial = Math.floor(game.stats.maxHp*(stats.barrierAbsorptionPercent + (game.stats.ext?.ninja_tatami_capacity ?? 0)));
  const ward = {
    weapon, damage, until:game.time+stats.barrierSeconds,
    initial, left:initial, lastAbsorptionAt:null, reason:null,
    nextWave:previous?.nextWave ?? 0, visual:previous?.visual ?? null
  };
  game.addBuff(wardBuff,initial,stats.barrierSeconds,weapon.id);
  ward.buff = game.buffs.get(wardBuff);
  wards.set(game,ward);
  if (initial <= 0) {
    endWard(game,"depleted");
    return;
  }
  if (!ward.visual && wardVisualFactory) ward.visual = wardVisualFactory(game,getTatamiWardState(game));
  ward.visual?.update(getTatamiWardState(game));
}

function retaliate(game,engine,ward,rank,broken) {
  const {x,y} = game.player;
  const damage = ward.damage * tatamiPercent(rank)/100 * (broken ? 2 : 1);
  const weapon = ward.weapon;
  const power = weapon.power(game);
  const radius = tatamiRadius * game.stats.areaMult;
  game.schedule(0,() => {
    if (game.player.dead || game.state === "over") return;
    if (engine.sharedFxAvailable?.()) engine.sharedFx(game).frameSequence({
      manifestUrl:new URL("../../../../assets/wave/manifest.json",import.meta.url).href,
      anchor:{x,y},ground:true,scale:radius/136
    });
    for (const e of game.enemiesInRadius(x,y,radius)) {
      if (!e.dead && !e.removed && !(e.hiddenUntil > game.time)) {
        game.damageEnemy(e,damage,{src:weapon.id,part:"Reversal Wave",power,fromX:x,fromY:y});
      }
    }
  });
}

export function installTatamiHooks(hooks,engine) {
  hooks.tick.push(game => {
    const ward = wards.get(game);
    const weapon = (game.classDef?.id === NINJA_JOB || game.classDef?.id === CHUNIN_JOB) &&
      !game.player.dead && game.state !== "over" &&
      game.weapons?.find(w => w.id === "flip_tatami");
    if (weapon) observe(game);
    else observers.get(game)?.(game.player.dead ? "death" : game.state === "over" ? "session-ended" : "weapon-removed");
    if (ward && !ward.reason) {
      if (ward.weapon !== weapon) endWard(game,game.player.dead ? "death" : game.state === "over" ? "session-ended" : "weapon-removed");
      else if (game.time >= ward.until) endWard(game,"expired");
      else ward.visual?.update(getTatamiWardState(game));
    }
  });
  hooks.hurt.push((game,damage,source) => {
    const ward = wards.get(game);
    const arrow = currentArrow.get(game);
    if (!arrow || arrow.source !== source || arrow.consumed) return damage;
    arrow.consumed = true;
    if (!ward || !source || damage <= 0 ||
        game.player.dead || game.time >= ward.until || ward.left <= 0 ||
        !game.weapons.includes(ward.weapon) || game.canUseRunWeapon?.(ward.weapon) === false) return damage;
    const absorbed = Math.min(damage,ward.left);
    ward.left -= absorbed;
    ward.lastAbsorptionAt = game.time;
    if (game.buffs.get(wardBuff) === ward.buff) ward.buff.value = ward.left;
    const broken = ward.left === 0;
    const rank = game.runItems.deityLevel(ward.weapon.id);
    if (rank > 0 && (broken || game.time >= ward.nextWave)) {
      ward.nextWave = game.time + tatamiCooldown;
      retaliate(game,engine,ward,rank,broken);
    }
    if (broken) endWard(game,"depleted");
    else ward.visual?.update(getTatamiWardState(game));
    return damage-absorbed;
  });
}

function tatamiClamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

export function installTatamiWardVisual(engine) {
  setTatamiWardVisualFactory((game, state) => {
    if (!engine.sharedFxAvailable?.()) return null;
    const runtime = engine.sharedFx(game);
    const loopNames = ["loop_back", "loop_front"];
    const zone = {expiresAt: state.expiresAt};
    const loops = loopNames.map((name) => runtime.frameSequence({
      manifestUrl: new URL(`../../../../assets/str/str_tatami_ward/${name}/manifest.json`, import.meta.url).href,
      anchor: {x: state.position.x, y: state.position.y},
      ground: true,
      zone,
      onError: (error) => console.warn(`[tatami-ward-${name}]`, error)
    })).filter(Boolean);
    if (!loops.length) return null;

    const hitEffects = new Set();
    let lastAbsorptionAt = state.lastAbsorptionAt;
    let currentState = state;
    let disposed = false;
    const loopUpdates = loops.map((loop) => {
      const update = loop.update;
      loop.update = function(deltaMs) {
        if (disposed) return true;
        const loopFinished = update.call(loop, deltaMs);
        if (disposed) return loopFinished;
        const remaining = currentState.expiresAt === null ? 0 : Math.max(0, currentState.expiresAt - game.time);
        if (remaining < 0.2) loop.view.alpha = tatamiClamp(remaining / 0.2, 0, 1);
        if (currentState.lowCapacity) {
          loop.view.alpha *= 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(game.time * 6));
        }
        return loopFinished;
      };
      return {loop, update};
    });
    function updateLoops(deltaMs) {
      if (disposed) return true;
      const remaining = currentState.expiresAt === null ? 0 : Math.max(0, currentState.expiresAt - game.time);
      let finished = true;
      for (const {loop, update} of loopUpdates) {
        if (disposed) break;
        const loopFinished = update.call(loop, deltaMs);
        finished = finished && loopFinished;
        if (remaining < 0.2) loop.view.alpha = tatamiClamp(remaining / 0.2, 0, 1);
        if (currentState.lowCapacity) {
          loop.view.alpha *= 0.82 + 0.18 * (0.5 + 0.5 * Math.sin(game.time * 6));
        }
      }
      return finished;
    }

    return {
      update(nextState) {
        if (disposed) return;
        currentState = nextState;
        zone.expiresAt = nextState.expiresAt;
        for (const loop of loops) {
          loop.anchor.x = nextState.position.x;
          loop.anchor.y = nextState.position.y;
        }
        if (nextState.lastAbsorptionAt !== null && nextState.lastAbsorptionAt !== lastAbsorptionAt) {
          lastAbsorptionAt = nextState.lastAbsorptionAt;
          const hit = runtime.frameSequence({
            manifestUrl: new URL("../../../../assets/str/str_tatami_ward/hit/manifest.json", import.meta.url).href,
            anchor: {x: nextState.position.x, y: nextState.position.y},
            ground: true,
            onError: (error) => console.warn("[tatami-ward-hit]", error)
          });
          if (hit) {
            hitEffects.add(hit);
            const updateHit = hit.update;
            hit.update = function(hitDeltaMs) {
              const hitFinished = updateHit.call(hit, hitDeltaMs);
              if (hitFinished) hitEffects.delete(hit);
              return hitFinished;
            };
          }
        }
        if (nextState.active) updateLoops(0);
      },
      dispose(nextState) {
        if (disposed) return;
        disposed = true;
        for (const loop of loops) loop.destroy();
        for (const hit of hitEffects) hit.destroy();
        hitEffects.clear();
        if (nextState.terminationReason === "depleted") {
          runtime.frameSequence({
            manifestUrl: new URL("../../../../assets/str/str_tatami_ward/break/manifest.json", import.meta.url).href,
            anchor: {x: nextState.position.x, y: nextState.position.y},
            ground: true,
            onError: (error) => console.warn("[tatami-ward-break]", error)
          });
        }
      }
    };
  });
}
var flipTatamiSkill = {
  schemaVersion: 1,
  id: "flip_tatami",
  job: "ninja",
  legacyName: "Flip Tatami",
  name: { en: "Flip Tatami (Tatami Gaeshi)", "zh-TW": "榻榻米攻擊（Tatami Gaeshi）" },
  localization: { mode: "authored" },
  icon: "nj_tatamigaeshi",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "Strike enemies around you with a physical area attack. Gain a non-stacking 4s barrier absorbing enemy projectiles up to 10% of maximum HP." : `+${Math.round(flipTatamiStats.damagePerRank * 100)}% damage and +${Math.round(flipTatamiStats.radiusPerRank * 100)}% area.`,
    "zh-TW": (rank) => rank === 1 ? "以玩家為中心發動物理範圍攻擊，並展開持續 4 秒的護壁，可吸收相當於最大生命 10% 的敵方投射物傷害。護壁不疊加。" : `傷害 +${Math.round(flipTatamiStats.damagePerRank * 100)}%，範圍 +${Math.round(flipTatamiStats.radiusPerRank * 100)}%。`,
    legacy: () => "Strike enemies around you."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "aoe",
    tags: ["aura", "area", "melee", "physical", "neutral"]
  },
  stats: flipTatamiStats,
  upgrades: [],
  deity: tatamiDeity,
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    const weapon = new engine.AuraSkill(id, {
      cast: (game, radius, ticks, interval, damage) => raiseWard(game,weapon,stats2,damage),
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radius, stats2.radiusPerRank),
      sound: stats2.sound,
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...FLIP_TATAMI_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[flip-tatami-visual]", error)
          });
        }
        return null;
      }
    });
    return weapon;
  }
};

export { flipTatamiSkill, tatamiDeity };
