import { applyNinjaConductionMark } from "../../mechanics/elemental-marks.js";
import { captureNinjaSkillScene, isNinjaSkillSceneCurrent, installNinjaSkillSceneCleanup } from "../../mechanics/skill-lifecycle.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";

const config = CHUNIN_TALENT_BALANCE.lightningJolt;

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
      expiresAt: 0, lastHitAt: new WeakMap(), weapon: null, active: false, buff: null
    };
    armorStates.set(game, state);
  }
  return state;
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
    for (const enemy of game.enemiesInRadius(game.player.x, game.player.y, radius)) {
      if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
      if (enemy.dead || enemy.removed || enemy.hp <= 0 || enemy.hiddenUntil > game.time ||
          (state.lastHitAt.get(enemy) ?? -Infinity) > game.time) continue;
      state.lastHitAt.set(enemy, game.time + weapon.deity.contactInterval);
      game.damageEnemy(enemy, weapon.deity.auraDamage * (1 + mod.dmg), {
        ...mod.hit,
        src: weapon.id,
        part: "Lightning Armor",
        fromX: game.player.x,
        fromY: game.player.y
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
    en: (rank) => rank === 1 ? `Strike within ${config.radiusMeters} meters for ${config.damage} magic damage coefficient and apply a 6-second Conduction Mark, increasing magic damage taken by 15%. Mark Duration cards add up to 3 seconds.` : "+20% damage and +10% area.",
    "zh-TW": (rank) => rank === 1 ? `對周圍${config.radiusMeters}公尺造成${config.damage}係數魔法傷害，並施加6秒導電印記，使其受到魔法傷害增加15%；印記持續時間卡最多增加3秒。` : "傷害 +20%，範圍 +10%。",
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
    // Keep legacy effect keys for saved upgrades; AuraSkill aspects supply these new picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devArea", name: { en: "Area", "zh-TW": "範圍" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "markDuration", name: { en: "Conduction Mark Duration", "zh-TW": "導電印記持續時間" }, base: 0, step: 1, max: config.markDurationCardCap, byRarity: [1, 1, 1, 1, 1], fmt: "s" }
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
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radiusMeters * engine.unitsPerMeter, stats2.radiusPerRank),
      sound: "ef_thunderstorm",
      fx: (game, x, y, radius) => engine.sprite("str_setsudan", x, y, radius / (stats2.radiusMeters * engine.unitsPerMeter), 0)
    });
    const nativeRelease = skill.release;
    skill.release = function(game, ...args) {
      const state = stateFor(game);
      const success = nativeRelease.call(this, game, ...args);
      if (!success || armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return success;
      if (game.stats.ext.ninja_chunin_fourfold_thunder) {
        const { x, y } = game.player;
        const mod = this.mod(game);
        const radius = this.radiusNow(game, mod);
        const damage = this.cfg.dmg(this.level) * (1 + mod.dmg) * config.fourfoldDamageRatio;
        game.schedule(config.fourfoldDelay, () => {
          if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
          const offset = radius * config.fourfoldDistanceRatio;
          const strikeRadius = radius * config.fourfoldRadiusRatio;
          for (const [dx, dy] of [[offset, 0], [-offset, 0], [0, offset], [0, -offset]]) {
            if (armorStates.get(game) !== state || !isNinjaSkillSceneCurrent(game, state.scene)) return;
            const sx = x + dx, sy = y + dy;
            const effect = engine.sprite("str_setsudan", sx, sy, strikeRadius / (stats2.radiusMeters * engine.unitsPerMeter), 0);
            if (effect) game.addFx(effect);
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
