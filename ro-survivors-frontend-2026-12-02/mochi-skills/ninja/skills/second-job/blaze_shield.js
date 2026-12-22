import { applyNinjaBurnMark, queryNinjaBurnMark, applyNinjaCrimsonPetalScatterBurn } from "../../mechanics/elemental-marks.js";
import { captureNinjaSkillScene, isNinjaSkillSceneCurrent, installNinjaSkillSceneCleanup } from "../../mechanics/skill-lifecycle.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { playGroundAtlas } from "../../../effects/ground-atlas.js";

const config = CHUNIN_TALENT_BALANCE.blazeShield;
const visualNames = ["field_ignite", "field_loop", "field_tick", "pillar_base", "pillar_flame"];
const visualManifest = name => new URL(
  `../../../../assets/str/str_ninja_blaze_shield/${name}/manifest.json?v=4`, import.meta.url
).href;
const visualError = error => console.warn("[blaze-shield-visual]", error);

export function preloadBlazeShieldVisuals(game, engine) {
  if ((game.classDef?.id !== "ninja" && game.classDef?.id !== "chunin" &&
      !game.weapons?.some(weapon => weapon.id === "blaze_field")) ||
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
  if (state) for (const effect of [...state.effects]) effect.destroy();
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
      scene: captureNinjaSkillScene(game, "blaze_field", clearState),
      fields: [], effects: new Set(), nextMark: new WeakMap(), inside: new Set(), markInterval: config.markInterval
    };
    states.set(game, state);
  }
  return state;
}

function trackVisual(state, effect) {
  if (!effect) return;
  state.effects.add(effect);
  const destroy = effect.destroy;
  effect.destroy = function() {
    state.effects.delete(effect);
    destroy.call(this);
  };
}

function playGroundVisual(game, engine, state, name, anchor, radius, referenceRadius, options = {}) {
  if (!engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  trackVisual(state, playGroundAtlas(game, {
    manifestUrl: visualManifest(name), anchor, worldUnitsPerPixel: radius / referenceRadius,
    loadFrameSequence: params => fx.preloadFrameSequence(params), constructors: engine.constructors,
    isValid: () => states.get(game) === state && isNinjaSkillSceneCurrent(game, state.scene),
    onError: visualError, ...options
  }));
}

function playPillarFlame(game, engine, state, anchor, radius) {
  if (!engine.sharedFxAvailable?.()) return;
  const effect = engine.sharedFx(game).frameSequence({
    manifestUrl: visualManifest("pillar_flame"), anchor, scale: radius / 72, onError: visualError
  });
  if (!effect) return;
  const update = effect.update;
  effect.update = function(delta) {
    if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return true;
    return update.call(this, delta);
  };
  trackVisual(state, effect);
}

function updateMarks(game, state) {
  if (!isNinjaSkillSceneCurrent(game, state.scene)) {
    clearState(game);
    return;
  }
  state.fields = state.fields.filter(field =>
    field.expiresAt > game.time && isNinjaSkillSceneCurrent(game, field.scene));
  const inside = new Set();
  for (let index = 0; index < state.fields.length; index++) {
    const field = state.fields[index];
    let duplicate = false;
    for (let prior = 0; prior < index; prior++) {
      const previous = state.fields[prior];
      if (previous.x === field.x && previous.y === field.y && previous.radius === field.radius) {
        duplicate = true;
        break;
      }
    }
    if (duplicate) continue;
    for (const enemy of game.enemiesInRadius(field.x, field.y, field.radius)) {
      if (enemy.dead || enemy.removed || enemy.hp <= 0 || enemy.hiddenUntil > game.time || inside.has(enemy)) continue;
      inside.add(enemy);
      if ((!state.inside.has(enemy) || (state.nextMark.get(enemy) ?? -Infinity) <= game.time) &&
          applyNinjaBurnMark(game, enemy, 0, null, true)) {
        state.nextMark.set(enemy, game.time + state.markInterval);
      }
    }
  }
  state.inside = inside;
}

function findPillarTarget(game, candidates, selected) {
  const eligible = enemy =>
    !selected.has(enemy) && !enemy.dead && !enemy.removed && enemy.hp > 0 && !(enemy.hiddenUntil > game.time);
  let target = null, targetStacks;
  for (const enemy of candidates) {
    if (!eligible(enemy)) continue;
    if (!target) {
      target = enemy;
      continue;
    }
    if (targetStacks === undefined) targetStacks = queryNinjaBurnMark(game, target)?.stacks ?? 0;
    const stacks = queryNinjaBurnMark(game, enemy)?.stacks ?? 0;
    if (!Number.isFinite(targetStacks) || !Number.isFinite(stacks) ||
        !Number.isFinite(target.hp) || !Number.isFinite(enemy.hp)) {
      // Preserve the original sort semantics for non-finite values.
      return candidates.filter(eligible).sort((a, b) =>
        (queryNinjaBurnMark(game, b)?.stacks ?? 0) - (queryNinjaBurnMark(game, a)?.stacks ?? 0) || b.hp - a.hp
      )[0] ?? null;
    }
    if (stacks > targetStacks || (stacks === targetStacks && enemy.hp > target.hp)) {
      target = enemy;
      targetStacks = stacks;
    }
  }
  return target;
}

export function ninjaBlazeBurnAcceleration(game, enemy) {
  const state = states.get(game);
  if (!state || !game.stats.ext.ninja_chunin_blazing_burn) return 1;
  return state.fields.some(field => field.expiresAt > game.time && isNinjaSkillSceneCurrent(game, field.scene) &&
    Math.hypot(enemy.x - field.x, enemy.y - field.y) <= field.radius)
    ? 1 + config.burnAcceleration
    : 1;
}

export function installBlazeShieldHooks(hooks) {
  hooks.tick.push(game => {
    const state = states.get(game);
    if (state) updateMarks(game, state);
  });
}

export const blazeShieldSkill = {
  schemaVersion: 1,
  id: "blaze_field",
  job: "ninja",
  legacyName: "Blaze Shield",
  name: { en: "Blaze Shield", "zh-TW": "火炎陣" },
  localization: { mode: "authored" },
  icon: "nj_kaensin",
  maxLevel: 1,
  description: {
    en: () => "After a 3-second base cast, create a 2.5-meter fire field for 4 seconds. It hits for 16 magic damage coefficient every 0.5 seconds, applies Fire Marks on entry and every second, and applies a 4-second shared burn totaling 100% of each direct hit. Duration upgrades increase field duration by a percentage.",
    "zh-TW": () => "基礎詠唱3秒後展開半徑2.5公尺、持續4秒的火炎陣，每0.5秒造成16係數魔法傷害；敵人進入時及之後每秒獲得火印記。直接命中附加持續4秒、總傷害等同命中值100%的共用燃燒。持續時間升級卡按百分比延長持續時間。"
  },
  requirements: { weapons: [] },
  classification: { registryType: "zone", tags: ["area", "ground", "magic", "fire", "cast"] },
  stats: config,
  upgrades: [
    // Keep legacy effect keys for saved upgrades; BuffSkill aspects supply these new picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devArea", name: { en: "Area", "zh-TW": "範圍" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "fieldDuration", name: { en: "Duration", "zh-TW": "持續時間" }, base: 0, step: 1, max: config.durationCardCap, byRarity: [1, 1, 1, 1, 1], fmt: "s", when: () => false }
  ],
  deity: {
    name: { en: "Inferno Pillars", "zh-TW": "炎柱地獄" },
    description: {
      en: "Every second, strike enemies with the most Fire Marks inside Blaze Shield with 1.2-meter pillars for 30 magic damage coefficient; ties favor higher current HP. Each deity rank adds one target.",
      "zh-TW": "每秒在火炎陣內火印記最多的敵人處生成半徑1.2公尺炎柱，造成30係數魔法傷害；印記相同時優先目前生命較高者。神祇每級增加一個目標。"
    },
    texts: [{
      en: rank => `Inferno Pillars: every second, up to ${rank} enemies with the most Fire Marks are struck by 1.2-meter pillars for 30 magic damage coefficient; ties favor higher current HP.`,
      "zh-TW": rank => `炎柱地獄：每秒在最多${rank}名火印記最多的敵人處生成半徑1.2公尺炎柱，造成30係數魔法傷害；同層時優先目前生命較高者。`
    }],
    effects: () => [{
      text: rank => `Inferno Pillars: up to ${rank} targets.`,
      mod: () => {}
    }]
  },
  registryMetadata: {},
  behavior(id, engine, { stats }) {
    const skill = new engine.BuffSkill(id, engine.constant(stats.cooldown), (game, _level, weapon) => {
      if (game.player.dead) return false;
      const { x, y } = game.player, mod = weapon.mod(game);
      const duration = stats.duration * weapon.dur(game) + Math.min(stats.durationCardCap, Math.max(0, weapon.eff("fieldDuration"))) +
        (game.stats.ext.ninja_chunin_field_duration ?? 0);
      const radius = stats.radiusMeters * engine.unitsPerMeter * game.stats.areaMult * (1 + mod.area);
      const state = stateFor(game);
      const field = { x, y, radius, expiresAt: game.time + duration, scene: state.scene };
      state.markInterval = stats.markInterval;
      state.fields.push(field);
      game.player.cast();
      engine.playSound("ef_firearrow", 0.5);
      updateMarks(game, state);
      playGroundVisual(game, engine, state, "field_ignite", field, radius, 150);
      playGroundVisual(game, engine, state, "field_loop", field, radius, 150,
        { loop: true, expiresAt: field.expiresAt });
      const damage = stats.damage * (1 + mod.dmg) * (1 + (game.stats.ext.ninja_chunin_blaze_direct_damage ?? 0));
      const afterHit = mod.hit?.afterHit;
      const hit = {
        ...mod.hit, src: id, part: "Blaze Shield", fromX: x, fromY: y,
        afterHit(run, enemy, resolved, options) {
          afterHit?.call(this, run, enemy, resolved, options);
          if (enemy.hp > 0 && resolved > 0) {
            run.schedule(0, () => {
              if (states.get(run) === state && isNinjaSkillSceneCurrent(run, field.scene) &&
                  !enemy.dead && !enemy.removed && enemy.hp > 0) {
                applyNinjaCrimsonPetalScatterBurn(run, enemy, resolved, 0, 1);
              }
            });
          }
        }
      };
      const ticks = Math.floor(duration / stats.interval + 1e-9);
      for (let tick = 1; tick <= ticks; tick++) {
        game.schedule(tick * stats.interval, () => {
          if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, field.scene) ||
              game.time > field.expiresAt + 1e-9) return;
          playGroundVisual(game, engine, state, "field_tick", field, radius, 150);
          for (const enemy of game.enemiesInRadius(x, y, radius)) {
            if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, field.scene)) return;
            if (!enemy.dead && !enemy.removed && enemy.hp > 0 && !(enemy.hiddenUntil > game.time)) {
              game.damageEnemy(enemy, damage, { ...hit });
            }
          }
        });
      }
      if (game.runItems.deityLevel(id) > 0) {
        const { afterHit: _afterHit, ...pillarHit } = mod.hit;
        const pillarRadius = stats.pillarRadiusMeters * engine.unitsPerMeter * game.stats.areaMult * (1 + mod.area);
        const pillars = Math.floor(duration / stats.pillarInterval + 1e-9);
        for (let pillar = 1; pillar <= pillars; pillar++) {
          game.schedule(pillar * stats.pillarInterval, () => {
            if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, field.scene) ||
                game.time > field.expiresAt + 1e-9) return;
            const selected = new Set();
            const targetCount = game.runItems.deityLevel(id);
            for (let index = 0; index < targetCount; index++) {
              if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, field.scene)) return;
              const target = findPillarTarget(game, game.enemiesInRadius(x, y, radius), selected);
              if (!target) break;
              selected.add(target);
              const px = target.x, py = target.y;
              const anchor = { x: px, y: py };
              playGroundVisual(game, engine, state, "pillar_base", anchor, pillarRadius, 72);
              playPillarFlame(game, engine, state, anchor, pillarRadius);
              for (const enemy of game.enemiesInRadius(px, py, pillarRadius)) {
                if (states.get(game) !== state || !isNinjaSkillSceneCurrent(game, field.scene)) return;
                if (!enemy.dead && !enemy.removed && enemy.hp > 0 && !(enemy.hiddenUntil > game.time)) {
                  game.damageEnemy(enemy, stats.pillarDamage * (1 + mod.dmg), {
                    ...pillarHit, src: id, part: "Inferno Pillars", fromX: px, fromY: py
                  });
                }
              }
            }
          });
        }
      }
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
