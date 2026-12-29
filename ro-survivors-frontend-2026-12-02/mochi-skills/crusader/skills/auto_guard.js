import { autoGuardConfig as config } from "../config.js";
import {
  alive,
  crusaderState,
  deityRank,
  enemiesInCone,
  exactHit,
  facing,
  talent,
  unit
} from "../mechanics.js";
import { showAutoGuardBlock, showAutoGuardCast, showShieldCharge } from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const AUTO_GUARD_ID = "auto_guard";
const buff = "crusaderAutoGuard";
const graceBuff = "crusaderDivineGrace";

export const autoGuardActive = game => Boolean(game.loadout?.shield) && game.buffValue(buff) > 0;
export const divineGraceActive = game => autoGuardActive(game) && game.buffValue(graceBuff) > 0;

function isPhysicalHit(game, hit) {
  if (!hit) return false;
  if (hit.physical || hit.src === game.basicAttack) return true;
  const def = game.skillDef?.(hit.src);
  return Boolean(def?.tags?.includes("physical") || def?.tags?.includes("melee"));
}

export function registerAutoGuard(native) {
  defineCrusaderSkill(native, {
    id: AUTO_GUARD_ID, icon: "cr_autoguard", type: "buff",
    tags: ["buff", "physical", "shield"], cooldown: config.cooldown,
    deity: [native.deityHaste(0.12), native.deityDuration(0.25, 0.25),
      deityText(native, AUTO_GUARD_ID, () => ({}))],
    describe: rank => rank === 1
      ? message(native, "skill.auto_guard", {
        d: config.duration, c: percent(config.blockChance), r: percent(config.blockReduction)
      })
      : message(native, "level.auto_guard", { n: percent(config.blockChancePerLevel) }),
    create: skillId => new native.BuffSkill(skillId, native.constant(config.cooldown), (game, level, skill) => {
      if (game.mochiVisualOnly || !game.loadout?.shield) return false;
      const duration = config.duration * skill.dur(game);
      const chance = config.blockChance + config.blockChancePerLevel * (level - 1);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      game.addBuff(buff, chance, duration, skill.id);

      const state = crusaderState(game).autoGuard;
      state.active = true;
      state.lightStacks = 0;

      // 神祇：神祐之光（啟動自動防禦時獲得神祐之光，提升格擋率並強化反射盾／光之盾）
      if (deityRank(game, AUTO_GUARD_ID) > 0) {
        const graceDur = config.graceDuration * skill.dur(game);
        game.addBuff(graceBuff, config.graceBlockBonus, graceDur, skill.id);
      }

      showAutoGuardCast(game, { x: game.player.x, y: game.player.y, duration });
      return true;
    })
  });
  native.skills[AUTO_GUARD_ID].needsShield = true;
}

// 掛載於 hooks.hurt：
// - 自動防禦期間常駐額外減傷（光輝護壁 crusaderLightGuard）
// - 格擋判定（含敏銳格擋 crusaderGuardChance ＋ 神祐之光額外格擋率）
// - A 路線：反射盾（單體反傷；神祐之光期間升級為前方扇形震波）
// - B 路線：光之盾（格擋回復最大 HP；神祐之光期間疊加物理傷害，最高 5 層）
export function autoGuardHurt(game, damage, attacker) {
  if (damage <= 0 || !autoGuardActive(game)) return damage;

  const state = crusaderState(game).autoGuard;
  const lightGuardDr = talent(game, "crusaderLightGuard");
  let reduced = lightGuardDr > 0
    ? Math.max(1, Math.round(damage * Math.max(0.1, 1 - lightGuardDr)))
    : damage;

  const hasGrace = divineGraceActive(game);
  const blockChance = Math.min(
    0.95,
    game.buffValue(buff) + talent(game, "crusaderGuardChance") + (hasGrace ? config.graceBlockBonus : 0)
  );

  if (Math.random() >= blockChance) return reduced;

  const player = game.player;
  showAutoGuardBlock(game, { x: player.x, y: player.y });

  // 神祇：格擋時若已持有神祇，刷新神祐之光持續時間
  if (deityRank(game, AUTO_GUARD_ID) > 0) {
    game.addBuff(graceBuff, config.graceBlockBonus, config.graceDuration, AUTO_GUARD_ID);
  }
  const graceNow = divineGraceActive(game);

  // A 路線：反射盾
  if (talent(game, "crusaderReflectShield")) {
    const reflectMult = config.reflectRatio + talent(game, "crusaderReflectPower");
    const reflectDmg = Math.max(1, Math.round(damage * reflectMult));
    if (graceNow) {
      // 神祐之光期間升級為前方扇形震波
      const areaMult = game.stats?.areaMult ?? 1;
      const range = config.reflectConeRange * areaMult;
      const dir = alive(attacker)
        ? unit(attacker.x - player.x, attacker.y - player.y, player.facingX, player.facingY)
        : facing(player);
      showShieldCharge(game, {
        x: player.x,
        y: player.y,
        direction: dir,
        radius: range,
        halfAngle: config.reflectConeHalfAngle
      });
      for (const enemy of enemiesInCone(game, player.x, player.y, dir, range, config.reflectConeHalfAngle)) {
        if (!alive(enemy)) continue;
        game.damageEnemy(
          enemy,
          reflectDmg,
          exactHit(AUTO_GUARD_ID, "Reflect Wave", player.x, player.y, { physical: true })
        );
      }
    } else if (alive(attacker)) {
      game.damageEnemy(
        attacker,
        reflectDmg,
        exactHit(AUTO_GUARD_ID, "Reflect Shield", player.x, player.y, { physical: true })
      );
    }
  }

  // B 路線：光之盾（格擋回復實血；神祐之光期間疊加物理傷害）
  if (talent(game, "crusaderShieldOfLight")) {
    const healRatio = config.lightHealRatio + talent(game, "crusaderLightHeal");
    const healAmount = Math.max(1, Math.round((game.stats?.maxHp ?? 0) * healRatio));
    if (typeof game.healPlayer === "function") {
      game.healPlayer(healAmount);
    } else {
      game.hp = Math.min(game.stats?.maxHp ?? game.hp, game.hp + healAmount);
    }
    if (graceNow) {
      state.lightStacks = Math.min(config.lightMaxStacks, (state.lightStacks ?? 0) + 1);
    }
  }

  return Math.max(1, Math.round(reduced * (1 - config.blockReduction)));
}

// 掛載於 hooks.damageMult：光之盾在神祐之光期間提供疊層物理傷害加成
export function autoGuardDamageMult(game, _enemy, hit) {
  const state = crusaderState(game).autoGuard;
  if (!divineGraceActive(game)) {
    if (state.lightStacks) state.lightStacks = 0;
    return 1;
  }
  if (!talent(game, "crusaderShieldOfLight") || !isPhysicalHit(game, hit)) return 1;
  const stacks = state.lightStacks ?? 0;
  return stacks > 0 ? 1 + stacks * config.lightPhysBonusPerStack : 1;
}
