import { trustConfig as config } from "../config.js";
import { alive, crusaderState, exactHit, talent } from "../mechanics.js";
import { showAutoGuardBlock, showTrustCast } from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const TRUST_ID = "trust";
const buff = "crusaderTrust";
const SMITE_PART = "Demon Bane Smite";

export const trustActive = game => game.buffValue(buff) > 0;
export const trustHolyBonus = game => (trustActive(game) ? game.buffValue(buff) : 0);

const patchedProtos = new WeakSet();

function isPhysicalSkill(game, src) {
  if (!src) return false;
  if (src === game.basicAttack) return true;
  const def = game.skillDef?.(src);
  return Boolean(def?.tags?.includes("physical") || def?.tags?.includes("melee"));
}

function isHolyHit(game, hit) {
  if (!hit) return false;
  return (
    hit.elementOverride === "holy" ||
    hit.element === "holy" ||
    game.hitElem?.get?.(hit.src) === "holy" ||
    Boolean(game.skillDef?.(hit.src)?.tags?.includes("holy"))
  );
}

// 必須在 damageEnemy 計算屬性倍率與傷害數字顏色「之前」寫入 elementOverride = "holy"
export function installTrustElementHook(game) {
  const proto = Object.getPrototypeOf(game);
  if (!proto || typeof proto.damageEnemy !== "function" || patchedProtos.has(proto)) return;
  patchedProtos.add(proto);
  const originalDamageEnemy = proto.damageEnemy;
  proto.damageEnemy = function (enemy, amount, hit) {
    if (hit && trustActive(this) && hit.elementOverride === undefined) {
      if (hit.physical || isPhysicalSkill(this, hit.src)) {
        hit.elementOverride = "holy";
      }
    }
    return originalDamageEnemy.call(this, enemy, amount, hit);
  };
}

// 掛載於 hooks.damageMult：
// 1) 信任期間聖屬性傷害加成（+10% 起，隨等級提升）
// 2) 天使之擊（破邪印記）每層增傷（對 Boss／菁英有額外倍率）
export function trustDamageMult(game, enemy, hit) {
  if (!hit) return 1;
  let mult = 1;

  const bonus = trustHolyBonus(game);
  if (bonus > 0 && isHolyHit(game, hit)) {
    mult *= 1 + bonus;
  }

  if (enemy && talent(game, "crusaderDemonBane") && hit.part !== SMITE_PART) {
    const stacks = crusaderState(game).trust.baneMarks.get(enemy) ?? 0;
    if (stacks > 0) {
      const isBossOrElite = Boolean(enemy.elite || enemy.def?.boss);
      const bossMult = isBossOrElite
        ? (config.baneBossMult + talent(game, "crusaderBaneBoss"))
        : 1;
      mult *= 1 + stacks * config.baneBonusPerStack * bossMult;
    }
  }

  return mult;
}

// 掛載於 hooks.hit：
// 1) 天使之擊（破邪印記疊層 -> 疊滿觸發天罰閃擊）
// 2) 天使之護（聖屬性傷害累積再生型聖光護盾，最高 25% 最大 HP）
export function trustOnHit(game, enemy, dmg, hit) {
  if (!enemy || !hit || dmg <= 0) return;
  if (!isHolyHit(game, hit)) return;

  // B 路線：天使之護（累積再生型聖光護盾）
  if (talent(game, "crusaderDivineProtection")) {
    const maxHp = game.stats?.maxHp ?? 0;
    const cap = Math.round(maxHp * config.shieldCapRatio);
    if (cap > 0) {
      const state = crusaderState(game).trust;
      const gain = Math.max(1, Math.min(Math.round(maxHp * 0.025), Math.round(dmg * 0.08 + maxHp * 0.01)));
      state.holyShield = Math.min(cap, (state.holyShield ?? 0) + gain);
    }
  }

  // A 路線：天使之擊（破邪印記 -> 天罰閃擊）
  if (talent(game, "crusaderDemonBane") && hit.part !== SMITE_PART) {
    const marks = crusaderState(game).trust.baneMarks;
    if (!alive(enemy)) {
      marks.delete(enemy);
      return;
    }

    const maxStacks = Math.max(1, config.baneMaxStacks + talent(game, "crusaderBaneStacks"));
    const nextStacks = (marks.get(enemy) ?? 0) + 1;

    if (nextStacks >= maxStacks) {
      marks.delete(enemy);
      const smiteDmg = Math.max(1, Math.round(dmg * config.smiteDamage));
      showTrustCast(game, { x: enemy.x, y: enemy.y });
      game.damageEnemy(
        enemy,
        smiteDmg,
        exactHit(TRUST_ID, SMITE_PART, enemy.x, enemy.y, {
          elementOverride: "holy"
        })
      );
    } else {
      marks.set(enemy, nextStacks);
    }
  }
}

// 掛載於 hooks.hurt：天使之護（常駐減傷 + 信任期間額外減傷 + 聖光護盾優先吸收傷害）
export function trustHurt(game, damage) {
  if (damage <= 0) return damage;
  const hasDivineProtection = Boolean(talent(game, "crusaderDivineProtection"));
  const protectGuard = trustActive(game) ? talent(game, "crusaderProtectGuard") : 0;

  let reduction = protectGuard;
  if (hasDivineProtection) reduction += config.guardReduction;

  let remaining = reduction > 0
    ? Math.max(1, Math.round(damage * Math.max(0.1, 1 - reduction)))
    : damage;

  if (hasDivineProtection) {
    const state = crusaderState(game).trust;
    const shield = state.holyShield ?? 0;
    if (shield > 0) {
      const absorbed = Math.min(shield, remaining);
      state.holyShield = shield - absorbed;
      remaining -= absorbed;
      showAutoGuardBlock(game, { x: game.player.x, y: game.player.y });
    }
  }

  return remaining;
}

export function registerTrust(native) {
  defineCrusaderSkill(native, {
    id: TRUST_ID, icon: "cr_trust", type: "buff",
    tags: ["buff", "holy"], cooldown: config.cooldown,
    deity: [native.deityHaste(0.12), native.deityDuration(0.25, 0.25),
      deityText(native, TRUST_ID, () => ({}))],
    describe: rank => rank === 1
      ? message(native, "skill.trust", { d: config.duration, n: percent(config.holyDamageBonus) })
      : message(native, "level.trust", { n: percent(config.holyDamagePerLevel) }),
    create: skillId => new native.BuffSkill(skillId, native.constant(config.cooldown), (game, level, skill) => {
      if (game.mochiVisualOnly) return false;
      const duration = config.duration * skill.dur(game);
      const bonus = config.holyDamageBonus + config.holyDamagePerLevel * (level - 1);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      game.addBuff(buff, bonus, duration, skill.id);
      crusaderState(game).trust.active = true;
      showTrustCast(game, { x: game.player.x, y: game.player.y, duration });
      return true;
    })
  });
}

// 保留舊匯出名稱相容性
export const trustDemonBaneHit = trustOnHit;
export function trustHitElement(game, hit) {
  if (!trustActive(game)) return;
  if (hit && hit.elementOverride === undefined && (hit.physical || isPhysicalSkill(game, hit.src))) {
    hit.elementOverride = "holy";
  }
}
