import { autoGuardConfig as config } from "../config.js";
import {
  alive, crusaderState, deityRank, enemiesInCone, exactHit, talent, unit, withDynamicCards
} from "../mechanics.js";
import { showAutoGuardBlock, showAutoGuardCast, showReflectImpact, showReflectWave } from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const AUTO_GUARD_ID = "auto_guard";
const buff = "crusaderAutoGuard";
const graceBuff = "crusaderDivineGrace";
const reflect = game => !!game?.stats?.ext?.crusaderReflectShield;
const light = game => !!game?.stats?.ext?.crusaderShieldOfLight;
const vit = game => Math.max(0, game.stats.vit ?? 0);
const guardSkill = game => game.weapons?.find(w => w.id === AUTO_GUARD_ID);
const effect = (skill, key, base) => skill?.effects?.some(e => e.key === key) ? skill.eff(key) : base;

export const autoGuardActive = game => Boolean(game.loadout?.shield) && game.buffValue(buff) > 0;
export const divineGraceActive = game => autoGuardActive(game) && game.buffValue(graceBuff) > 0;

// Grace is temporary. Only permanent bonuses remove capped cards from the pool.
function blockRate(game, skill, grace) {
  const base = effect(skill, "block", game.buffValue?.(buff) || config.blockChance);
  return Math.min(config.blockCap, base + talent(game, "crusaderGuardChance")
    + (grace ? config.graceBlockBonus : 0));
}

function lightReduction(game, skill, grace) {
  const bonus = talent(game, "crusaderLightGuard");
  if (!light(game)) return bonus;
  const base = effect(skill, "reduction", config.lightReduction);
  return Math.min(config.lightReductionCap,
    (base + bonus + vit(game) * config.lightReductionPerVit) * (grace ? config.graceMultiplier : 1));
}

// The engine queries reduction BEFORE hurt hooks. Compare at this one lookup;
// do not overwrite Endure's buff, duration, charges or Bastion.
const reductionHooks = new WeakMap();
function installLightReduction(game) {
  if (reductionHooks.get(game) === game.buffValue) return;
  const previous = game.buffValue;
  function guardedValue(key, ...args) {
    const original = previous.call(this, key, ...args);
    if (key !== "reduction" || !autoGuardActive(this)) return original;
    return Math.max(original ?? 0, lightReduction(this, guardSkill(this), this.buffValue(graceBuff) > 0));
  }
  game.buffValue = guardedValue;
  reductionHooks.set(game, guardedValue);
}

function isPhysicalHit(game, hit) {
  if (!hit) return false;
  if (hit.physical || hit.src === game.basicAttack) return true;
  const tags = game.skillDef?.(hit.src)?.tags;
  return !!(tags?.includes("physical") || tags?.includes("melee"));
}

export function registerAutoGuard(native) {
  class AutoGuard extends withDynamicCards(native.BuffSkill) {
    aspects() {
      return this.formTalent("crusaderReflectShield")
        ? ["cd", "duration", "dmg", "reach"] : ["cd", "duration"];
    }
    // Damage here is ATK-based. Keep native card scaling without adding ranged power.
    power() { return 1; }
    areaIsReach() { return true; }
    // The built-in percent formatter rounds values above 10% to integers.
    // Keep half points and fractional healing visible, including paired cards.
    cardText(part, first) {
      if (part?.aspect !== "effect") return part;
      const row = this.effects.find(e => e.key === part.effect);
      if (!row) return part;
      const added = first?.effect === row.key ? first.amount : 0;
      const value = this.effAt(row, this.effCount(row.key) + added + part.amount);
      return { ...part, text: row.label + " " + Math.round(value * 100000) / 1000 + "%" };
    }
    localUpgrade(card) {
      const result = super.localUpgrade(card);
      return result.parts ? { ...result, parts: result.parts.map((p, i) =>
        this.cardText(p, i === 1 ? result.parts[0] : undefined)) } : this.cardText(result);
    }
    rollPart(rarity, first, multi, pierce, noDamage, banned, game) {
      const ref = game ?? this.mochiGame;
      if (ref) this.mochiGame = ref;
      // Native relics can roll the same effect twice. Stop at the first capped part.
      if (first?.aspect === "effect") {
        const row = this.effects.find(e => e.key === first.effect);
        if (row?.max != null && this.eff(row.key) + row.step * first.amount >= row.max - 1e-9) {
          banned = new Set(banned);
          banned.add("effect:" + row.key);
        }
      }
      return this.cardText(super.rollPart(rarity, first, multi, pierce, noDamage, banned, ref), first);
    }
  }
  defineCrusaderSkill(native, {
    id: AUTO_GUARD_ID, icon: "cr_autoguard", type: "buff",
    tags: ["buff", "physical", "shield"], cooldown: config.cooldown,
    deity: [native.deityHaste(0.12), native.deityDuration(0.25, 0.25),
      deityText(native, AUTO_GUARD_ID, () => ({
        d: config.graceDuration, c: percent(config.graceBlockBonus), m: config.graceMultiplier
      }))],
    describe: () => message(native, "skill.auto_guard", {
      d: config.duration, c: percent(config.blockChance), r: percent(config.blockReduction),
      cap: percent(config.blockCap)
    }),
    create: id => new AutoGuard(id, native.constant(config.cooldown), (game, _level, skill) => {
      if (game.mochiVisualOnly || !game.loadout?.shield) return false;
      skill.mochiGame = game;
      const duration = config.duration * skill.dur(game);
      const chance = effect(skill, "block", config.blockChance);
      if (light(game) || talent(game, "crusaderLightGuard")) installLightReduction(game);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      game.addBuff(buff, chance, duration, skill.id);
      const state = crusaderState(game).autoGuard;
      state.active = true;
      state.lightStacks = 0;
      if (deityRank(game, AUTO_GUARD_ID) > 0) {
        game.addBuff(graceBuff, config.graceBlockBonus, config.graceDuration * skill.dur(game), skill.id);
      }
      showAutoGuardCast(game);
      return true;
    })
  });
  native.skills[AUTO_GUARD_ID].needsShield = true;
  // defineCrusaderSkill resets CT[id], so register after defining the skill.
  const card = (key, base, step, max, when) => ({
    key, get label() { return message(native, "card.guard_" + key); },
    base, step, fmt: "pct", max, when
  });
  const endure = native.skillUpgrades.endure?.find(e => e.key === "reduction");
  native.skillUpgrades[AUTO_GUARD_ID] = [
    card("block", config.blockChance, config.blockStep, config.blockCap,
      g => blockRate(g, guardSkill(g), false) < config.blockCap - 1e-9),
    card("reduction", config.lightReduction, endure?.step ?? config.lightReductionStep, config.lightReductionCap,
      g => light(g) && lightReduction(g, guardSkill(g), false) < config.lightReductionCap - 1e-9),
    card("heal", config.lightHealRatio, config.lightHealStep, undefined, light)
  ];
}

function counter(game, attacker, skill, grace) {
  if (!alive(attacker) || attacker.trap || attacker === game.player) return;
  const basic = game.weapons?.find(w => w.id === game.basicAttack && w.has?.("melee"));
  if (!basic || basic.shoots?.(game)) return;
  const { x, y, facingX, facingY } = game.player;
  const dx = attacker.x - x, dy = attacker.y - y;
  const mod = skill?.mod?.(game) ?? skill?.up ?? {};
  const radius = basic.reach(game) * (1 + (mod.reach ?? 0));
  if (!(radius > 0 && Math.hypot(dx, dy) <= radius)) return;
  const ratio = config.reflectRatio + vit(game) * config.reflectPerVit + talent(game, "crusaderReflectPower");
  const amount = Math.round(game.stats.atk * ratio * (1 + (mod.dmg ?? 0)) * (grace ? config.graceMultiplier : 1));
  if (!(amount > 0)) return;
  let targets = [attacker];
  if (grace) {
    const direction = unit(dx, dy, facingX, facingY);
    const halfAngle = config.reflectConeHalfAngle;
    showReflectWave(game, { x, y, direction, radius, halfAngle });
    // Strict center test: the general cone helper normally allows an extra 22 px.
    targets = enemiesInCone(game, x, y, direction, radius, halfAngle, false);
    if (!targets.includes(attacker)) targets.push(attacker);
  }
  for (const enemy of new Set(targets)) {
    if (!alive(enemy) || Math.hypot(enemy.x - x, enemy.y - y) > radius) continue;
    showReflectImpact(game, enemy, grace);
    game.damageEnemy(enemy, amount, exactHit(AUTO_GUARD_ID, grace ? "Reflect Wave" : "Reflect Shield", x, y,
      { physical: true }));
  }
}

export function autoGuardHurt(game, damage, attacker) {
  if (damage <= 0 || !autoGuardActive(game)) return damage;
  const skill = guardSkill(game);
  const hadGrace = divineGraceActive(game);
  if (Math.random() >= blockRate(game, skill, hadGrace)) return damage;
  if (deityRank(game, AUTO_GUARD_ID) > 0) {
    game.addBuff(graceBuff, config.graceBlockBonus, config.graceDuration, AUTO_GUARD_ID);
  }
  const grace = divineGraceActive(game);
  const state = crusaderState(game).autoGuard;
  if (reflect(game)) counter(game, attacker, skill, grace);
  if (light(game)) {
    const rate = (effect(skill, "heal", config.lightHealRatio) + talent(game, "crusaderLightHeal")
      + vit(game) * config.lightHealPerVit) * (grace ? config.graceMultiplier : 1);
    const heal = Math.round(game.stats.maxHp * rate);
    if (heal > 0) {
      if (game.healPlayer) game.healPlayer(heal);
      else game.hp = Math.min(game.stats.maxHp, game.hp + heal);
    }
    if (grace) state.lightStacks = Math.min(config.lightMaxStacks, (hadGrace ? state.lightStacks : 0) + 1);
  }
  showAutoGuardBlock(game, attacker, grace, grace ? state.lightStacks : 0);
  return Math.max(1, Math.round(damage * (1 - config.blockReduction)));
}

export function autoGuardDamageMult(game, _enemy, hit) {
  const state = crusaderState(game).autoGuard;
  if (!divineGraceActive(game)) {
    state.lightStacks = 0;
    return 1;
  }
  if (!light(game) || !isPhysicalHit(game, hit)) return 1;
  return 1 + (state.lightStacks ?? 0) * config.lightPhysBonusPerStack;
}
