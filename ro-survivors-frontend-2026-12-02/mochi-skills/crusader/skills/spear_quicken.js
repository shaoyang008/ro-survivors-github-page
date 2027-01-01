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
  flurryHitGap: config.flurryHitGap,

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
      installFlurryBasic(game, native);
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

export function spearQuickenTick(game, native) {
  if (!spearQuickenActive(game)) return;
  // A weapon change or a saved run may create a new basic skill instance.
  if (talent(game, "crusaderPeerlessFlurry")) installFlurryBasic(game, native);
  if (!talent(game, "crusaderPecoGuard")) return;
  const state = crusaderState(game).spearQuicken;
  if (game.time >= (state.pecoNextWing ?? Infinity)) {
    state.pecoNextWing = game.time + DEFAULTS.pecoWingInterval;
    triggerPecoWing(game, deityRank(game, SPEAR_QUICKEN_ID));
  }
}

// The engine calls hooks.cast AFTER skill.fire. Intercept only the equipped
// basic skill so that native release, cooldown, upgrades and echoes stay intact.
const wrappedBasics = new WeakSet();
export function installFlurryBasic(game, native) {
  if (!native || !game.weapons || !game.stats?.ext?.crusaderPeerlessFlurry || !wieldsSpear(game)) return;
  const skill = meleeBasic(game);
  if (!skill || typeof skill.fire !== "function" || wrappedBasics.has(skill)) return;
  const fire = skill.fire;
  skill.fire = function (world, aim, ...rest) {
    if (this.id !== world.basicAttack || world.mochiVisualOnly || !spearQuickenActive(world) ||
        !talent(world, "crusaderPeerlessFlurry")) return fire.call(this, world, aim, ...rest);
    return fireFlurry(world, this, aim, native);
  };
  wrappedBasics.add(skill);
}

// Without Peerless Flurry the original basic attack and four-attack cyclone remain.
export function spearQuickenCast(game, skill) {
  if (game.mochiVisualOnly || !spearQuickenActive(game) || skill.id !== game.basicAttack ||
      !skill.has("melee") || talent(game, "crusaderPeerlessFlurry")) return;
  const rank = deityRank(game, SPEAR_QUICKEN_ID);
  if (!rank || skill.shot?.kind !== "enemy") return;
  const target = (skill.shot.all ?? [skill.shot.e]).find(alive);
  if (!target) return;
  const state = crusaderState(game).spearQuicken;
  state.hitCount = (state.hitCount ?? 0) + 1;
  if (state.hitCount < DEFAULTS.cycloneEveryHits) return;
  state.hitCount = 0;
  const damage = skill.hitDamage(game) * DEFAULTS.cycloneDamageMult * (1 + (rank - 1) * 0.15);
  triggerCyclone(game, target.x, target.y, damage,
    DEFAULTS.cycloneRadius * (game.stats.areaMult ?? 1), skill.hitOpts(game));
}

function fireFlurry(game, skill, aim, native) {
  const count = Math.max(1, Math.round(skill.targets(game)));
  const aimed = aim?.kind === "enemy" ? (aim.all ?? [aim.e]).filter(alive) : [];
  const picked = aim?.only ? [] : skill.pick(game, count);
  const targets = [...new Set([...aimed, ...picked])].filter(alive).slice(0, count);
  if (!targets.length) return false;

  skill.shot = { kind: "enemy", e: targets[0], all: targets };
  skill.firedBow = false;
  const stage = game.stageId;
  const state = crusaderState(game).spearQuicken;
  // A manually reset cooldown starts a new sequence. Echoes do not cancel it.
  const sequence = aim?.only ? null : (state.sequence = {});
  const reach = skill.reach(game);
  const area = game.stats.areaMult ?? 1;
  const base = skill.hitDamage(game);
  const opts = skill.hitOpts(game);
  const rank = deityRank(game, SPEAR_QUICKEN_ID);
  const spinLast = count >= DEFAULTS.flurryFinisherTargets;
  // The first strike is immediate. Only N-1 gaps need to fit, and a
  // finisher at the exact cooldown boundary would collide with the next swing.
  const cooldown = skill.finalCooldown(game);
  const interval = aim?.only && skill.timer > 0 ? Math.min(cooldown, skill.timer) : cooldown;
  const gap = (count - 1) * DEFAULTS.flurryHitGap < interval - 1e-9
    ? DEFAULTS.flurryHitGap : interval / count;

  function strike(index) {
    if (!stillFighting(game, stage) || !spearQuickenActive(game) || game.mochiVisualOnly ||
        crusaderState(game).spearQuicken !== state || (sequence && state.sequence !== sequence) ||
        skill.id !== game.basicAttack || !game.weapons.includes(skill)) return;
    const { x, y, facingX, facingY } = game.player;
    const spin = spinLast && index === count - 1;
    const spinRadius = reach * 1.2 * area;
    const maxReach = spin ? spinRadius : reach * DEFAULTS.flurryThrustLengthMult;
    const valid = e => alive(e) && !(e.hiddenUntil > game.time) &&
      Math.hypot(e.x - x, e.y - y) <= maxReach;
    const assigned = targets[index % targets.length];
    const primary = valid(assigned) ? assigned : game.nearestEnemies(1, maxReach).find(valid);
    if (!primary) return;
    const tx = primary.x, ty = primary.y;
    const dir = unit(tx - x, ty - y, facingX, facingY);
    const close = Math.hypot(tx - x, ty - y) <= reach * DEFAULTS.flurrySweepRatio;
    native.faceTarget(game, tx, ty);
    native.animateAttack(game, skill);
    if (skill.cfg?.sound) native.sound.play(skill.cfg.sound, .45, 3);

    let victims, part, damage = base;
    const bonus = {};
    if (spin) {
      part = "Flurry Spin";
      damage *= DEFAULTS.flurryFinisherDmgMult;
      bonus.knock = DEFAULTS.flurryFinisherKnock;
      showFlurrySpin(game, { x, y, radius: spinRadius });
      victims = enemiesInCircle(game, x, y, spinRadius);
    } else if (close) {
      part = "Flurry Sweep";
      damage *= 1 + DEFAULTS.flurrySweepDmgBonus;
      const radius = reach * .95 * area, halfAngle = DEFAULTS.flurrySweepHalfAngle;
      showFlurrySweep(game, { x, y, direction: dir, radius, halfAngle });
      victims = enemiesInCone(game, x, y, dir, radius, halfAngle);
    } else {
      part = "Flurry Thrust";
      // Hit-local modifier: the bonus cannot leak to arrows, smites or cyclones.
      bonus.critBonus = (opts.critBonus ?? 0) + DEFAULTS.flurryThrustCritBonus;
      const halfWidth = DEFAULTS.flurryThrustHalfWidth * area;
      showSpearLineThrust(game, { x, y, direction: dir, length: maxReach, halfWidth });
      victims = enemiesInLine(game, x, y, dir, maxReach, halfWidth);
    }

    // Only the primary counts as a new direct basic attack. All victims keep
    // the weapon's element and on-hit modifiers. Never hit the primary twice.
    const hit = { knock: 40, ...opts, ...bonus, src: skill.id, part, fromX: x, fromY: y };
    game.damageEnemy(primary, damage, { ...hit, mochiDirect: true, crusaderFlurryPrimary: true });
    for (const enemy of victims) {
      if (enemy === primary || !alive(enemy)) continue;
      game.damageEnemy(enemy, damage, { ...hit, mochiDerived: true });
    }
    if (rank > 0) {
      const cycloneDamage = base * DEFAULTS.cycloneDamageMult * (1 + (rank - 1) * .15);
      triggerCyclone(game, spin ? x : tx, spin ? y : ty, cycloneDamage,
        spin ? spinRadius : DEFAULTS.cycloneRadius * .85 * area, opts, "Flurry Cyclone");
    }
  }

  strike(0);
  for (let i = 1; i < count; i++) game.schedule(Math.max(0, i * gap - 1e-9), () => strike(i));
  return true;
}
