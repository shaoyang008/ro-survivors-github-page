import { applyNinjaConductionMark } from "../../mechanics/elemental-marks.js";
import { captureNinjaSkillScene, isNinjaSkillSceneCurrent, installNinjaSkillSceneCleanup } from "../../mechanics/skill-lifecycle.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { playGroundAtlas } from "../../../effects/ground-atlas.js";

const config = CHUNIN_TALENT_BALANCE.lightningJolt;
const patterns = ["", "_zigzag", "_twin", "_crown"];
const visualNames = [
  ...patterns.flatMap(suffix => [`strike_ground${suffix}`, `strike_bolt${suffix}`, `fourfold_bolt${suffix}`]),
  "armor_back", "armor_front", "armor_contact",
  ...Array.from({ length: 4 }, (_, index) => `armor_arc_${index}`)
];
const visualManifest = name => new URL(
  `../../../../assets/str/str_ninja_lightning_jolt/${name}/manifest.json?v=${name === "armor_contact" ? "contact-2" : "2"}`,
  import.meta.url
).href;
const visualError = error => console.warn("[lightning-jolt-visual]", error);
const castSerials = new WeakMap();
const arcSerials = new WeakMap();
const visualAssets = new WeakMap();

export function preloadLightningJoltVisuals(game, engine) {
  if ((game.classDef?.id !== "ninja" && game.classDef?.id !== "chunin" &&
      !game.weapons?.some(weapon => weapon.id === "lightning_strike")) ||
      !engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  let assets = visualAssets.get(game);
  if (!assets) visualAssets.set(game, assets = new Map());
  for (const name of visualNames) {
    if (assets.has(name)) continue;
    assets.set(name, false);
    void fx.preloadFrameSequence({ manifestUrl: visualManifest(name) })
      .then(() => assets.set(name, true))
      .catch(error => {
        assets.delete(name);
        visualError(error);
      });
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

const armorStates = new WeakMap();

function stopArmor(game, state, recompute = true) {
  state.armorGeneration++;
  for (const effect of state.armorVisuals) effect.destroy();
  state.armorVisuals = [];
  state.armorLayers = null;
  state.armorPending = null;
  state.armorFailed = false;
  if (state.buff && game.buffs.get("mochiLightningArmor") === state.buff) {
    game.clearBuff("mochiLightningArmor");
  }
  state.buff = null;
  if (state.active) {
    state.active = false;
    if (recompute) game.recomputeStats();
  }
}

function clearState(game, reason) {
  const state = armorStates.get(game);
  if (!state) return;
  armorStates.delete(game);
  stopArmor(game, state, reason !== "destroy");
  for (const effect of [...state.effects]) effect.destroy();
}

function stateFor(game) {
  let state = armorStates.get(game);
  if (state && !isNinjaSkillSceneCurrent(game, state.scene)) {
    clearState(game);
    state = null;
  }
  if (!state) {
    state = {
      scene: captureNinjaSkillScene(game, "lightning_strike", clearState),
      expiresAt: 0, lastHitAt: new WeakMap(), weapon: null, active: false, buff: null,
      effects: new Set(), armorVisuals: [],
      armorLayers: null, armorPending: null, armorFailed: false, armorGeneration: 0,
      pendingPatterns: [], releaseContext: null
    };
    armorStates.set(game, state);
  }
  return state;
}

function validVisual(game, state) {
  return armorStates.get(game) === state && isNinjaSkillSceneCurrent(game, state.scene);
}

function trackVisual(state, effect) {
  if (!effect) return null;
  state.effects.add(effect);
  const destroy = effect.destroy;
  let destroyed = false;
  effect.destroy = function() {
    if (destroyed) return;
    destroyed = true;
    state.effects.delete(effect);
    destroy.call(this);
  };
  return effect;
}

function groundVisual(game, engine, state, name, anchor, scale, options = {}) {
  const fx = engine.sharedFx(game);
  return trackVisual(state, playGroundAtlas(game, {
    manifestUrl: visualManifest(name), anchor, worldUnitsPerPixel: scale,
    loadFrameSequence: params => fx.preloadFrameSequence(params), constructors: engine.constructors,
    isValid: () => validVisual(game, state), onError: visualError, ...options
  }));
}

function uprightVisual(game, engine, state, name, anchor, scale, options = {}) {
  const effect = engine.sharedFx(game).frameSequence({
    manifestUrl: visualManifest(name), anchor, scale, onError: visualError, ...options
  });
  if (!effect) return null;
  const update = effect.update;
  effect.update = function(delta) {
    return !validVisual(game, state) || update.call(this, delta);
  };
  return trackVisual(state, effect);
}

function playStrikeVisual(game, engine, state, x, y, radius, pattern, fourfold = false) {
  if (!engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  const bolt = fourfold ? "fourfold_bolt" : "strike_bolt";
  const startedAt = game.time;
  const load = suffix => Promise.all([`strike_ground${suffix}`, `${bolt}${suffix}`].map(
    name => fx.preloadFrameSequence({ manifestUrl: visualManifest(name) })
  ));
  const suffix = patterns[pattern];
  void load(suffix).catch(error => {
    if (!suffix) throw error;
    visualError(error);
    return load("").then(() => { pattern = 0; });
  }).then(() => {
    if (!validVisual(game, state) || game.time - startedAt >= 16 / 30) return;
    const anchor = { x, y }, selected = patterns[pattern];
    groundVisual(game, engine, state, `strike_ground${selected}`, anchor, radius / 150);
    uprightVisual(game, engine, state, `${bolt}${selected}`, anchor, radius / (fourfold ? 75 : 150));
  }).catch(visualError);
}

function syncArmorVisual(game, engine, state) {
  if (!engine.sharedFxAvailable?.()) return;
  if (state.armorLayers || state.armorPending || state.armorFailed) return;
  const fx = engine.sharedFx(game);
  const generation = state.armorGeneration;
  const request = Promise.all(["armor_back", "armor_front"].map(
    name => fx.preloadFrameSequence({ manifestUrl: visualManifest(name) })
  )).then(() => {
    if (!validVisual(game, state) || !state.active || state.expiresAt <= game.time ||
        state.armorGeneration !== generation) return;
    const effects = [];
    try {
      for (const [index, name] of ["armor_back", "armor_front"].entries()) {
        const effect = uprightVisual(game, engine, state, name, game.player, 1, { zone: state });
        if (!effect) throw new Error(`Unable to create ${name}`);
        effects.push(effect);
        const view = effect.view;
        const placeholder = new engine.constructors.Container();
        const destroy = effect.destroy;
        let destroyed = false;
        effect.view = placeholder;
        effect.destroy = function() {
          if (destroyed) return;
          destroyed = true;
          destroy.call(this);
          placeholder.destroy({ children: true });
        };
        const spriteIndex = game.player.view.getChildIndex(game.player.sprite);
        game.player.view.addChildAt(view, spriteIndex + index);
      }
      const [back, front] = effects;
      const updateBack = back.update, updateFront = front.update;
      let done = false;
      back.update = function(delta) {
        if (done || !state.active || state.expiresAt <= game.time) return done = true;
        const backDone = updateBack.call(back, delta);
        const frontDone = updateFront.call(front, delta);
        return done = backDone || frontDone;
      };
      front.update = () => done || !state.active || state.expiresAt <= game.time;
      state.armorLayers = effects;
      state.armorVisuals.push(...effects);
    } catch (error) {
      for (const effect of effects) effect.destroy();
      throw error;
    }
  }).catch(error => {
    if (state.armorGeneration === generation) state.armorFailed = true;
    visualError(error);
  }).finally(() => {
    if (state.armorPending === request) state.armorPending = null;
  });
  state.armorPending = request;
}

function spriteBodyPoint(entity, fraction, centerX) {
  const sprite = entity.sprite;
  const bounds = sprite?.getLocalBounds();
  if (!bounds || ![bounds.minX, bounds.maxX, bounds.minY, bounds.maxY,
    sprite.x, sprite.y, sprite.scale.x, sprite.scale.y].every(Number.isFinite)) {
    throw new Error("Unable to determine lightning contact sprite bounds");
  }
  return {
    x: entity.x, y: entity.y,
    offsetX: sprite.x + (centerX ? (bounds.minX + bounds.maxX) / 2 * sprite.scale.x : 0),
    offsetY: sprite.y + (bounds.minY + (bounds.maxY - bounds.minY) * fraction) * sprite.scale.y
  };
}

function playArmorContact(game, engine, state, start, end, serial) {
  const name = `armor_arc_${serial % 4}`;
  preloadLightningJoltVisuals(game, engine);
  uprightVisual(game, engine, state, "armor_contact", end, 1, {
    offset: { x: end.offsetX, y: end.offsetY + 13 }
  });
  const assets = visualAssets.get(game);
  if (!game.fxRoom() || !assets?.get("armor_contact") || !assets.get(name)) return;
  const a = game.screenPos(start.x, start.y), b = game.screenPos(end.x, end.y);
  const startScale = game.pixelScale(start.x, start.y), endScale = game.pixelScale(end.x, end.y);
  if (Math.hypot(b.x + end.offsetX * endScale - a.x - start.offsetX * startScale,
    b.y + end.offsetY * endScale - a.y - start.offsetY * startScale) < 2) return;
  uprightVisual(game, engine, state, name, start, 1, {
    segment: { start, end, referenceLength: 160 }
  });
}

function markDuration(game, weapon, stats) {
  return stats.markDuration + Math.min(stats.markDurationCardCap, Math.max(0, weapon.eff("markDuration")));
}

export function installLightningArmorHooks(hooks, engine) {
  hooks.tick.push(game => {
    const state = armorStates.get(game);
    if (!state) return;
    if (!isNinjaSkillSceneCurrent(game, state.scene)) {
      clearState(game);
      return;
    }
    if (state.active && state.expiresAt <= game.time) stopArmor(game, state);
    if (!state.active) return;
    const weapon = state.weapon;
    const mod = weapon.mod(game);
    const radius = weapon.deity.auraRadiusMeters * engine.unitsPerMeter *
      game.stats.areaMult * (1 + mod.area);
    syncArmorVisual(game, engine, state);
    for (const enemy of game.enemiesInRadius(game.player.x, game.player.y, radius)) {
      if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
      if (enemy.dead || enemy.removed || enemy.hp <= 0 || enemy.hiddenUntil > game.time ||
          (state.lastHitAt.get(enemy) ?? -Infinity) > game.time) continue;
      state.lastHitAt.set(enemy, game.time + weapon.deity.contactInterval);
      let visualPlayed = false;
      game.damageEnemy(enemy, weapon.deity.auraDamage * (1 + mod.dmg), {
        ...mod.hit,
        src: weapon.id,
        part: "Lightning Armor",
        mochiNumColorOverride: 0x00ffff,
        fromX: game.player.x,
        fromY: game.player.y,
        afterHit(run, target, damage, options) {
          const firstHit = damage > 0 && !visualPlayed;
          let serial;
          if (firstHit) {
            visualPlayed = true;
            serial = arcSerials.get(run) ?? 0;
            arcSerials.set(run, serial + 1);
          }
          const showVisual = firstHit && validVisual(run, state) && engine.sharedFxAvailable?.();
          let endpoints;
          if (showVisual) {
            try {
              endpoints = {
                start: spriteBodyPoint(run.player, 0.6, false),
                end: spriteBodyPoint(target, 0.5, true)
              };
            } catch (error) {
              visualError(error);
            }
          }
          mod.hit.afterHit?.call(this, run, target, damage, options);
          if (showVisual && validVisual(run, state)) {
            if (endpoints) playArmorContact(run, engine, state, endpoints.start, endpoints.end, serial);
            else uprightVisual(run, engine, state, "armor_contact", { x: target.x, y: target.y }, 1);
          }
        }
      });
    }
  });
  hooks.statModifiers.push((game, stats) => {
    const state = armorStates.get(game);
    if (state?.active && state.expiresAt > game.time && isNinjaSkillSceneCurrent(game, state.scene)) {
      stats.speedMult *= 1 + config.armorSpeed;
      stats.armor += config.armorValue;
    }
  });
}

var lightningJoltSkill = {
  schemaVersion: 1,
  id: "lightning_strike",
  job: "ninja",
  legacyName: "Lightning Jolt",
  name: { en: "Lightning Jolt", "zh-TW": "雷擊碎" },
  localization: { mode: "authored" },
  icon: "nj_raigekisai",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? `Strike within ${config.radiusMeters} meters for ${config.damage} magic damage coefficient and apply a 6-second Conduction Mark, increasing magic damage taken by 15%.` : "+20% damage and +10% area.",
    "zh-TW": (rank) => rank === 1 ? `對周圍${config.radiusMeters}公尺造成${config.damage}係數魔法傷害，並施加6秒導電印記，使其受到魔法傷害增加15%。` : "傷害 +20%，範圍 +10%。",
    legacy: (rank) => rank === 1 ? "Descarga eléctrica a tu alrededor." : "+20% daño y +10% área."
  },
  requirements: { weapons: [] },
  classification: { registryType: "aoe", tags: ["aura", "area", "magic", "wind"] },
  stats: {
    cooldown: config.cooldown,
    damage: config.damage,
    damagePerRank: 0.2,
    radiusMeters: config.radiusMeters,
    radiusPerRank: 0.1,
    halo: 11065599,
    markDuration: config.markDuration,
    markDurationCardCap: config.markDurationCardCap
  },
  upgrades: [
    // Keep legacy effect keys for saved upgrades; AuraSkill aspects supply damage, cooldown, and area picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devArea", name: { en: "Area", "zh-TW": "範圍" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "markDuration", name: { en: "Conduction Mark Duration", "zh-TW": "導電印記持續時間" }, base: 0, step: 1, max: config.markDurationCardCap, byRarity: [1, 1, 1, 1, 1], fmt: "s", when: () => false }
  ],
  deity: {
    name: { en: "Lightning Armor", "zh-TW": "雷遁鎧甲" },
    description: {
      en: "After casting, gain 15% movement speed and 20 armor for 4 seconds. Enemies within 1.2 meters take 30 wind magic damage coefficient at most once per second and receive a Conduction Mark.",
      "zh-TW": "施放後提高15%移動速度及20點護甲，持續4秒。1.2公尺內的敵人每秒最多受到一次30係數風屬性魔法傷害並獲得導電印記。"
    },
    auraDuration: config.armorDuration,
    movementSpeed: config.armorSpeed,
    auraRadiusMeters: config.armorRadiusMeters,
    auraDamage: config.armorDamage,
    contactInterval: config.armorHitInterval,
    texts: [{
      en: () => "Lightning Armor: +15% movement speed and 20 armor for 4 seconds; enemies within 1.2 meters take 30 wind magic damage coefficient once per second and receive a Conduction Mark.",
      "zh-TW": () => "雷遁鎧甲：移動速度提高15%、護甲增加20點，持續4秒；1.2公尺內的敵人每秒受到30係數風魔法傷害並獲得導電印記。"
    }],
    effects: () => [{
      text: () => "Lightning Armor: +15% movement speed and 20 armor for 4 seconds; enemies within 1.2 meters take 30 wind magic damage coefficient once per second and receive a Conduction Mark.",
      mod: () => {}
    }]
  },
  registryMetadata: { cast: ["area", "wind"] },
  behavior(id, engine, { stats: stats2 }) {
    const skill = new engine.AuraSkill(id, {
      halo: stats2.halo,
      needEnemies: false,
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radiusMeters * engine.unitsPerMeter, stats2.radiusPerRank),
      sound: "ef_thunderstorm",
      fx: (game, x, y, radius) => {
        const state = armorStates.get(game);
        if (!state || !validVisual(game, state)) return null;
        const pattern = state.pendingPatterns.shift() ?? 0;
        if (!engine.sharedFxAvailable?.()) {
          return engine.sprite("str_setsudan", x, y, radius / (stats2.radiusMeters * engine.unitsPerMeter), 0);
        }
        playStrikeVisual(game, engine, state, x, y, radius, pattern);
        return null;
      }
    });
    const nativeFire = skill.fire;
    skill.fire = function(game, ...args) {
      const success = nativeFire.call(this, game, ...args);
      if (success) {
        const state = stateFor(game);
        const serial = castSerials.get(game) ?? 0;
        castSerials.set(game, serial + 1);
        const pattern = serial % patterns.length;
        state.pendingPatterns.push(pattern);
        if (state.releaseContext && state.releaseContext.pattern === null) state.releaseContext.pattern = pattern;
      }
      return success;
    };
    const nativeRelease = skill.release;
    skill.release = function(game, ...args) {
      const state = stateFor(game);
      const context = { pattern: null };
      const previous = state.releaseContext;
      state.releaseContext = context;
      let success;
      try {
        success = nativeRelease.call(this, game, ...args);
      } finally {
        state.releaseContext = previous;
      }
      if (!success || armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return success;
      if (game.stats.ext.ninja_chunin_fourfold_thunder) {
        const { x, y } = game.player;
        const pattern = context.pattern ?? 0;
        const mod = this.mod(game);
        const radius = this.radiusNow(game, mod);
        const damage = this.cfg.dmg(this.level) * (1 + mod.dmg) * config.fourfoldDamageRatio;
        game.schedule(config.fourfoldDelay, () => {
          if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
          const offset = radius * config.fourfoldDistanceRatio;
          const strikeRadius = radius * config.fourfoldRadiusRatio;
          for (const [index, [dx, dy]] of [[offset, 0], [-offset, 0], [0, offset], [0, -offset]].entries()) {
            if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
            const sx = x + dx, sy = y + dy;
            if (engine.sharedFxAvailable?.()) {
              playStrikeVisual(game, engine, state, sx, sy, strikeRadius, (pattern + index) % patterns.length, true);
            } else {
              const effect = engine.sprite("str_setsudan", sx, sy, strikeRadius / (stats2.radiusMeters * engine.unitsPerMeter), 0);
              if (effect) game.addFx(effect);
            }
            for (const enemy of game.enemiesInRadius(sx, sy, strikeRadius)) {
              if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
              if (!enemy.dead && !enemy.removed && enemy.hp > 0 && !(enemy.hiddenUntil > game.time)) {
                game.damageEnemy(enemy, damage, { ...mod.hit, src: id, part: "Fourfold Thunder", fromX: sx, fromY: sy });
              }
            }
          }
        });
      }
      if (game.runItems.deityLevel(id) > 0) {
        state.expiresAt = game.time + this.deity.auraDuration;
        state.weapon = this;
        state.active = true;
        game.addBuff("mochiLightningArmor", 1, this.deity.auraDuration, id);
        state.buff = game.buffs.get("mochiLightningArmor");
        game.recomputeStats();
        syncArmorVisual(game, engine, state);
      }
      return success;
    };
    const nativeMod = skill.mod;
    skill.mod = function(game) {
      const mod = nativeMod.call(this, game);
      const afterHit = mod.hit.afterHit;
      return { ...mod, hit: { ...mod.hit, afterHit(run, enemy, damage, options) {
        afterHit?.call(this, run, enemy, damage, options);
        if (damage > 0) applyNinjaConductionMark(run, enemy, null, true, markDuration(run, skill, stats2));
      } } };
    };
    applyNinjaCardModifiers(skill, { area: true });
    installNinjaSkillSceneCleanup(skill, clearState);
    skill.deity = this.deity;
    return skill;
  }
};

export { lightningJoltSkill };
