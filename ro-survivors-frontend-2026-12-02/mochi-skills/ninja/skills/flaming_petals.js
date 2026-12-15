import { ninjaMarkConfig, applyNinjaBurnMark, applyNinjaCrimsonPetalScatterBurn } from "../mechanics/elemental-marks.js";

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
    en: () => "Strike selected targets with fire magic.",
    "zh-TW": () => "以火屬性魔法攻擊選定目標。",
    legacy: () => "Golpea los objetivos seleccionados con magia de fuego."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "fire"]
  },
  stats: {
    referenceCooldown: 2.4,
    cooldown: 2.4,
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
      en: (rank) => `Crimson Petal Scatter: each hit burns for ${10} seconds, dealing ${5 * (1 + 0.05 * (rank - 1))}% of the primary strike basis per second; each Burn Mark stack increases burning damage taken by 50% additively. Deaths spread the burn within ${150 * (1 + 0.05 * (rank - 1))} units.`,
      "zh-TW": (rank) => `紅蓮散華：每次命中造成燃燒，持續 ${10} 秒，每秒造成主要打擊基礎傷害的 ${5 * (1 + 0.05 * (rank - 1))}%；每層灼傷印記使承受的燃燒傷害加成 50%，加法疊加。死亡時在 ${150 * (1 + 0.05 * (rank - 1))} 範圍內傳播。`
    }],
    description: {
      en: "Burns targets and spreads on enemy death. Burn Marks amplify burning damage taken.",
      "zh-TW": "燃燒目標，並在敵人死亡時傳播。灼傷印記會增幅承受的燃燒傷害。"
    },
    crimsonPetalScatter: {
      ...ninjaMarkConfig.crimsonPetalScatter,
      onMarkedDeath: () => {
      }
    },
    effects: () => [{
      text: (rank) => `Crimson Petal Scatter: ${5 * (1 + 0.05 * (rank - 1))}% base DPS for 10 s; +50% burning damage taken per Burn Mark stack; spread radius ${150 * (1 + 0.05 * (rank - 1))} units.`,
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
      fxOnHit: true,
      fx: (game, x, y) => engine.sprite(
        "str_firehit",
        x,
        y,
        stats2.effectScale,
        0
      ),
      onStrike: (game, _x2, _y2, _radius, target) => {
        if (target?.dead === false) {
          const modifiers = weapon.mod(game);
          const snapshottedCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
          applyNinjaBurnMark(
            game,
            target,
            snapshottedCoefficient,
            (subject, talentId) => engine.talentValue(subject, talentId)
          );
          const deityRank = game.runItems.deityLevel(id);
          applyNinjaCrimsonPetalScatterBurn(
            game,
            target,
            snapshottedCoefficient,
            deityRank
          );
        }
        integration.onPrimaryHit(game, target, weapon);
      }
    });
    return weapon;
  }
};

export { flamingPetalsSkill };
