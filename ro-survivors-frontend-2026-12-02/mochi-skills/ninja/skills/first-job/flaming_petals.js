import { ninjaMarkConfig, applyNinjaBurnMark, applyNinjaCrimsonPetalScatterBurn, remainingNinjaBurnDamage } from "../../mechanics/elemental-marks.js";

var flamingPetalsOverkillConfig = Object.freeze({
  damageRatio: 0.5,
  radiusMeters: 1.8
});
var flamingPetalsSkill = {
  schemaVersion: 1,
  id: "flaming_petals",
  job: "ninja",
  legacyName: "Flaming Petals",
  name: { en: "Flaming Petals", "zh-TW": "火炎花" },
  localization: { mode: "authored" },
  icon: "nj_kouenka",
  maxLevel: 8,
  description: {
    en: () => "Strike targets with fire magic and burn them for 50% of resolved hit damage over 4 seconds. Direct kills also splash 50% of overkill damage to nearby enemies within 1.8 meters.",
    "zh-TW": () => "以火屬性魔法攻擊目標，並在4秒內燃燒造成相當於實際命中傷害50%的傷害；超額傷害的50%也會濺射至1.8公尺內的敵人。",
    legacy: () => "Golpea los objetivos seleccionados con magia de fuego."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "fire"]
  },
  stats: {
    cooldown: 6,
    damage: 72,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    effectScale: 0.8,
    burnMark: ninjaMarkConfig.burn
  },
  integration: {
    onPrimaryHit: () => {
    },
    onMarkedDeath: () => {
    }
  },
  upgrades: [],
  deity: {
    name: { en: "Crimson Petal Scatter", "zh-TW": "紅蓮散華" },
    texts: [{
      en: (rank) => `Crimson Petal Scatter: burn damage +${5 * (rank - 1)}% per deity rank after rank 1; burning enemies spread their existing burn on death within ${150 * (1 + 0.05 * (rank - 1))} units.`,
      "zh-TW": (rank) => `紅蓮散華：神格第1階後每階燃燒傷害 +${5 * (rank - 1)}%；燃燒中的敵人死亡時，會在${150 * (1 + 0.05 * (rank - 1))}範圍內傳播既有燃燒。`
    }],
    description: {
      en: "Increases Flaming Petals burn damage by deity rank and spreads existing burns when affected enemies die.",
      "zh-TW": "依神格階級提高火炎花燃燒傷害，並在受燃燒的敵人死亡時傳播既有燃燒。"
    },
    crimsonPetalScatter: {
      ...ninjaMarkConfig.crimsonPetalScatter,
      onMarkedDeath: () => {
      }
    },
    effects: () => [{
      text: (rank) => `Crimson Petal Scatter: burn damage +${5 * (rank - 1)}% per deity rank after rank 1; death spread radius ${150 * (1 + 0.05 * (rank - 1))} units.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "fire"] },
  behavior(id, engine, { stats: stats2, integration }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      castSounds: ["ef_firearrow", "ef_firearrow2", "ef_firearrow3"],
      hit: () => ({
        afterHit: (game, target, resolvedDamage) => {
          if (!target || target.dead || target.removed || !Number.isFinite(resolvedDamage) || resolvedDamage <= 0) return;
          const overkillDamage = Math.max(0, -target.hp);
          const bonus = game.stats.ext?.ninja_learn_flaming_petals
            ? remainingNinjaBurnDamage(game, target) * 0.5 : 0;
          if (bonus > 0 && target.hp > 0) {
            game.schedule(0, () => {
              if (target.dead || target.removed || target.hp <= 0) return;
              game.damageEnemy(target, bonus, {
                src: id, part: "Flaming Petals Burn Burst",
                fromX: target.x, fromY: target.y, final: true, mochiFinalExact: true,
                mochiBurnDamage: true
              });
            });
          }
          applyNinjaBurnMark(
            game,
            target,
            resolvedDamage,
            (subject, talentId) => engine.talentValue(subject, talentId)
          );
          applyNinjaCrimsonPetalScatterBurn(
            game,
            target,
            resolvedDamage,
            game.runItems.deityLevel(id)
          );
          if (overkillDamage <= 0) return;
          const radius = flamingPetalsOverkillConfig.radiusMeters * engine.unitsPerMeter;
          const splashDamage = overkillDamage * flamingPetalsOverkillConfig.damageRatio;
          for (const nearby of game.enemiesInRadius(target.x, target.y, radius)) {
            if (nearby === target || nearby.dead || nearby.removed) continue;
            game.damageEnemy(nearby, splashDamage, {
              src: id,
              part: "Flaming Petals Overkill",
              fromX: target.x,
              fromY: target.y,
              final: true,
              finalExact: true,
              ninjaFlamingPetalsOverkill: true
            });
            const effect = engine.sprite(
              "str_firehit",
              nearby.x,
              nearby.y,
              stats2.effectScale,
              0
            );
            if (effect) game.addFx(effect);
          }
        }
      }),
      fxOnHit: true,
      fx: (game, x, y) => engine.sprite(
        "str_firehit",
        x,
        y,
        stats2.effectScale,
        0
      ),
      onStrike: (game, _x2, _y2, _radius, target) => {
        integration.onPrimaryHit(game, target, weapon);
      }
    });
    return weapon;
  }
};

export { flamingPetalsSkill };
