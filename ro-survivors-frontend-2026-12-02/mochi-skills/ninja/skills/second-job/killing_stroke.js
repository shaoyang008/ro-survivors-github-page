import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { captureNinjaSkillScene, installNinjaSkillSceneCleanup, isNinjaSkillSceneCurrent } from "../../mechanics/skill-lifecycle.js";

const buffId = "ninjaBloodAegis";
const states = new WeakMap();
const pendingStrikes = new WeakMap();
const visualAssets = new WeakMap();
const visualEffects = new WeakMap();
const sequences = [
  "strike", "sacrificial", "departure", "arrival_back", "arrival_front",
  "flash_back", "flash_front", "aegis_back", "aegis_front",
  ...Array.from({ length: 8 }, (_, index) => `sacrificial_recoil_${index}`)
];
const manifestUrl = name => new URL(
  `../../../../assets/str/str_ninja_final_strike/${name}/manifest.json`, import.meta.url
).href;

export function preloadFinalStrikeVisuals(game, engine) {
  if (game.classDef?.id !== "ninja" && game.classDef?.id !== "chunin" &&
      !game.weapons?.some(weapon => weapon.id === "final_strike")) return;
  loadFinalStrikeVisuals(game, engine);
}

function loadFinalStrikeVisuals(game, engine) {
  if (!engine.sharedFxAvailable?.() || visualAssets.has(game)) return;
  const loaded = new Set();
  visualAssets.set(game, loaded);
  const fx = engine.sharedFx(game);
  for (const name of sequences) {
    void fx.preloadFrameSequence({ manifestUrl: manifestUrl(name) })
      .then(() => loaded.add(name))
      .catch(error => console.warn(`[final-strike-${name}]`, error));
  }
}

function stopFinalStrikeVisuals(game) {
  const effects = visualEffects.get(game);
  if (effects) for (const effect of [...effects]) effect.destroy();
  visualEffects.delete(game);
}

function clearFinalStrikeScene(game) {
  const pending = pendingStrikes.get(game);
  if (pending) for (const strike of pending) strike.active = false;
  pendingStrikes.delete(game);
  states.delete(game);
  stopFinalStrikeVisuals(game);
}

function playFinalStrikeVisuals(game, engine, names, options = {}) {
  const loaded = visualAssets.get(game);
  if (!loaded || !names.every(name => loaded.has(name))) return false;
  const fx = engine.sharedFx(game);
  const effects = [];
  for (const [index, name] of names.entries()) {
    const effect = fx.frameSequence({
      manifestUrl: manifestUrl(name),
      anchor: options.anchor,
      scale: options.scale ?? 1,
      zone: options.zone,
      onError: error => console.warn(`[final-strike-${name}]`, error)
    });
    if (!effect) {
      for (const previous of effects) previous.destroy();
      return false;
    }
    effects.push(effect);
    let active = visualEffects.get(game);
    if (!active) visualEffects.set(game, active = new Set());
    active.add(effect);
    const destroy = effect.destroy;
    effect.destroy = function() {
      active.delete(effect);
      destroy.call(this);
    };
    if (options.layered) {
      const view = effect.view;
      const placeholder = new engine.constructors.Container();
      const destroyLayered = effect.destroy;
      effect.view = placeholder;
      effect.destroy = function() {
        view.onRender = null;
        destroyLayered.call(this);
        placeholder.destroy({ children: true });
      };
      const place = () => {
        if (options.anchor) {
          const point = game.screenPos(options.anchor.x, options.anchor.y);
          const player = game.screenPos(game.player.x, game.player.y);
          const playerScale = game.pixelScale(game.player.x, game.player.y);
          const pointScale = game.pixelScale(options.anchor.x, options.anchor.y);
          if (playerScale > 0) {
            view.position.set((point.x - player.x) / playerScale, (point.y - player.y) / playerScale);
            view.scale.set(pointScale / playerScale);
          }
        }
      };
      view.onRender = place;
      const update = effect.update;
      effect.update = function(delta) {
        if (game.player.dead || game.state === "over") return true;
        place();
        return update.call(this, delta);
      };
      const spriteIndex = game.player.view.getChildIndex(game.player.sprite);
      game.player.view.addChildAt(view, spriteIndex + (index > 0 ? 1 : 0));
    }
  }
  return true;
}

function finalStrikeRecoilDirection(game, origin, target) {
  const start = game.screenPos(origin.x, origin.y);
  const end = game.screenPos(target.x, target.y);
  let dx = end.x - start.x, dy = end.y - start.y;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 0.001) {
    const facing = game.screenPos(origin.x + game.player.facingX, origin.y + game.player.facingY);
    dx = facing.x - start.x;
    dy = facing.y - start.y;
  }
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 0.001) return null;
  return (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
}

function finalStrikeFlashScale(game, center, radius) {
  const projected = game.screenPos(center.x, center.y);
  const scale = game.pixelScale(center.x, center.y);
  if (!(scale > 0)) return 1;
  let projectedRadius = 0;
  for (let index = 0; index < 16; index++) {
    const angle = index * Math.PI / 8;
    const point = game.screenPos(center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle));
    projectedRadius = Math.max(projectedRadius, Math.hypot(point.x - projected.x, point.y - projected.y));
  }
  return projectedRadius > 0 ? projectedRadius / (112 * scale) : 1;
}

function grantFinalStrikeBloodAegis(game, hpSpent, scene) {
  const config = CHUNIN_TALENT_BALANCE.finalStrike;
  if (!Number.isFinite(hpSpent) || hpSpent <= 0) return;
  let existing = states.get(game);
  if (existing && (existing.expiresAt <= game.time || existing.left <= 0 ||
      game.buffs.get(buffId) !== existing.buff || !isNinjaSkillSceneCurrent(game, existing.scene))) {
    if (existing.visuals) for (const visual of existing.visuals) visual.destroy();
    existing = null;
  }
  const current = existing && existing.expiresAt > game.time &&
    game.buffs.get(buffId) === existing.buff ? existing.left : 0;
  const capacity = Math.max(current, hpSpent * config.bloodAegisAbsorption);
  if (capacity <= 0) return;
  game.addBuff(buffId, capacity, config.bloodAegisDuration, "final_strike");
  const buff = game.buffs.get(buffId);
  if (buff) buff.value = capacity;
  const state = existing ?? {};
  state.left = capacity;
  state.expiresAt = game.time + config.bloodAegisDuration;
  state.buff = buff;
  state.scene = scene;
  if (state.zone) state.zone.expiresAt = state.expiresAt;
  states.set(game, state);
}

export function installFinalStrikeBloodAegis(hooks, engine) {
  hooks.hurt.push((game, damage, source) => {
    const state = states.get(game);
    if (!state || damage <= 0 || !source?.def ||
        state.expiresAt <= game.time ||
        game.buffs.get(buffId) !== state.buff || state.left <= 0) return damage;
    const absorbed = Math.min(damage, state.left);
    state.left -= absorbed;
    state.buff.value = state.left;
    if (state.left <= 0 && state.visuals) {
      for (const visual of state.visuals) visual.destroy();
      state.visuals = null;
    }
    return damage - absorbed;
  });
  hooks.tick.push(game => {
    const state = states.get(game);
    if (!state) return;
    if (!isNinjaSkillSceneCurrent(game, state.scene) || state.left <= 0 ||
        state.expiresAt <= game.time || game.buffs.get(buffId) !== state.buff) {
      if (state.visuals) for (const visual of state.visuals) visual.destroy();
      states.delete(game);
      return;
    }
    if (state.visuals?.some(visual => visual.finished)) {
      for (const visual of state.visuals) visual.destroy();
      state.visuals = null;
    }
    if (!state.visuals && visualAssets.get(game)?.has("aegis_back") &&
        visualAssets.get(game)?.has("aegis_front")) {
      state.zone = { expiresAt: state.expiresAt };
      const before = new Set(visualEffects.get(game));
      if (playFinalStrikeVisuals(game, engine, ["aegis_back", "aegis_front"], {
        layered: true, zone: state.zone
      })) {
        state.visuals = [...visualEffects.get(game)].filter(effect => !before.has(effect));
      }
    }
  });
}

function flashDestination(game, target, units) {
  const walk = game.walk;
  if (!walk || typeof walk.nearestWalkable !== "function") return null;
  const dx = game.player.x - target.x, dy = game.player.y - target.y;
  const baseAngle = Math.atan2(dy, dx);
  const distance = Math.max((target.def?.radius ?? 0) + 24, 64);
  for (let index = 0; index < 12; index++) {
    const angle = baseAngle + index * Math.PI / 6;
    const candidate = walk.nearestWalkable(
      target.x + Math.cos(angle) * distance,
      target.y + Math.sin(angle) * distance
    );
    if (!Array.isArray(candidate) || candidate.length < 2 ||
        !candidate.every(Number.isFinite) ||
        Math.hypot(candidate[0] - target.x, candidate[1] - target.y) >
          CHUNIN_TALENT_BALANCE.finalStrike.flashRadiusMeters * units ||
        !walk.lineClear(candidate[0], candidate[1], target.x, target.y)) continue;
    return candidate;
  }
  return null;
}

function applyNinjaCardModifiers(weapon, { criticalDamage = false } = {}) {
  const nativeMod = weapon.mod;
  weapon.mod = function(game) {
    const mod = nativeMod.call(this, game);
    const damage = this.eff("devDamage");
    const cooldown = this.eff("devHaste");
    const criticalBonus = criticalDamage ? this.eff("devCritDamage") : 0;
    return {
      ...mod,
      dmg: (1 + mod.dmg) * (1 + damage) - 1,
      cd: mod.cd + cooldown,
      hit: criticalDamage
        ? { ...mod.hit, critDmg: (mod.hit.critDmg ?? 0) + criticalBonus }
        : mod.hit
    };
  };
}

function configureTargetAspectAvailability(weapon) {
  const nativeAspects = weapon.aspects;
  if (typeof nativeAspects !== "function") {
    throw new Error("Killing Stroke requires the native upgrade aspect interface");
  }
  let flashStrike = false;
  const nativeMod = weapon.mod;
  weapon.mod = function(game, ...args) {
    flashStrike = (game.stats.ext?.ninja_chunin_flash_strike_final ?? 0) > 0;
    return nativeMod.call(this, game, ...args);
  };
  weapon.aspects = function(...args) {
    const game = args.find(value => value?.stats?.ext);
    if (game) flashStrike = (game.stats.ext.ninja_chunin_flash_strike_final ?? 0) > 0;
    const aspects = nativeAspects.apply(this, args);
    if (!Array.isArray(aspects)) throw new TypeError("Invalid Killing Stroke upgrade aspects");
    return flashStrike ? aspects.filter(aspect => aspect !== "targets") : aspects;
  };
}

export const killingStrokeSkill = {
  schemaVersion: 1,
  id: "final_strike",
  job: "ninja",
  legacyName: "Killing Stroke",
  name: { en: "Killing Stroke", "zh-TW": "一閃" },
  localization: { mode: "authored" },
  icon: "nj_issen",
  maxLevel: 1,
  description: {
    en: () => "Spend 10% of current HP nonlethally and convert it to damage at 2.0x, with cards adding 0.5x up to 4.0x. Target-count cards affect normal and Sacrificial Strike; Flash Strike excludes them and hits its destination circle once.",
    "zh-TW": () => "非致命地消耗目前生命的10%，並以2.0倍轉化為傷害；每張卡增加0.5倍，最高4.0倍。一般一閃與捨身一閃可受增加目標數卡片影響；瞬身一閃不受其影響，並只在抵達位置施放一次圓形攻擊。"
  },
  requirements: { weapons: [] },
  classification: { registryType: "single", tags: ["physical", "melee", "single", "neutral"] },
  stats: {
    cooldown: 10, damage: 150, hpCostRatio: 0.1,
    hpDamageMultiplier: 2, hpDamageMultiplierCap: 4
  },
  upgrades: [
    // Keep legacy effect keys for saved upgrades; native aspects provide new Damage/Cooldown picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devCritDamage", name: { en: "Critical Damage", "zh-TW": "暴擊傷害" }, base: 0, step: 0.2, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "hpConversion", name: { en: "HP-to-Damage Conversion (x)", "zh-TW": "生命轉傷害倍率（倍）" }, base: 0, step: 0.5, byRarity: [1, 1, 1, 1, 1], fmt: "n" }
  ],
  deity: {
    name: { en: "Blood Aegis", "zh-TW": "血之護身" },
    bloodAegisAbsorption: CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisAbsorption,
    bloodAegisDuration: CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisDuration,
    description: {
      en: "Convert 50% of the HP actually spent by Killing Stroke into a shield for 4 seconds. The shield does not stack; recasting preserves the greater remaining capacity and refreshes its duration.",
      "zh-TW": "將一閃實際消耗生命值的50%轉化為持續4秒的護盾。護盾容量不疊加；重新施放時保留較高的剩餘容量並刷新持續時間。"
    },
    texts: [{
      en: () => `Blood Aegis: ${Math.round(CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisAbsorption * 100)}% of HP spent becomes a non-stacking shield for ${CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisDuration} seconds.`,
      "zh-TW": () => `血之護身：將一閃實際消耗生命值的${Math.round(CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisAbsorption * 100)}%轉化為持續${CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisDuration}秒的護盾；護盾不疊加，重新施放時保留較高的剩餘容量並刷新持續時間。`
    }],
    effects: () => [{
      text: () => `Blood Aegis: ${Math.round(CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisAbsorption * 100)}% of HP spent becomes a non-stacking shield for ${CHUNIN_TALENT_BALANCE.finalStrike.bloodAegisDuration} seconds.`,
      mod: () => {}
    }]
  },
  registryMetadata: {},
  behavior(id, engine, { stats }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats.cooldown),
      dmg: engine.constant(stats.damage),
      count: engine.constant(1),
      target: "nearest",
      melee: true,
      sound: "attack_dagger",
      fx: (game, x, y) => {
        const name = game.stats.ext?.ninja_chunin_sacrificial_strike_final > 0
          ? "sacrificial" : "strike";
        return playFinalStrikeVisuals(game, engine, [name], { anchor: { x, y } })
          ? null : engine.sprite("str_setsudan", x, y, 0.8, 0);
      }
    });
    applyNinjaCardModifiers(weapon, { criticalDamage: true });
    const nativeMod = weapon.mod, nativeRelease = weapon.release;
    let flatDamage = 0, flatTarget = null;
    let lowHpDamage = 0;
    weapon.mod = function(game) {
      const mod = nativeMod.call(this, game);
      const ext = game.stats.ext ?? {};
      return {
        ...mod,
        dmg: (1 + mod.dmg) * (1 + lowHpDamage) - 1,
        cd: mod.cd + Math.max(0, ext.ninja_chunin_flash_strike_haste ?? 0),
        hit: {
          ...mod.hit,
          ...(flatDamage > 0 ? { mochiFlatDamage: flatDamage, mochiFlatTarget: flatTarget } : {})
        }
      };
    };
    weapon.release = function(game, ...args) {
      if (game.player.dead || !(game.hp > 0)) return false;
      const target = this.pick(game, Infinity).find(enemy =>
        !enemy.dead && !enemy.removed && enemy.hp > 0 && !(enemy.hiddenUntil > game.time)
      );
      if (!target) return false;
      loadFinalStrikeVisuals(game, engine);
      const scene = captureNinjaSkillScene(game, "final_strike", clearFinalStrikeScene);
      const ext = game.stats.ext ?? {};
      const initialHp = game.hp;
      const lowHpThreshold = CHUNIN_TALENT_BALANCE.finalStrike.lowHpThreshold;
      lowHpDamage = initialHp <= game.stats.maxHp * lowHpThreshold
        ? Math.max(0, ext.ninja_chunin_final_strike_low_hp_damage ?? 0)
        : 0;
      const hpCostRatio = stats.hpCostRatio +
        (ext.ninja_chunin_sacrificial_strike_final > 0
          ? CHUNIN_TALENT_BALANCE.finalStrike.additionalHpCost
          : 0);
      const spent = Math.min(game.hp * hpCostRatio, Math.max(0, game.hp - 1));
      game.hp -= spent;
      flatDamage = Math.min(
        stats.hpDamageMultiplierCap,
        stats.hpDamageMultiplier + this.eff("hpConversion") +
          Math.max(0, ext.ninja_chunin_final_strike_conversion ?? 0)
      ) * spent;
      flatTarget = target;
      const originalPosition = [game.player.x, game.player.y];
      const origin = { x: originalPosition[0], y: originalPosition[1] };
      let success = false;
      try {
        const flash = ext.ninja_chunin_flash_strike_final > 0;
        if (!flash) {
          success = nativeRelease.call(this, game, ...args);
          const aimedTarget = this.shot?.all?.[0] ?? this.shot?.e ?? target;
          const direction = success && ext.ninja_chunin_sacrificial_strike_final > 0
            ? finalStrikeRecoilDirection(game, origin, aimedTarget) : null;
          if (success && direction !== null) {
            playFinalStrikeVisuals(game, engine, [`sacrificial_recoil_${direction}`], {
              anchor: origin, layered: true
            });
          }
        } else {
          const destination = flashDestination(game, target, engine.unitsPerMeter);
          if (!destination) return false;
          [game.player.x, game.player.y] = destination;
          game.movePath = [];
          game.walk.updateFlow?.(destination[0], destination[1]);
          const mod = this.mod(game);
          const radius = (CHUNIN_TALENT_BALANCE.finalStrike.flashRadiusMeters +
            Math.max(0, ext.ninja_chunin_flash_strike_radius ?? 0)) *
            engine.unitsPerMeter * game.stats.areaMult * (1 + mod.area);
          const damage = this.cfg.dmg(this.level) * (1 + mod.dmg);
          const primaryHit = { ...mod.hit };
          const hit = { ...primaryHit };
          delete hit.afterHit;
          const power = this.power(game);
          const bonusDamage = flatDamage;
          const nativeFire = this.fire, noRepeat = this.noRepeat;
          let fired = false;
          // Flash is one delayed strike, not a native echo or mirror attack.
          this.noRepeat = true;
          this.fire = function(run) {
            if (!fired) {
              fired = true;
              engine.faceTarget(run, target.x, target.y);
              engine.animateAttack(run, this);
              engine.playSound(this.cfg.sound, 0.4, 3);
              this.hold = 0;
            }
            return true;
          };
          try {
            success = nativeRelease.call(this, game, { kind: "enemy", e: target, all: [target], only: true });
          } finally {
            this.fire = nativeFire;
            this.noRepeat = noRepeat;
          }
          if (success && isNinjaSkillSceneCurrent(game, scene)) {
            const center = { x: destination[0], y: destination[1] };
            playFinalStrikeVisuals(game, engine, ["departure"], { anchor: origin });
            playFinalStrikeVisuals(game, engine, ["arrival_back", "arrival_front"], {
              anchor: center, layered: true
            });
            const strike = { active: true };
            let pending = pendingStrikes.get(game);
            if (!pending) pendingStrikes.set(game, pending = new Set());
            pending.add(strike);
            game.schedule(0.5, () => {
              pending.delete(strike);
              if (!strike.active || !isNinjaSkillSceneCurrent(game, scene)) return;
              strike.active = false;
              const visual = playFinalStrikeVisuals(game, engine, ["flash_back", "flash_front"], {
                anchor: center, layered: true, scale: finalStrikeFlashScale(game, center, radius)
              });
              for (const enemy of game.enemiesInRadius(center.x, center.y, radius)) {
                if (enemy.dead || enemy.removed || enemy.hp <= 0 ||
                    enemy.hiddenUntil > game.time) continue;
                if (!visual) {
                  const fallback = engine.sprite("str_setsudan", enemy.x, enemy.y, 0.8, 0);
                  if (fallback) game.addFx(fallback);
                }
                game.damageEnemy(enemy, damage, {
                  ...(enemy === target ? primaryHit : hit),
                  src: id,
                  ...(enemy === target ? {} : { part: "Flash Strike", power }),
                  fromX: center.x,
                  fromY: center.y,
                  mochiFlatDamage: bonusDamage,
                  mochiFlatTarget: enemy
                });
              }
            });
          }
        }
        if (success && isNinjaSkillSceneCurrent(game, scene) && game.runItems.deityLevel(id) > 0) {
          grantFinalStrikeBloodAegis(game, spent, scene);
        }
        return success;
      } finally {
        if (!success) {
          game.hp += spent;
          if (game.player.x !== originalPosition[0] || game.player.y !== originalPosition[1]) {
            [game.player.x, game.player.y] = originalPosition;
            game.walk.updateFlow?.(originalPosition[0], originalPosition[1]);
          }
        }
        flatDamage = 0;
        flatTarget = null;
        lowHpDamage = 0;
      }
    };
    configureTargetAspectAvailability(weapon);
    installNinjaSkillSceneCleanup(weapon, clearFinalStrikeScene);
    return weapon;
  }
};
