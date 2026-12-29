import {
  spearBasicLineConfig as lineConfig,
  spearQuickenConfig as config,
  SPEAR_WEAPONS
} from "../config.js";
import {
  alive,
  crusaderState,
  deityRank,
  derivedHit,
  enemiesInCircle,
  enemiesInCone,
  enemiesInLine,
  meleeBasic,
  stillFighting,
  talent,
  unit
} from "../mechanics.js";
import {
  showCyclone,
  showFlurrySpin,
  showFlurrySweep,
  showPecoWing,
  showSpearLineThrust,
  showSpearQuickenCast
} from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";

export const SPEAR_QUICKEN_ID = "spear_quicken";
const buff = "crusaderSpearQuicken";

const DEFAULTS = {
  // 敏槍最上層共用天賦：普攻變為直線長方形貫穿刺擊
  lineLengthMult: lineConfig?.lengthMult ?? 1.55,
  lineHalfWidth: lineConfig?.halfWidth ?? 42,
  lineDamageMult: lineConfig?.damageMult ?? 1.0,

  // 無雙亂舞（A 路線）
  flurrySweepRatio: config.flurrySweepRatio ?? 0.6,
  flurrySweepDmgBonus: config.flurrySweepDmgBonus ?? 0.25,
  flurryThrustCritBonus: config.flurryThrustCritBonus ?? 0.20,
  flurryThrustLengthMult: config.flurryThrustLengthMult ?? 1.45,
  flurryThrustHalfWidth: config.flurryThrustHalfWidth ?? 40,
  flurrySweepHalfAngle: config.flurrySweepHalfAngle ?? 0.95,
  flurryFinisherTargets: config.flurryFinisherTargets ?? 4,
  flurryFinisherDmgMult: config.flurryFinisherDmgMult ?? 1.4,
  flurryFinisherKnock: config.flurryFinisherKnock ?? 180,
  flurryHitGap: config.flurryHitGap ?? 0.16,

  // 大嘴鳥守護（B 路線）
  pecoDamageReduction: config.pecoDamageReduction ?? 0.2,
  pecoWingRadius: config.pecoWingRadius ?? 135,
  pecoWingCooldown: config.pecoWingCooldown ?? 1.5,
  pecoWingInterval: config.pecoWingInterval ?? 3.5,
  pecoWingDamageMult: config.pecoWingDamageMult ?? 1.1,
  pecoWingKnock: config.pecoWingKnock ?? 160,

  // 神祇：旋風槍
  cycloneEveryHits: config.cycloneEveryHits ?? 4,
  cycloneRadius: config.cycloneRadius ?? 95,
  cycloneDamageMult: config.cycloneDamageMult ?? 0.65,
  cycloneStormRadius: config.cycloneStormRadius ?? 175,
  cycloneStormDuration: config.cycloneStormDuration ?? 2.0,
  cycloneStormTick: config.cycloneStormTick ?? 0.4,
  cycloneStormDmgMult: config.cycloneStormDmgMult ?? 0.55
};

export const wieldsSpear = game => SPEAR_WEAPONS.includes(game.loadout?.weapon?.wtype);
export const spearQuickenActive = game => wieldsSpear(game) && game.buffValue(buff) > 0;
export const spearQuickenAttackSpeed = game => spearQuickenActive(game) ? game.buffValue(buff) : 0;

export function registerSpearQuicken(native) {
  defineCrusaderSkill(native, {
    id: SPEAR_QUICKEN_ID, icon: "cr_spearquicken", type: "buff",
    tags: ["buff", "melee", "physical"], cooldown: config.cooldown,
    deity: [
      native.deityHaste(0.12),
      native.deityDuration(0.25, 0.25),
      deityText(native, SPEAR_QUICKEN_ID, () => ({}))
    ],
    describe: rank => rank === 1
      ? message(native, "skill.spear_quicken", { d: config.duration, n: percent(config.attackSpeed) })
      : message(native, "level.spear_quicken", { n: percent(config.attackSpeedPerLevel) }),
    create: skillId => new native.BuffSkill(skillId, native.constant(config.cooldown), (game, level, skill) => {
      if (game.mochiVisualOnly || !wieldsSpear(game)) return false;
      const duration = config.duration * skill.dur(game);
      const bonus = config.attackSpeed + config.attackSpeedPerLevel * (level - 1);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      game.addBuff(buff, bonus, duration, skill.id);
      const state = crusaderState(game).spearQuicken;
      state.active = true;
      state.pecoNextWing = game.time + DEFAULTS.pecoWingInterval;
      showSpearQuickenCast(game, { x: game.player.x, y: game.player.y, duration });
      return true;
    })
  });
  native.skills[SPEAR_QUICKEN_ID].weapons = [...SPEAR_WEAPONS];
}

// 掛載於 hooks.cast：敏槍最上層共用天賦（普攻變為直線長方形貫穿刺擊）
export function spearBasicLineCast(game, skill) {
  if (game.mochiVisualOnly || !wieldsSpear(game)) return;
  if (skill.id !== game.basicAttack || !skill.has("melee")) return;
  if (!talent(game, "crusaderSpearLineBasic")) return;
  if (spearQuickenActive(game) && talent(game, "crusaderPeerlessFlurry")) return;

  const shot = skill.shot;
  const targets = shot?.kind === "enemy" ? (shot.all ?? [shot.e]).filter(alive) : [];
  if (!targets.length) return;

  const player = game.player;
  const reach = skill.reach(game) * DEFAULTS.lineLengthMult;
  const halfWidth = DEFAULTS.lineHalfWidth * (game.stats.areaMult ?? 1);
  const damage = skill.hitDamage(game) * DEFAULTS.lineDamageMult;
  const hitOpts = skill.hitOpts(game);

  const alreadyHit = new Set(targets);
  for (const target of targets) {
    const dir = unit(target.x - player.x, target.y - player.y, player.facingX, player.facingY);
    showSpearLineThrust(game, { x: player.x, y: player.y, direction: dir, length: reach, halfWidth });
    for (const enemy of enemiesInLine(game, player.x, player.y, dir, reach, halfWidth)) {
      if (!alive(enemy) || alreadyHit.has(enemy)) continue;
      alreadyHit.add(enemy);
      game.damageEnemy(enemy, damage, derivedHit(hitOpts, "Linear Thrust", player.x, player.y, {
        src: skill.id
      }));
    }
  }
}

// --- 旋風槍（神祇）共用效果 ---
function triggerCyclone(game, x, y, damage, radius, hitOpts, part = "Cyclone Spear") {
  showCyclone(game, { x, y, radius });
  const victims = enemiesInCircle(game, x, y, radius);
  for (const enemy of victims) {
    if (!alive(enemy)) continue;
    game.damageEnemy(enemy, damage, derivedHit(hitOpts, part, x, y, {
      src: SPEAR_QUICKEN_ID,
      elementOverride: "holy",
      knock: 90
    }));
  }
}

// --- B 路線：大嘴鳥守護（振翅推開＋神祇巨型羽翼風暴） ---
function triggerPecoWing(game, rank) {
  const player = game.player;
  const basic = meleeBasic(game);
  if (!basic) return;
  const baseDamage = basic.hitDamage(game);
  const hitOpts = basic.hitOpts(game);
  const areaMult = game.stats.areaMult ?? 1;

  const radius = DEFAULTS.pecoWingRadius * areaMult;
  showPecoWing(game, { x: player.x, y: player.y, radius });
  for (const enemy of enemiesInCircle(game, player.x, player.y, radius)) {
    if (!alive(enemy)) continue;
    game.damageEnemy(enemy, baseDamage * DEFAULTS.pecoWingDamageMult, derivedHit(hitOpts, "Peco Wing", player.x, player.y, {
      src: SPEAR_QUICKEN_ID,
      knock: DEFAULTS.pecoWingKnock
    }));
  }

  if (rank > 0) {
    const stage = game.stageId;
    const stormRadius = DEFAULTS.cycloneStormRadius * areaMult;
    const stormDmg = baseDamage * DEFAULTS.cycloneStormDmgMult * (1 + (rank - 1) * 0.15);
    const ticks = Math.max(1, Math.floor(DEFAULTS.cycloneStormDuration / DEFAULTS.cycloneStormTick));
    for (let i = 0; i < ticks; i++) {
      game.schedule(i * DEFAULTS.cycloneStormTick, () => {
        if (!stillFighting(game, stage) || !spearQuickenActive(game)) return;
        triggerCyclone(game, game.player.x, game.player.y, stormDmg, stormRadius, hitOpts, "Peco Storm");
      });
    }
  }
}

// 掛載於 hooks.hurt：
// - 坐騎韌性（crusaderPecoDr）：長矛加速術期間每級額外減傷 2%
// - 大嘴鳥守護（crusaderPecoGuard）：額外 20% 減傷＋受擊振翅推開
export function spearQuickenHurt(game, damage) {
  if (damage <= 0 || !spearQuickenActive(game)) return damage;
  const hasPecoGuard = Boolean(talent(game, "crusaderPecoGuard"));
  const totalDr = (hasPecoGuard ? DEFAULTS.pecoDamageReduction : 0) + talent(game, "crusaderPecoDr");

  if (hasPecoGuard) {
    const state = crusaderState(game).spearQuicken;
    if (game.time >= (state.pecoWingReadyAt ?? 0)) {
      state.pecoWingReadyAt = game.time + DEFAULTS.pecoWingCooldown;
      state.pecoNextWing = game.time + DEFAULTS.pecoWingInterval;
      const rank = deityRank(game, SPEAR_QUICKEN_ID);
      const stage = game.stageId;
      game.schedule(0, () => {
        if (stillFighting(game, stage)) triggerPecoWing(game, rank);
      });
    }
  }

  return totalDr > 0
    ? Math.max(1, Math.round(damage * Math.max(0.1, 1 - totalDr)))
    : damage;
}

export function spearQuickenTick(game) {
  if (!spearQuickenActive(game) || !talent(game, "crusaderPecoGuard")) return;
  const state = crusaderState(game).spearQuicken;
  if (game.time >= (state.pecoNextWing ?? Infinity)) {
    state.pecoNextWing = game.time + DEFAULTS.pecoWingInterval;
    triggerPecoWing(game, deityRank(game, SPEAR_QUICKEN_ID));
  }
}

export function spearQuickenCast(game, skill) {
  if (!spearQuickenActive(game) || skill.id !== game.basicAttack || !skill.has("melee")) return;
  const player = game.player;
  const rank = deityRank(game, SPEAR_QUICKEN_ID);
  const hasFlurry = Boolean(talent(game, "crusaderPeerlessFlurry"));
  const state = crusaderState(game).spearQuicken;
  const stage = game.stageId;

  const shot = skill.shot;
  const targets = shot?.kind === "enemy" ? (shot.all ?? [shot.e]).filter(alive) : [];
  if (!targets.length) return;

  const reach = skill.reach(game);
  const areaMult = game.stats.areaMult ?? 1;
  const baseDamage = skill.hitDamage(game);
  const hitOpts = skill.hitOpts(game);

  if (!hasFlurry) {
    if (rank > 0) {
      state.hitCount = (state.hitCount ?? 0) + 1;
      if (state.hitCount >= DEFAULTS.cycloneEveryHits) {
        state.hitCount = 0;
        const t = targets[0];
        const cycDmg = baseDamage * DEFAULTS.cycloneDamageMult * (1 + (rank - 1) * 0.15);
        triggerCyclone(game, t.x, t.y, cycDmg, DEFAULTS.cycloneRadius * areaMult, hitOpts);
      }
    }
    return;
  }

  // A 路線：無雙亂舞（間距上限為 普攻間隔 / 次數，確保在下次普攻前完整打完不重疊）
  const maxCapacity = Math.max(targets.length, Math.round(skill.targets?.(game) ?? targets.length));
  const totalStrikes = Math.max(1, maxCapacity);
  const isMaxTargets = totalStrikes >= DEFAULTS.flurryFinisherTargets;

  const basicInterval = typeof skill.finalCooldown === "function"
    ? skill.finalCooldown(game)
    : (skill.timer > 0 ? skill.timer : (skill.cooldown?.() ?? 0.6));
  const hitGap = Math.min(DEFAULTS.flurryHitGap, Math.max(0.015, basicInterval / totalStrikes));

  for (let idx = 0; idx < totalStrikes; idx++) {
    const isFinisher = isMaxTargets && idx === totalStrikes - 1;
    const assigned = targets[idx % targets.length];
    game.schedule(idx * hitGap, () => {
      if (!stillFighting(game, stage) || !spearQuickenActive(game)) return;
      const px = game.player.x;
      const py = game.player.y;

      if (isFinisher) {
        const spinRadius = reach * 1.2 * areaMult;
        const spinDmg = baseDamage * DEFAULTS.flurryFinisherDmgMult;
        showFlurrySpin(game, { x: px, y: py, radius: spinRadius });
        for (const enemy of enemiesInCircle(game, px, py, spinRadius)) {
          if (!alive(enemy)) continue;
          game.damageEnemy(enemy, spinDmg, derivedHit(hitOpts, "Flurry Spin", px, py, {
            src: SPEAR_QUICKEN_ID,
            knock: DEFAULTS.flurryFinisherKnock
          }));
        }
        if (rank > 0) {
          const cycDmg = baseDamage * DEFAULTS.cycloneDamageMult * (1 + (rank - 1) * 0.15);
          triggerCyclone(game, px, py, cycDmg, spinRadius, hitOpts, "Flurry Cyclone");
        }
        return;
      }

      // 若原本指定的目標已死，改找目前射程內最近的存活敵人
      const currentTarget = alive(assigned)
        ? assigned
        : game.nearestEnemies?.(1, reach * 1.3)?.[0];
      const tx = currentTarget ? currentTarget.x : px + player.facingX * reach * 0.6;
      const ty = currentTarget ? currentTarget.y : py + player.facingY * reach * 0.6;
      const dist = Math.hypot(tx - px, ty - py);
      const dir = unit(tx - px, ty - py, player.facingX, player.facingY);

      if (dist <= reach * DEFAULTS.flurrySweepRatio) {
        // 近距離：弧形揮擊（顯示扇形範圍，基礎傷害提升）
        const sweepRadius = reach * 0.95 * areaMult;
        const sweepDmg = baseDamage * (1 + DEFAULTS.flurrySweepDmgBonus);
        showFlurrySweep(game, {
          x: px,
          y: py,
          direction: dir,
          radius: sweepRadius,
          halfAngle: DEFAULTS.flurrySweepHalfAngle
        });
        const victims = enemiesInCone(game, px, py, dir, sweepRadius, DEFAULTS.flurrySweepHalfAngle);
        for (const enemy of victims) {
          if (!alive(enemy)) continue;
          game.damageEnemy(enemy, sweepDmg, derivedHit(hitOpts, "Flurry Sweep", px, py, {
            src: SPEAR_QUICKEN_ID
          }));
        }
      } else {
        // 遠距離：直線長方形刺擊（顯示長方形範圍，爆擊率提升）
        const thrustLen = reach * DEFAULTS.flurryThrustLengthMult;
        const thrustHalfW = DEFAULTS.flurryThrustHalfWidth * areaMult;
        showSpearLineThrust(game, { x: px, y: py, direction: dir, length: thrustLen, halfWidth: thrustHalfW });
        const victims = enemiesInLine(game, px, py, dir, thrustLen, thrustHalfW);
        const prevCrit = game.stats.critChance;
        game.stats.critChance = Math.min(1, (prevCrit ?? 0) + DEFAULTS.flurryThrustCritBonus);
        try {
          for (const enemy of victims) {
            if (!alive(enemy)) continue;
            game.damageEnemy(enemy, baseDamage, derivedHit(hitOpts, "Flurry Thrust", px, py, {
              src: SPEAR_QUICKEN_ID
            }));
          }
        } finally {
          game.stats.critChance = prevCrit;
        }
      }

      if (rank > 0) {
        const cycDmg = baseDamage * DEFAULTS.cycloneDamageMult * (1 + (rank - 1) * 0.15);
        triggerCyclone(game, tx, ty, cycDmg, DEFAULTS.cycloneRadius * 0.85 * areaMult, hitOpts, "Flurry Cyclone");
      }
    });
  }
}
