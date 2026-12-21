import { CHUNIN_JOB } from "../../progression.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";

var soulBalance = Object.freeze({
  cooldown: 25,
  duration: 10,
  attributeBonusBase: 0.12,
  attributeBonusStep: 0.02,
  attributeBonusRarity: Object.freeze([1, 2, 3, 4, 5]),
  cooldownReductionBase: 0,
  cooldownReductionStep: 0.05,
  cooldownReductionRarity: Object.freeze([1, 2, 3, 4, 5]),
  durationBonusBase: 0,
  durationBonusStep: 2,
  durationBonusRarity: Object.freeze([1, 2, 3, 4, 5])
});
var soulMasteryConfig = Object.freeze({
  growthPerSecond: 0.1,
  baseMaximum: 1,
  maximumPerRank: 0.1,
  recomputeInterval: 0.1
});
var soulSpecializationTalents = Object.freeze({
  throwing: "ninja.0.blaze_shuriken",
  stealth: "ninja.2.kunai_storm",
  ninjutsu: "ninja.1.ninjutsu_secret_art"
});
var SOUL_INT_BONUS_EXT = "ninja_focused_mind";
const mikiriByGame = new WeakMap();
const basicAttackEvents = new WeakMap();
const wrappedBasicAttacks = new WeakSet();
const mikiriVisuals = ["activate_back", "activate_front"].map(name => ({
  name,
  manifestUrl: new URL(`../../../../assets/str/str_ninja_mikiri/${name}/manifest.json`, import.meta.url).href
}));

function preloadMikiriVisuals(runtime) {
  return Promise.all(mikiriVisuals.map(visual => runtime.preloadFrameSequence(visual)));
}

function playMikiriVisual(game, engine, constructors) {
  if (!engine.sharedFxAvailable?.()) return;
  const runtime = engine.sharedFx(game);
  const startedAt = game.time;
  void preloadMikiriVisuals(runtime).then(() => {
    if (game.state === "over" || game.player.dead || game.time - startedAt >= 1) return;
    for (const [index, visual] of mikiriVisuals.entries()) {
      const effect = runtime.frameSequence({
        manifestUrl: visual.manifestUrl,
        scale: 1.5,
        onError: error => console.warn(`[mikiri-${visual.name}]`, error)
      });
      if (!effect) continue;
      try {
        const view = effect.view;
        // Keep native FX positioning on a placeholder while the animation follows the player.
        const placeholder = new constructors.Container();
        const destroy = effect.destroy;
        effect.view = placeholder;
        effect.destroy = function() {
          destroy.call(this);
          placeholder.destroy({ children: true });
        };
        const spriteIndex = game.player.view.getChildIndex(game.player.sprite);
        game.player.view.addChildAt(view, spriteIndex + index);
      } catch (error) {
        effect.destroy();
        throw error;
      }
    }
  }).catch(error => console.warn("[mikiri-visual]", error));
}

function mikiriActive(game) {
  const active = (game.classDef?.id === "ninja" || game.classDef?.id === CHUNIN_JOB) &&
    game.buffs.get("strInt")?.skill === "ninja_soul" &&
    game.buffValue("strInt") > 0 && game.stats.ext?.ninja_blade_mikiri > 0;
  if (!active) {
    const state = mikiriByGame.get(game);
    if (state) {
      state.empowered = false;
      state.protectionUntil = 0;
    }
  }
  return active;
}

function wrapMikiriBasicAttack(game) {
  if (game.classDef?.id !== "ninja" && game.classDef?.id !== CHUNIN_JOB) return;
  const weapon = game.weapons?.find(w => w.id === game.basicAttack);
  if (!weapon || wrappedBasicAttacks.has(weapon) ||
      typeof weapon.fire !== "function" || typeof weapon.shoots !== "function" ||
      typeof weapon.cfg?.range !== "function" || typeof weapon.mod !== "function") return;
  const fire = weapon.fire;
  const mod = weapon.mod;
  weapon.mod = function(run, ...args) {
    const result = mod.call(this, run, ...args);
    const attackSpeed = run.classDef?.id === CHUNIN_JOB
      ? Math.max(0, run.stats.ext?.ninja_chunin_basic_attack_speed ?? 0)
      : 0;
    return attackSpeed > 0
      ? { ...result, cd: Math.min(0.95, result.cd + attackSpeed) }
      : result;
  };
  weapon.fire = function(run, ...args) {
    if (this.id !== run.basicAttack || this.shoots(run)) return fire.call(this, run, ...args);
    const previous = basicAttackEvents.get(run);
    basicAttackEvents.set(run, { rolled: false });
    try {
      return fire.call(this, run, ...args);
    } finally {
      if (previous) basicAttackEvents.set(run, previous);
      else basicAttackEvents.delete(run);
    }
  };
  wrappedBasicAttacks.add(weapon);
}

export function installMikiriEmpowerment(weapon) {
  const fire = weapon.fire;
  const mod = weapon.mod;
  let empowered = false;
  weapon.mod = function(game) {
    const result = mod.call(this, game);
    return empowered ? { ...result, dmg: (1 + result.dmg) * 1.5 - 1 } : result;
  };
  weapon.fire = function(game, ...args) {
    const state = mikiriByGame.get(game);
    const useEmpowerment = mikiriActive(game) && !!state?.empowered;
    const previous = empowered;
    empowered = useEmpowerment;
    try {
      const success = fire.call(this, game, ...args);
      if (success && useEmpowerment) state.empowered = false;
      return success;
    } finally {
      empowered = previous;
    }
  };
}

export function installNinjaBladeRuntimeHooks(hooks, skillTags, engine, constructors) {
  hooks.start.push(game => {
    wrapMikiriBasicAttack(game);
    if ((game.classDef?.id === "ninja" || game.classDef?.id === CHUNIN_JOB) && engine.sharedFxAvailable?.()) {
      void preloadMikiriVisuals(engine.sharedFx(game)).catch(error => console.warn("[mikiri-preload]", error));
    }
  });
  hooks.tick.push(game => {
    wrapMikiriBasicAttack(game);
    mikiriActive(game);
  });
  hooks.hit.push((game, _enemy, damage, hit) => {
    const event = basicAttackEvents.get(game);
    if (!event || event.rolled || hit.src !== game.basicAttack || damage <= 0 ||
        (hit.part && hit.part !== "Cono") || !mikiriActive(game)) return;
    event.rolled = true;
    let state = mikiriByGame.get(game);
    if (state && game.time < state.nextProc) return;
    if (Math.random() >= 0.3) return;
    if (!state) {
      state = {};
      mikiriByGame.set(game, state);
    }
    state.nextProc = game.time + 3;
    state.protectionUntil = game.time + 1;
    state.empowered = true;
    playMikiriVisual(game, engine, constructors);
    const cooldownRanks = game.stats.ext?.ninja_chunin_flash_strike_mikiri ?? 0;
    if (cooldownRanks > 0) {
      const finalStrike = game.weapons?.find(weapon => weapon.id === "final_strike");
      if (finalStrike && Number.isFinite(finalStrike.timer)) {
        finalStrike.timer = Math.max(
          0,
          finalStrike.timer - CHUNIN_TALENT_BALANCE.finalStrike.mikiriCooldownReduction * cooldownRanks
        );
      }
    }
  });
  hooks.hurt.push((game, damage) => {
    const state = mikiriByGame.get(game);
    if (damage <= 0 || !state || !mikiriActive(game) || game.time >= state.protectionUntil) return damage;
    return Math.max(1, Math.round(damage * 0.6));
  });
  hooks.damageMult.push((game, _enemy, hit) => {
    const bonus = game.stats.ext?.ninja_blade_damage ?? 0;
    if (!bonus || (game.classDef?.id !== "ninja" && game.classDef?.id !== CHUNIN_JOB)) return 1;
    const weapon = game.weapons?.find(w => w.id === hit.src);
    const melee = weapon ? weapon.has("melee") && !(weapon.id === game.basicAttack && weapon.shoots?.(game)) :
      skillTags[hit.src]?.includes("melee");
    return melee ? 1 + bonus : 1;
  });
}
var specializationEffects = /* @__PURE__ */ new Map();
function registerSoulSpecializationEffect(talentId, effect) {
  if (typeof talentId !== "string" || typeof effect !== "function") {
    throw new Error("Invalid Soul specialization integration");
  }
  specializationEffects.set(talentId, effect);
  return effect;
}
function applySoulSpecializationEffects(game, engine, talentValue, duration) {
  for (const [talentId, effect] of specializationEffects) {
    const talentKey = talentId.split(".").pop();
    if (talentValue(game, talentKey) > 0) {
      effect(game, engine, talentValue(game, talentKey), duration);
    }
  }
}
var soulSkill = {
  schemaVersion: 1,
  id: "ninja_soul",
  job: "ninja",
  legacyName: "Soul",
  name: { en: "Soul", "zh-TW": "念" },
  localization: { mode: "authored" },
  icon: "nj_nen",
  maxLevel: 6,
  description: {
    en: (rank) => `For ${soulBalance.duration + soulBalance.durationBonusStep * (rank - 1)} seconds: +${Math.round((soulBalance.attributeBonusBase + soulBalance.attributeBonusStep * (rank - 1)) * 100)}% STR and INT. With Phantom Ninja Tools, Phantom Blade makes Shurikens created during Soul split into two 25% damage phantoms on each enemy hit, and each Kunai creates a 50% damage phantom.`,
    "zh-TW": (rank) => `持續 ${soulBalance.duration + soulBalance.durationBonusStep * (rank - 1)} 秒：STR 與 INT +${Math.round((soulBalance.attributeBonusBase + soulBalance.attributeBonusStep * (rank - 1)) * 100)}%。習得念・幻影忍具後，念・幻刃之術使念持續期間投出的手裏劍每次命中敵人時分出兩枚各造成 25% 傷害的幻影；每枚苦無則產生一枚造成 50% 傷害的幻影。`
  },
  requirements: { weapons: [] },
  classification: { registryType: "buff", tags: ["buff", "soul", "ninja"] },
  stats: {
    cooldown: soulBalance.cooldown,
    duration: soulBalance.duration,
    enemyRange: 500,
    recomputeDelay: 0.01,
    sound: "ac_concentration",
    soundVolume: 0.5,
    castSprite: "str_concentration",
    castSpriteScale: 1,
    castSpriteRotation: 0
  },
  upgrades: [{
    key: "strInt",
    name: { en: "STR and INT bonus", "zh-TW": "STR 與 INT 加成" },
    base: soulBalance.attributeBonusBase,
    step: soulBalance.attributeBonusStep,
    byRarity: soulBalance.attributeBonusRarity,
    fmt: "pct"
  }],
  deity: {
    name: { en: "Zen", "zh-TW": "禪" },
    texts: [{
      en: (rank) => `Zen: while Soul remains continuously active, its STR and INT bonus grows by 10% of its upgraded value per second, up to ${100 + 10 * (rank - 1)}%.`,
      "zh-TW": (rank) => `禪：念持續連續啟動時，每秒使其 STR 與 INT 加成增加升級後數值的 10%，最多增加 ${100 + 10 * (rank - 1)}%。`
    }],
    description: {
      en: "Mastery grows Soul's STR and INT bonus without changing base attributes.",
      "zh-TW": "極意持續提高念的 STR 與 INT 加成，不改變角色基礎素質。"
    },
    mastery: soulMasteryConfig,
    effects: () => [{
      text: (rank) => `Zen: +10% of Soul's upgraded STR/INT bonus per second, maximum ${100 + 10 * (rank - 1)}%.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: {},
  behavior(id, engine, definition) {
    const stats2 = definition.stats;
    return new engine.BuffSkill(id, engine.constant(stats2.cooldown), (game, level, self2) => {
      if (!game.nearestEnemy(stats2.enemyRange)) return false;
      engine.playSound(stats2.sound, stats2.soundVolume);
      game.player.cast();
      if (stats2.castSprite) {
        game.addFx(engine.followEffect(
          engine.sprite(
            stats2.castSprite,
            game.player.x,
            game.player.y,
            stats2.castSpriteScale ?? 1,
            stats2.castSpriteRotation ?? 0
          ),
          game.player
        ));
      }
      const bonus = self2.eff("strInt") + soulBalance.attributeBonusStep * (level - 1);
      const duration = (stats2.duration + soulBalance.durationBonusStep * (level - 1)) * self2.dur(game) +
        (game.stats.ext?.ninja_soul_duration ?? 0);
      mikiriActive(game);
      game.addBuff("strInt", bonus, duration, self2.id);
      const deityRank = game.runItems.deityLevel(id);
      if (deityRank > 0) {
        const existing = game.buffValue("soulMastery");
        game.addBuff("soulMastery", existing, duration, self2.id);
      } else {
        game.clearBuff("soulMastery");
      }
      game.recomputeStats();
      game.schedule(duration + (stats2.recomputeDelay ?? 0.01), () => game.recomputeStats());
      applySoulSpecializationEffects(
        game,
        engine,
        (target, talentId) => engine.talentValue(target, talentId),
        duration
      );
      return true;
    }, ["duration"]);
  }
};
function installSoulMasteryRuntimeHook(hooks) {
  (hooks.statModifiers ??= []).push((game, stats2) => {
    const baseBonus = game.buffValue("strInt");
    if (baseBonus <= 0) return;
    const mastery = game.buffValue("soulMastery");
    const intMagnitude = 1 + (stats2.ext?.[SOUL_INT_BONUS_EXT] ?? 0);
    stats2.str *= 1 + baseBonus * (1 + mastery);
    stats2.int *= 1 + baseBonus * intMagnitude * (1 + mastery);
  });
  hooks.tick.push((game, delta) => {
    const soulActive = game.buffValue("strInt") > 0;
    const masteryBuff = game.buffs.get("soulMastery");
    if (!soulActive) {
      if (masteryBuff) {
        game.clearBuff("soulMastery");
        game.recomputeStats();
      }
      return;
    }
    const rank = game.runItems.deityLevel("ninja_soul");
    if (rank <= 0) {
      if (masteryBuff) {
        game.clearBuff("soulMastery");
        game.recomputeStats();
      }
      return;
    }
    if (!masteryBuff) return;
    const maximum = soulMasteryConfig.baseMaximum + soulMasteryConfig.maximumPerRank * (rank - 1);
    const previous = masteryBuff.value;
    masteryBuff.value = Math.min(
      maximum,
      previous + soulMasteryConfig.growthPerSecond * delta
    );
    masteryBuff.recomputeAcc = (masteryBuff.recomputeAcc ?? 0) + delta;
    if (masteryBuff.value !== previous && masteryBuff.recomputeAcc >= soulMasteryConfig.recomputeInterval) {
      masteryBuff.recomputeAcc %= soulMasteryConfig.recomputeInterval;
      game.recomputeStats();
    }
  });
}

export { soulSkill, soulSpecializationTalents, installSoulMasteryRuntimeHook };
