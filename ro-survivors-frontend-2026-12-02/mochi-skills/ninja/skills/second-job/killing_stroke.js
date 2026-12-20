import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";

const buffId = "ninjaBloodAegis";
const states = new WeakMap();

function grantFinalStrikeBloodAegis(game, hpSpent) {
  const config = CHUNIN_TALENT_BALANCE.finalStrike;
  if (!Number.isFinite(hpSpent) || hpSpent <= 0) return;
  const existing = states.get(game);
  const current = existing && existing.expiresAt > game.time &&
    game.buffs.get(buffId) === existing.buff ? existing.left : 0;
  const capacity = Math.max(current, hpSpent * config.bloodAegisAbsorption);
  if (capacity <= 0) return;
  game.addBuff(buffId, capacity, config.bloodAegisDuration, "final_strike");
  const buff = game.buffs.get(buffId);
  if (buff) buff.value = capacity;
  states.set(game, {
    left: capacity,
    expiresAt: game.time + config.bloodAegisDuration,
    buff
  });
}

export function installFinalStrikeBloodAegis(hooks) {
  hooks.hurt.push((game, damage, source) => {
    const state = states.get(game);
    if (!state || damage <= 0 || !source?.def ||
        state.expiresAt <= game.time ||
        game.buffs.get(buffId) !== state.buff || state.left <= 0) return damage;
    const absorbed = Math.min(damage, state.left);
    state.left -= absorbed;
    state.buff.value = state.left;
    return damage - absorbed;
  });
  hooks.tick.push(game => {
    const state = states.get(game);
    if (state && (state.expiresAt <= game.time || game.buffs.get(buffId) !== state.buff)) {
      states.delete(game);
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
      fx: (_game, x, y) => engine.sprite("str_setsudan", x, y, 0.8, 0)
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
      let success = false;
      try {
        const flash = ext.ninja_chunin_flash_strike_final > 0;
        if (!flash) {
          success = nativeRelease.call(this, game, ...args);
        } else {
          const destination = flashDestination(game, target, engine.unitsPerMeter);
          if (!destination) return false;
          [game.player.x, game.player.y] = destination;
          game.movePath = [];
          game.walk.updateFlow?.(destination[0], destination[1]);
          success = nativeRelease.call(this, game, { kind: "enemy", e: target, all: [target], only: true });
          if (success) {
            const mod = this.mod(game);
            const radius = (CHUNIN_TALENT_BALANCE.finalStrike.flashRadiusMeters +
              Math.max(0, ext.ninja_chunin_flash_strike_radius ?? 0)) *
              engine.unitsPerMeter * game.stats.areaMult * (1 + mod.area);
            const damage = this.cfg.dmg(this.level) * (1 + mod.dmg);
            const hit = { ...mod.hit };
            delete hit.afterHit;
            for (const enemy of game.enemiesInRadius(destination[0], destination[1], radius)) {
              if (enemy === target || enemy.dead || enemy.removed || enemy.hp <= 0 ||
                  enemy.hiddenUntil > game.time) continue;
              game.damageEnemy(enemy, damage, {
                ...hit,
                src: id,
                part: "Flash Strike",
                power: this.power(game),
                fromX: destination[0],
                fromY: destination[1],
                mochiFlatDamage: flatDamage,
                mochiFlatTarget: enemy
              });
            }
          }
        }
        if (success && game.runItems.deityLevel(id) > 0) {
          grantFinalStrikeBloodAegis(game, spent);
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
    return weapon;
  }
};
