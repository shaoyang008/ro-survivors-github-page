import { installMikiriEmpowerment } from "./soul.js";
import { triggerCloneSkillEcho } from "../../mechanics/clone-skill-echo.js";

var hazeSlasherStats = Object.freeze({
  cooldown: 7,
  damage: 75,
  damagePerRank: 0.2,
  radius: 120,
  radiusPerRank: 0.05,
  hideDuration: 3,
  hideDurationPerRank: 0.3,
  maxHideDuration: 5,
  hideSound: "ef_hiding",
  hideSoundVolume: 0.5,
  sound: "attack_dagger"
});
var HAZE_SLASHER_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_haze_slasher/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
var hazeSlasherDeityConfig = Object.freeze({
  baseRadius: 210,
  radiusPerRank: 15,
  maxRadius: 270,
  baseDuration: 4,
  durationPerRank: 0.5,
  maxDuration: 6,
  enemyLingerDuration: 1,
  coneAngle: 120,
  coneDamageRatio: 1,
  fleeBonus: 0.20,
  damageVulnerability: 0.20
});
const hazeMistByGame = new WeakMap();
const wrappedBasicAttackWeapons = new WeakSet();
const activeBasicAttackEvents = new WeakMap();

function getHazeMistState(game, create = false) {
  let state = hazeMistByGame.get(game);
  if (!state && create) {
    state = { zones: [], enemyUntil: new Map(), playerFleeActive: false };
    hazeMistByGame.set(game, state);
  }
  return state;
}

function playerMistZone(game) {
  if (!game?.player || game.player.dead) return null;
  const state = getHazeMistState(game);
  if (!state) return null;
  return state.zones.find((zone) =>
    zone.expiresAt > game.time &&
    (game.player.x - zone.x) ** 2 + (game.player.y - zone.y) ** 2 <= zone.radius ** 2
  ) ?? null;
}

function synchronizePlayerFlee(game, state) {
  const active = isNinjaPlayerInHazeMist(game);
  if (state.playerFleeActive === active) return;
  if (typeof game.recomputeStats !== "function") {
    throw new Error("Missing native runtime capability: recomputeStats");
  }
  state.playerFleeActive = active;
  game.recomputeStats();
}

function wrapBasicAttack(game) {
  const weapon = game.weapons?.find((skill) =>
    skill.id === game.basicAttack &&
    typeof skill.cfg?.range === "function" &&
    typeof skill.reach === "function" &&
    typeof skill.fire === "function"
  );
  if (!weapon || wrappedBasicAttackWeapons.has(weapon)) return;

  const originalFire = weapon.fire;
  weapon.fire = function (run, ...args) {
    const originalConfig = this.cfg;
    if (this.id !== run.basicAttack || typeof originalConfig?.range !== "function") {
      return originalFire.call(this, run, ...args);
    }

    const zone = playerMistZone(run);
    const previousEvent = activeBasicAttackEvents.get(run);
    activeBasicAttackEvents.set(run, {});
    let coneConfigApplied = false;
    try {
      if (zone && originalConfig && typeof originalConfig === "object") {
        const existingCone = originalConfig.cone ?? {};
        this.cfg = {
          ...originalConfig,
          cone: {
            ...existingCone,
            pct: zone.coneDamageRatio,
            angle: zone.coneAngle,
            fx: existingCone.fx ?? zone.coneVisual
          },
          coneByReach: true
        };
        coneConfigApplied = true;
      }
      return originalFire.call(this, run, ...args);
    } finally {
      if (coneConfigApplied) this.cfg = originalConfig;
      if (previousEvent) activeBasicAttackEvents.set(run, previousEvent);
      else activeBasicAttackEvents.delete(run);
    }
  };
  wrappedBasicAttackWeapons.add(weapon);
}

export function hazeMistParameters(rank, config) {
  const deityRank = Math.max(1, Math.floor(rank));
  return {
    radius: Math.min(config.maxRadius, config.baseRadius + config.radiusPerRank * (deityRank - 1)),
    duration: Math.min(config.maxDuration, config.baseDuration + config.durationPerRank * (deityRank - 1))
  };
}

export function createNinjaHazeMist(game, rank, config, coneVisual) {
  if (!(rank > 0)) return;
  const { radius, duration } = hazeMistParameters(rank, config);
  const state = getHazeMistState(game, true);
  const zone = {
    x: game.player.x,
    y: game.player.y,
    radius: radius * game.stats.areaMult,
    expiresAt: game.time + duration,
    enemyLingerDuration: config.enemyLingerDuration,
    coneAngle: config.coneAngle,
    coneDamageRatio: config.coneDamageRatio,
    coneVisual
  };
  state.zones.push(zone);
  for (const enemy of game.enemiesInRadius(zone.x, zone.y, zone.radius)) {
    if (enemy.dead || enemy.removed) continue;
    state.enemyUntil.set(enemy, game.time + zone.enemyLingerDuration);
  }
  wrapBasicAttack(game);
  synchronizePlayerFlee(game, state);
  return zone;
}

export function isNinjaPlayerInHazeMist(game) {
  return !!playerMistZone(game);
}

export function currentNinjaBasicAttackEvent(game) {
  return activeBasicAttackEvents.get(game) ?? null;
}

export function isNinjaEnemyInHazeMist(game, enemy) {
  if (!enemy || enemy.dead || enemy.removed) return false;
  const state = getHazeMistState(game);
  if (!state) return false;

  const lingeringUntil = state.enemyUntil.get(enemy);
  if (lingeringUntil > game.time) return true;
  if (lingeringUntil !== void 0) state.enemyUntil.delete(enemy);

  for (const zone of state.zones) {
    if (zone.expiresAt <= game.time) continue;
    if ((enemy.x - zone.x) ** 2 + (enemy.y - zone.y) ** 2 > zone.radius ** 2) continue;
    state.enemyUntil.set(enemy, game.time + zone.enemyLingerDuration);
    return true;
  }
  return false;
}

function ninjaHazeMistDamageMultiplier(game, enemy, hit, config, skillTags) {
  if (!isNinjaEnemyInHazeMist(game, enemy) || typeof hit?.src !== "string") return 1;
  const tags = skillTags?.[hit.src];
  return Array.isArray(tags) && tags.includes("physical")
    ? 1 + config.damageVulnerability
    : 1;
}

export function installNinjaHazeMistRuntimeHooks(hooks, config, skillTags) {
  hooks.statModifiers.push((game, stats) => {
    const active = isNinjaPlayerInHazeMist(game);
    const state = getHazeMistState(game);
    if (state) state.playerFleeActive = active;
    if (active) stats.flee += config.fleeBonus;
  });
  hooks.damageMult.push((game, enemy, hit) =>
    ninjaHazeMistDamageMultiplier(game, enemy, hit, config, skillTags)
  );
  hooks.tick.push((game) => {
    const state = getHazeMistState(game);
    if (!state) return;

    state.zones = state.zones.filter((zone) => zone.expiresAt > game.time);
    for (const zone of state.zones) {
      for (const enemy of game.enemiesInRadius(zone.x, zone.y, zone.radius)) {
        if (enemy.dead || enemy.removed) continue;
        state.enemyUntil.set(enemy, game.time + zone.enemyLingerDuration);
      }
    }
    for (const [enemy, until] of state.enemyUntil) {
      if (enemy.dead || enemy.removed || until <= game.time) state.enemyUntil.delete(enemy);
    }

    synchronizePlayerFlee(game, state);

    if (state.zones.length) wrapBasicAttack(game);
    if (!state.zones.length && !state.enemyUntil.size) hazeMistByGame.delete(game);
  });
}
var hazeSlasherSkill = {
  schemaVersion: 1,
  id: "haze_slasher",
  job: "ninja",
  legacyName: "Haze Slasher",
  name: { en: "Haze Slasher (Kasumikiri)", "zh-TW": "霧割（Kasumikiri）" },
  localization: { mode: "authored" },
  icon: "nj_kasumikiri",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1
      ? `Slash nearby enemies in a short-range physical area and hide for ${hazeSlasherStats.hideDuration} seconds.`
      : `+${Math.round(hazeSlasherStats.damagePerRank * 100)}% damage and +${Math.round(hazeSlasherStats.radiusPerRank * 100)}% area. Hiding lasts up to ${hazeSlasherStats.maxHideDuration} seconds.`,
    "zh-TW": (rank) => rank === 1
      ? `以短距離物理斬擊攻擊周圍敵人，並隱身 ${hazeSlasherStats.hideDuration} 秒。`
      : `傷害 +${Math.round(hazeSlasherStats.damagePerRank * 100)}%，範圍 +${Math.round(hazeSlasherStats.radiusPerRank * 100)}%；隱身時間最高 ${hazeSlasherStats.maxHideDuration} 秒。`,
    legacy: () => "Slash nearby enemies."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "aoe",
    tags: ["aura", "area", "melee", "physical", "neutral"]
  },
  stats: hazeSlasherStats,
  upgrades: [],
  deity: {
    name: { en: "Hidden Mist Technique", "zh-TW": "霧隱之術" },
    texts: [{
      en: (rank) => {
        const { radius, duration } = hazeMistParameters(rank, hazeSlasherDeityConfig);
        const fleeBonus = Math.round(hazeSlasherDeityConfig.fleeBonus * 100);
        const damageVulnerability = Math.round(hazeSlasherDeityConfig.damageVulnerability * 100);
        return `Hidden Mist Technique: casting Haze Slasher creates stationary mist (radius ${radius}, duration ${duration} seconds). While inside, the Ninja gains ${fleeBonus} percentage points of Flee and melee basic attacks become ${hazeSlasherDeityConfig.coneAngle}° cones dealing normal damage. Enemies in the mist take ${damageVulnerability}% increased physical damage; the effect lingers for ${hazeSlasherDeityConfig.enemyLingerDuration} second after they leave. Mist effects do not stack.`;
      },
      "zh-TW": (rank) => {
        const { radius, duration } = hazeMistParameters(rank, hazeSlasherDeityConfig);
        const fleeBonus = Math.round(hazeSlasherDeityConfig.fleeBonus * 100);
        const damageVulnerability = Math.round(hazeSlasherDeityConfig.damageVulnerability * 100);
        return `施放霧割時，在原地形成濃霧（半徑 ${radius}，持續 ${duration} 秒）。忍者在濃霧中迴避率增加${fleeBonus}個百分點，近戰普通攻擊轉變為${hazeSlasherDeityConfig.coneAngle}度扇形攻擊（主、副目標均造成正常傷害）。霧中的敵人受到物理傷害增加${damageVulnerability}%，離開濃霧後效果持續${hazeSlasherDeityConfig.enemyLingerDuration}秒。濃霧效果不可疊加。`;
      }
    }],
    description: {
      en: `Casting Haze Slasher creates stationary mist. The Ninja gains ${Math.round(hazeSlasherDeityConfig.fleeBonus * 100)} percentage points of Flee and full-damage ${hazeSlasherDeityConfig.coneAngle}° melee basic attack cones while inside. Enemies take ${Math.round(hazeSlasherDeityConfig.damageVulnerability * 100)}% increased physical damage, lingering for ${hazeSlasherDeityConfig.enemyLingerDuration} second after leaving; mist effects do not stack.`,
      "zh-TW": `施放霧割時，在原地形成濃霧。忍者在濃霧中迴避率增加${Math.round(hazeSlasherDeityConfig.fleeBonus * 100)}個百分點，近戰普通攻擊轉變為${hazeSlasherDeityConfig.coneAngle}度扇形攻擊。霧中的敵人受到物理傷害增加${Math.round(hazeSlasherDeityConfig.damageVulnerability * 100)}%，離開濃霧後效果持續${hazeSlasherDeityConfig.enemyLingerDuration}秒。濃霧效果不可疊加。`
    },
    effects: () => [{
      text: (rank) => {
        const { radius, duration } = hazeMistParameters(rank, hazeSlasherDeityConfig);
        const fleeBonus = Math.round(hazeSlasherDeityConfig.fleeBonus * 100);
        const damageVulnerability = Math.round(hazeSlasherDeityConfig.damageVulnerability * 100);
        return `Hidden Mist Technique: stationary mist, radius ${radius}, duration ${duration} seconds. The Ninja gains ${fleeBonus} percentage points of Flee and full-damage ${hazeSlasherDeityConfig.coneAngle}° melee basic attack cones while inside. Enemies take ${damageVulnerability}% increased physical damage for ${hazeSlasherDeityConfig.enemyLingerDuration} second after leaving; mist effects do not stack.`;
      },
      mod: () => {
      }
    }]
  },
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    let weapon;
    weapon = new engine.AuraSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      radius: engine.relativeScale(stats2.radius, stats2.radiusPerRank),
      sound: stats2.sound,
      cast: (game) => {
        const deityRank = game.runItems.deityLevel(id);
        if (deityRank > 0) {
          const zone = createNinjaHazeMist(game, deityRank, hazeSlasherDeityConfig, engine.basicAttackConeVisual);
          if (engine.sharedFxAvailable?.()) engine.sharedFx(game).frameSequence({
            manifestUrl: new URL("../../../../assets/mist/manifest.json", import.meta.url).href,
            anchor: zone, scale: zone.radius / 146, ground: true, zone
          });
        }
        const duration = Math.min(
          stats2.maxHideDuration,
          stats2.hideDuration + stats2.hideDurationPerRank * (weapon.level - 1)
        );
        engine.playSound(stats2.hideSound, stats2.hideSoundVolume);
        game.hidePlayer(duration);
      },
      fx: (game, x, y) => {
        if (engine.sharedFxAvailable?.()) {
          engine.sharedFx(game).frameSequence({
            ...HAZE_SLASHER_VISUAL_CONFIG,
            anchor: { x, y },
            onError: (error) => console.warn("[haze-slasher-visual]", error)
          });
        }
        return null;
      }
    });
    installMikiriEmpowerment(weapon);
    const nativeFire = weapon.fire;
    weapon.fire = function(game, ...args) {
      const success = nativeFire.call(this, game, ...args);
      if (success) {
        const mod = this.mod(game);
        const radius = this.cfg.radius(this.level) * game.stats.areaMult * (1 + mod.area);
        triggerCloneSkillEcho(game, {
          weapon: this, skillId: id, shape: "area", radius, part: "Haze Slasher",
          visual: decoy => this.cfg.fx(game, decoy.x, decoy.y, radius)
        });
      }
      return success;
    };
    return weapon;
  }
};

export { hazeSlasherDeityConfig, hazeSlasherSkill };
