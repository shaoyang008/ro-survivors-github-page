import { applyNinjaFrostMark } from "../../mechanics/elemental-marks.js";
import { trackNinjaStatus } from "../../mechanics/active-status.js";
import { captureNinjaSkillScene, isNinjaSkillSceneCurrent, installNinjaSkillSceneCleanup } from "../../mechanics/skill-lifecycle.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { registerEnemyOutputModifier } from "../../../engine/enemy-output.js";
import { playGroundAtlas } from "../../../effects/ground-atlas.js";

const config = CHUNIN_TALENT_BALANCE.wateryEvasion;
const visualNames = [
  "water_appear", "water_loop", "pressure_overlay", "whirlpool_loop", "surge",
  "water_spray", "whirlpool_spray", "surge_spray"
];
const visualManifest = name => new URL(
  `../../../../assets/str/str_ninja_water_escape/${name}/manifest.json?v=5`, import.meta.url
).href;
const visualError = error => console.warn("[watery-evasion-visual]", error);

export function preloadWateryEvasionVisuals(game, engine) {
  if ((game.classDef?.id !== "ninja" && game.classDef?.id !== "chunin" &&
      !game.weapons?.some(weapon => weapon.id === "water_escape")) ||
      !engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  for (const name of visualNames) {
    void fx.preloadFrameSequence({ manifestUrl: visualManifest(name) }).catch(visualError);
  }
}

function applyNinjaCardModifiers(weapon, { area = false } = {}) {
  const nativeMod = weapon.mod;
  weapon.mod = function(game) {
    const mod = nativeMod.call(this, game);
    const damage = this.eff("devDamage");
    const cooldown = this.eff("devHaste");
    const areaBonus = area ? this.eff("devArea") : 0;
    return {
      ...mod,
      dmg: (1 + mod.dmg) * (1 + damage) - 1,
      cd: mod.cd + cooldown,
      area: mod.area + areaBonus
    };
  };
}

const states = new WeakMap();

function clearState(game) {
  const state = states.get(game);
  if (!state) return;
  for (const effect of [...state.effects]) effect.destroy();
  for (const enemy of state.slowed) delete enemy.ninjaWaterSlowUntil;
  states.delete(game);
}

function stateFor(game) {
  let state = states.get(game);
  if (state && !isNinjaSkillSceneCurrent(game, state.scene)) {
    clearState(game);
    state = null;
  }
  if (!state) {
    state = {
      scene: captureNinjaSkillScene(game, "water_escape", clearState),
      fields: [],
      effects: new Set(),
      nextMark: new WeakMap(),
      inside: new Set(),
      scratch: [],
      slowed: new Set(),
      pressure: new WeakMap(),
      nextWhirlpoolDamage: new WeakMap()
    };
    states.set(game, state);
  }
  return state;
}

function trackVisual(state, effect) {
  if (!effect) return null;
  state.effects.add(effect);
  const destroy = effect.destroy;
  effect.destroy = function() {
    state.effects.delete(effect);
    destroy.call(this);
  };
  return effect;
}

function playGroundVisual(game, engine, state, field, name, options = {}) {
  if (!engine.sharedFxAvailable?.()) return null;
  const fx = engine.sharedFx(game);
  return trackVisual(state, playGroundAtlas(game, {
    manifestUrl: visualManifest(name), anchor: { x: field.x, y: field.y }, worldUnitsPerPixel: field.radius / 150,
    loadFrameSequence: params => fx.preloadFrameSequence(params), constructors: engine.constructors,
    isValid: () => states.get(game) === state && isNinjaSkillSceneCurrent(game, state.scene),
    onError: visualError, ...options
  }));
}

function playSprayVisual(game, engine, state, field, name, loop = false) {
  if (!engine.sharedFxAvailable?.()) return;
  const effect = engine.sharedFx(game).frameSequence({
    manifestUrl: visualManifest(name), anchor: { x: field.x, y: field.y }, scale: field.radius / 150,
    ...(loop ? { zone: field } : {}), onError: visualError
  });
  if (!effect) return;
  const update = effect.update;
  effect.update = function(delta) {
    if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return true;
    return update.call(this, delta);
  };
  trackVisual(state, effect);
}

function releaseSurge(game, state, field, engine) {
  playGroundVisual(game, engine, state, field, "surge");
  playSprayVisual(game, engine, state, field, "surge_spray");
  const hit = new Set();
  for (let step = 1; step <= config.surgeSteps; step++) {
    game.schedule(config.surgeDuration * step / config.surgeSteps, () => {
      if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
      const radius = field.radius * config.surgeRadiusRatio * step / config.surgeSteps;
      for (const enemy of game.enemiesInRadius(field.x, field.y, radius)) {
        if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
        if (hit.has(enemy) || enemy.dead || enemy.removed || enemy.hp <= 0 || enemy.hiddenUntil > game.time) continue;
        hit.add(enemy);
        game.damageEnemy(enemy, field.surgeDamage, {
          ...field.hit, src: "water_escape", part: "Whirlpool Surge",
          knock: enemy.def?.t3 ? 0 : config.surgeKnock, fromX: field.x, fromY: field.y
        });
      }
    });
  }
}

function updateFields(game, state, engine, delta = 0) {
  if (!isNinjaSkillSceneCurrent(game, state.scene)) {
    clearState(game);
    return;
  }
  const expired = state.fields.filter(field => field.expiresAt <= game.time);
  state.fields = state.fields.filter(field => field.expiresAt > game.time);
  for (const field of expired) {
    if (field.whirlpool) {
      releaseSurge(game, state, field, engine);
    }
  }
  // Lease separate sets for nested updates caused by damage callbacks.
  const scratch = state.scratch.pop() ?? {
    visited: new Set(), whirlpoolVisited: new Set(), pullVisited: new Set()
  };
  const { visited, whirlpoolVisited, pullVisited } = scratch;
  try {
    for (const field of state.fields) {
      if (game.stats.ext.ninja_chunin_deepwater_pressure) {
        if (!field.pressureVisual) {
          field.pressureVisual = playGroundVisual(game, engine, state, field, "pressure_overlay",
            { loop: true, expiresAt: field.expiresAt, alpha: 0.65 });
        }
      } else if (field.pressureVisual) {
        field.pressureVisual.destroy();
        field.pressureVisual = null;
      }
      for (const enemy of game.enemiesInRadius(field.x, field.y, field.radius)) {
        if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
        if (enemy.dead || enemy.removed || enemy.hp <= 0 || enemy.hiddenUntil > game.time) continue;
        if (!visited.has(enemy)) {
          visited.add(enemy);
          enemy.ninjaWaterSlowUntil = game.time + config.slowLinger;
          state.slowed.add(enemy);
          trackNinjaStatus(game, "marks", enemy);
          if ((!state.inside.has(enemy) || (state.nextMark.get(enemy) ?? -Infinity) <= game.time) &&
              applyNinjaFrostMark(game, enemy, null, true)) {
            state.nextMark.set(enemy, game.time + field.markInterval);
          }
          if (game.stats.ext.ninja_chunin_deepwater_pressure) {
            let pressure = state.pressure.get(enemy);
            if (!pressure) {
              pressure = { stacks: 0, next: game.time + config.pressureInterval };
              state.pressure.set(enemy, pressure);
            }
            if (game.time >= pressure.next) {
              pressure.stacks = Math.min(config.pressureMaxStacks, pressure.stacks + 1);
              pressure.next = game.time + config.pressureInterval;
              game.damageEnemy(enemy, field.pressureDamage * pressure.stacks, {
                ...field.hit, src: "water_escape", part: "Deepwater Pressure", fromX: field.x, fromY: field.y
              });
              if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
            }
          }
        }
        if (field.whirlpool && !whirlpoolVisited.has(enemy) &&
            (state.nextWhirlpoolDamage.get(enemy) ?? -Infinity) <= game.time) {
          whirlpoolVisited.add(enemy);
          state.nextWhirlpoolDamage.set(enemy, game.time + field.whirlpoolInterval);
          game.damageEnemy(enemy, field.whirlpoolDamage, {
            ...field.hit, src: "water_escape", part: "Whirlpool",
            fromX: field.x, fromY: field.y
          });
          if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
        }
        if (field.whirlpool && !enemy.def?.boss && !enemy.def?.t3 && !pullVisited.has(enemy)) {
          pullVisited.add(enemy);
          const dx = field.x - enemy.x, dy = field.y - enemy.y;
          const distance = Math.hypot(dx, dy);
          if (distance > 0 && delta > 0 && Number.isFinite(delta)) {
            const force = field.pullAcceleration * delta / distance;
            enemy.kx = Math.max(-2000, Math.min(2000, (enemy.kx ?? 0) + dx * force));
            enemy.ky = Math.max(-2000, Math.min(2000, (enemy.ky ?? 0) + dy * force));
          }
        }
      }
    }
    for (const enemy of state.inside) if (!visited.has(enemy)) state.pressure.delete(enemy);
    for (const enemy of state.slowed) {
      if (enemy.dead || enemy.removed || !(enemy.ninjaWaterSlowUntil > game.time)) {
        delete enemy.ninjaWaterSlowUntil;
        state.slowed.delete(enemy);
      }
    }
    scratch.visited = state.inside;
    state.inside = visited;
  } finally {
    scratch.visited.clear();
    whirlpoolVisited.clear();
    pullVisited.clear();
    if (states.get(game) === state) state.scratch.push(scratch);
  }
}

export function installWateryEvasionHooks(hooks, engine) {
  registerEnemyOutputModifier((game, attacker, _target, unavoidable) => {
    const state = states.get(game);
    if (!state || unavoidable || !isNinjaSkillSceneCurrent(game, state.scene) ||
        !game.stats.ext.ninja_chunin_deepwater_pressure) return 1;
    const inside = state.fields.some(field => field.expiresAt > game.time &&
      Math.hypot(attacker.x - field.x, attacker.y - field.y) <= field.radius);
    return inside ? 1 - (state.pressure.get(attacker)?.stacks ?? 0) * config.pressureReductionPerStack : 1;
  });
  hooks.tick.push((game, delta) => {
    const state = states.get(game);
    if (state) updateFields(game, state, engine, delta);
  });
  (hooks.enemyMovementModifiers ??= []).push((game, enemy) => {
    const state = states.get(game);
    if (!state || !isNinjaSkillSceneCurrent(game, state.scene) || enemy.def?.boss || enemy.def?.t3) return 1;
    return state.fields.some(field => field.whirlpool && field.expiresAt > game.time &&
      Math.hypot(enemy.x - field.x, enemy.y - field.y) <= field.centralRadius)
      ? 0
      : 1;
  });
}

export const wateryEvasionSkill = {
  schemaVersion: 1,
  id: "water_escape",
  job: "ninja",
  legacyName: "Watery Evasion",
  name: { en: "Watery Evasion", "zh-TW": "水遁" },
  localization: { mode: "authored" },
  icon: "nj_suiton",
  maxLevel: 1,
  description: {
    en: () => "After a 3-second base cast, create a 4-meter water field for 6 seconds. Enemies are slowed by 30% for 1 second after leaving and gain a Frost Mark on entry and every second. Duration upgrades increase field duration by a percentage.",
    "zh-TW": () => "基礎詠唱3秒後展開半徑4公尺、持續6秒的水遁，使敵人緩速30%，離開後持續1秒；敵人進入時及之後每秒獲得一層冰印記。持續時間升級卡按百分比延長持續時間。"
  },
  requirements: { weapons: [] },
  classification: { registryType: "zone", tags: ["area", "ground", "magic", "water", "cast"] },
  stats: config,
  upgrades: [
    // Keep legacy effect keys for saved upgrades; BuffSkill aspects supply these new picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devArea", name: { en: "Area", "zh-TW": "範圍" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "fieldDuration", name: { en: "Duration", "zh-TW": "持續時間" }, base: 0, step: 1, max: config.durationCardCap, byRarity: [1, 1, 1, 1, 1], fmt: "s", when: () => false }
  ],
  deity: {
    name: { en: "Whirlpool", "zh-TW": "渦潮之術" },
    description: {
      en: "Pull normal enemies toward the center and restrain their ordinary movement within 2 meters. Deal 10 water magic damage coefficient every 0.5 seconds; on natural expiration, release an expanding surge for 60 coefficient and knockback.",
      "zh-TW": "將一般敵人拉向中心，限制中央2公尺內的普通自主移動；每0.5秒造成10係數水屬性魔法傷害。自然結束時向外釋放潮湧，造成60係數傷害並擊退敵人。"
    },
    texts: [{
      en: () => "Whirlpool pulls and restrains normal enemies, deals 10 water magic damage coefficient every 0.5 seconds, and ends with a 60-coefficient expanding surge.",
      "zh-TW": () => "渦潮牽引並限制一般敵人的自主移動，每0.5秒造成10係數水魔法傷害，自然結束時釋放60係數的潮湧。"
    }],
    effects: () => [{
      text: () => "Whirlpool pulls and restrains normal enemies, deals 10 water magic damage coefficient every 0.5 seconds, and ends with a 60-coefficient expanding surge.",
      mod: () => {}
    }]
  },
  registryMetadata: {},
  behavior(id, engine, { stats }) {
    const skill = new engine.BuffSkill(id, engine.constant(stats.cooldown), (game, _level, weapon) => {
      if (game.player.dead) return false;
      const { x, y } = game.player, mod = weapon.mod(game);
      const areaScale = game.stats.areaMult * (1 + mod.area);
      const radius = stats.radiusMeters * engine.unitsPerMeter * areaScale;
      const duration = stats.duration * weapon.dur(game) + Math.min(stats.durationCardCap, Math.max(0, weapon.eff("fieldDuration"))) +
        (game.stats.ext.ninja_chunin_water_duration ?? 0) + (game.stats.ext.ninja_chunin_field_duration ?? 0);
      const state = stateFor(game);
      const { afterHit: _afterHit, ...hit } = mod.hit;
      const field = {
        x, y, radius, centralRadius: Math.min(radius, stats.centralRadiusMeters * engine.unitsPerMeter * areaScale),
        expiresAt: game.time + duration,
        whirlpool: game.runItems.deityLevel(id) > 0,
        pullAcceleration: stats.whirlpoolPullAcceleration,
        whirlpoolDamage: stats.whirlpoolDamage * (1 + mod.dmg),
        pressureDamage: stats.pressureDamagePerStack * (1 + mod.dmg),
        surgeDamage: stats.surgeDamage * (1 + mod.dmg),
        whirlpoolInterval: stats.whirlpoolInterval,
        markInterval: stats.markInterval,
        hit
      };
      state.fields.push(field);
      game.player.cast();
      engine.playSound("water_spray", 0.5);
      playGroundVisual(game, engine, state, field, "water_appear");
      playGroundVisual(game, engine, state, field, field.whirlpool ? "whirlpool_loop" : "water_loop",
        { loop: true, expiresAt: field.expiresAt });
      playSprayVisual(game, engine, state, field, field.whirlpool ? "whirlpool_spray" : "water_spray", true);
      updateFields(game, state, engine);
      return true;
    }, ["dmg", "cd", "area", "duration"]);
    skill.castTime = stats.castTime;
    skill.castKind = "area";
    applyNinjaCardModifiers(skill, { area: true });
    installNinjaSkillSceneCleanup(skill, clearState);
    skill.noRepeat = true;
    return skill;
  }
};
