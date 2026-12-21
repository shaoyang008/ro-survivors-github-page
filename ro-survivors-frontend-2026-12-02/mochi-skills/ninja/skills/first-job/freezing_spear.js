import { ninjaMarkConfig, applyNinjaFrostMark } from "../../mechanics/elemental-marks.js";

var ICE_SHATTER_MANIFEST_URL = "assets/str/str_ice_shatter/manifest.json";
var FREEZING_SPEAR_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_hyousensou/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
const freezingSplashMultipliers = new WeakMap();
function eligibleFreezingTargets(game, x, y, radius) {
  return game.enemiesInRadius(x, y, radius).filter(enemy =>
    !enemy.dead && !enemy.removed && !(enemy.hiddenUntil > game.time) && !(enemy.hp <= 0));
}
function freezingAreaMultiplier(count) {
  return 1 + 0.1 * Math.min(5, Math.max(0, count - 1));
}
export function installFreezingSpearHooks(hooks) {
  hooks.damageMult.push((game, _enemy, hit) => {
    if (hit.src !== "freezing_spear" || !hit.ninjaFreezingSplashRadius) return 1;
    let multiplier = freezingSplashMultipliers.get(hit);
    if (multiplier === undefined) {
      multiplier = freezingAreaMultiplier(eligibleFreezingTargets(
        game, hit.fromX, hit.fromY, hit.ninjaFreezingSplashRadius
      ).length);
      freezingSplashMultipliers.set(hit, multiplier);
    }
    return multiplier;
  });
}
var freezingSpearSkill = {
  schemaVersion: 1,
  id: "freezing_spear",
  job: "ninja",
  legacyName: "Hyousensou",
  name: { en: "Freezing Spear", "zh-TW": "冰閃槍" },
  localization: { mode: "authored" },
  icon: "nj_hyousensou",
  maxLevel: 8,
  description: {
    en: () => "Strike a target with water magic and deal reduced splash damage to nearby enemies within 1 meter.",
    "zh-TW": () => "以水屬性魔法攻擊目標，並對1公尺內的附近敵人造成降低後的濺射傷害。",
    legacy: () => "Golpea al objetivo seleccionado con magia de agua."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "water"]
  },
  stats: {
    cooldown: 5,
    sound: "nj_freezing_spear",
    soundVolume: 1.0,
    damage: 84,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    splashRadius: 60,
    splashRatio: 0.5,
    frostMark: ninjaMarkConfig.frost
  },
  upgrades: [],
  deity: {
    texts: [{
      en: (rank) => `Ice Shatter: strikes explode after 0.4 s for ${40 + 5 * (rank - 1)}% damage in a ${150 + 7.5 * (rank - 1)}-unit radius.`,
      "zh-TW": (rank) => `冰晶爆裂：每次命中在 0.4 秒後爆炸，造成 ${40 + 5 * (rank - 1)}% 傷害，半徑 ${150 + 7.5 * (rank - 1)}。`
    }],
    iceShatter: {
      damage: 0.4,
      damagePerRank: 0.05,
      radius: 150,
      radiusPerRank: 0.05,
      delay: 0.4,
      sound: "nj_ice_shatter",
      soundVolume: 2.0,
      color: 10478847,
      duration: 260,
      manifestUrl: ICE_SHATTER_MANIFEST_URL,
      onHit: () => {
      }
    },
    description: {
      en: "Ice Shatter creates delayed explosions at successful Freezing Spear impacts.",
      "zh-TW": "冰晶爆裂會在冰閃槍的成功命中位置延遲爆炸。"
    },
    effects: (helpers, config31) => [{
      text: (rank) => `Ice Shatter: ${(config31.iceShatter.damage + config31.iceShatter.damagePerRank * (rank - 1)) * 100}% explosion damage.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "water"] },
  behavior(id, engine, { stats: stats2, deity }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      sound: stats2.sound,
      splash: () => stats2.splashRadius,
      splashPct: stats2.splashRatio,
      onStrike: (game, strikeX, strikeY, _radius, target) => {
        applyNinjaFrostMark(
          game,
          target,
          (subject, talentId) => engine.talentValue(subject, talentId)
        );
        const deityRank = game.runItems.deityLevel(id);
        if (deityRank <= 0) return;
        const shatter = deity.iceShatter;
        const modifiers = weapon.mod(game);
        const primaryCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
        const damageRatio = shatter.damage + shatter.damagePerRank * (deityRank - 1);
        const areaMultiplier = game.stats.areaMult;
        const radius = shatter.radius * (1 + shatter.radiusPerRank * (deityRank - 1)) * areaMultiplier;
        game.schedule(shatter.delay, () => {
          const x = target?.x ?? strikeX;
          const y = target?.y ?? strikeY;
          engine.playSound(shatter.sound, shatter.soundVolume);
          const effect = engine.ringBurstEffect?.(
            x,
            y,
            radius,
            shatter.color,
            shatter.duration
          );
          if (effect) game.addFx(effect);
          if (engine.sharedFxAvailable?.()) {
            engine.sharedFx(game).frameSequence({
              manifestUrl: shatter.manifestUrl,
              anchor: { x, y },
              scale: FREEZING_SPEAR_VISUAL_CONFIG.scale * areaMultiplier,
              playbackSpeed: FREEZING_SPEAR_VISUAL_CONFIG.playbackSpeed,
              onError: (error) => console.warn("[ice-shatter-visual]", error)
            });
          }
          const targets = eligibleFreezingTargets(game, x, y, radius);
          const multiplier = game.stats.ext?.ninja_learn_freezing_spear
            ? freezingAreaMultiplier(targets.length) : 1;
          for (const enemy of targets) {
            const damage8 = primaryCoefficient * damageRatio * multiplier;
            game.damageEnemy(enemy, damage8, {
              src: id,
              part: "Ice Shatter",
              power: weapon.power(game),
              fromX: x,
              fromY: y,
              iceShatter: true
            });
            applyNinjaFrostMark(
              game,
              enemy,
              (subject, talentId) => engine.talentValue(subject, talentId)
            );
            shatter.onHit(game, enemy, damage8, deityRank);
          }
        });
      },
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...FREEZING_SPEAR_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[freezing-spear-visual]", error)
          });
        }
        return null;
      }
    });
    const nativeMod = weapon.mod;
    weapon.mod = function(game) {
      const mod = nativeMod.call(this, game);
      if (!game.stats.ext?.ninja_learn_freezing_spear) return mod;
      return {
        ...mod,
        hit: { ...mod.hit, ninjaFreezingSplashRadius: stats2.splashRadius * game.stats.areaMult * (1 + mod.area) }
      };
    };
    return weapon;
  }
};

export { freezingSpearSkill };
