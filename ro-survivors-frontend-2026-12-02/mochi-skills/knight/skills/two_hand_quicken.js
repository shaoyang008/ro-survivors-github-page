import { twoHandQuickenConfig as config, TWO_HAND_SWORD } from "../config.js";
import { alive, enemiesInCircle, enemiesInCone, unit } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, derivedHit, meleeBasic, stillFighting, talent } from "../mechanics/skill.js";
import { showFocusSlash, showQuickenCast, showRiftBurst, showRiftScar, showRiposte } from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const QUICKEN_ID = "two_hand_quicken";
const buff = "twoHandQuicken";
const riftRatio = rank => config.riftDamage + config.riftDamagePerRank * (rank - 1);

// 測試用開關：設為 true 時暫時解除「必須裝備雙手劍」的限制；測完改回 false 即可。
const ALLOW_ANY_WEAPON_FOR_TEST = false;

export const wieldsTwoHandSword = game =>
  ALLOW_ANY_WEAPON_FOR_TEST || game.loadout?.weapon?.wtype === TWO_HAND_SWORD;
export const quickenActive = game => wieldsTwoHandSword(game) && game.buffValue(buff) > 0;
// Spears and one-handed swords never receive the bonus, even while the buff is up (unless testing).
export const quickenAttackSpeed = game => quickenActive(game) ? game.buffValue(buff) : 0;

export function registerTwoHandQuicken(native) {
  defineKnightSkill(native, {
    id: QUICKEN_ID, icon: "kn_twohandquicken", type: "buff",
    tags: ["buff", "melee", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityHaste(0.12), native.deityDuration(0.25, 0.25),
      deityText(native, QUICKEN_ID, rank => ({
        n: config.riftSwings, p: percent(riftRatio(rank)), t: config.riftLifetime
      }))],
    describe: rank => rank === 1
      ? message(native, "skill.two_hand_quicken", { d: config.duration, n: percent(config.attackSpeed) })
      : message(native, "level.two_hand_quicken", { n: percent(config.attackSpeedPerLevel) }),
    create: skillId => new native.BuffSkill(skillId, native.constant(config.cooldown), (game, level, skill) => {
      if (game.mochiVisualOnly || !wieldsTwoHandSword(game)) return false;
      const duration = config.duration * skill.dur(game);
      const bonus = config.attackSpeed + config.attackSpeedPerLevel * (level - 1) +
        talent(game, "knightQuickenSpeed");
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      game.addBuff(buff, bonus, duration, skill.id);
      showQuickenCast(game, { x: game.player.x, y: game.player.y, duration });
      return true;
    })
  });
  // The buff only affects two-handed swords, so it is only offered with one (unless testing).
  if (!ALLOW_ANY_WEAPON_FOR_TEST) {
    native.skills[QUICKEN_ID].weapons = [TWO_HAND_SWORD];
  }
}

// 範圍技＋必定爆擊的反擊（Riposte）
function riposte(game, attacker, stage) {
  if (!stillFighting(game, stage) || !quickenActive(game)) return;
  const basic = meleeBasic(game);
  if (!basic) return;
  const player = game.player;
  const radius = Math.max(96, basic.reach(game) * config.riposteReach);
  const victims = enemiesInCircle(game, player.x, player.y, radius).filter(alive);
  if (!victims.length && alive(attacker)) victims.push(attacker);
  if (!victims.length) return;

  showRiposte(game, {
    x: player.x,
    y: player.y,
    targetX: attacker?.x ?? player.x,
    targetY: attacker?.y ?? player.y,
    radius
  });

  // 計算必定爆擊傷害（保留原本技能傷害來源與衍生標記）
  const baseDamage = basic.hitDamage(game);
  const hitOpts = derivedHit(basic.hitOpts(game), "Riposte", player.x, player.y, {
    sourceCast: QUICKEN_ID
  });
  const prevCritChance = game.stats.critChance;
  game.stats.critChance = 1; // 100% 爆擊率，交給遊戲原生計算爆擊與顯示
  try {
    for (const enemy of victims) {
      if (!alive(enemy)) continue;
      game.damageEnemy(enemy, baseDamage, hitOpts);
    }
  } finally {
    game.stats.critChance = prevCritChance;
  }
}

export function quickenHurt(game, damage, attacker) {
  if (damage <= 0 || !quickenActive(game)) return damage;
  const guard = talent(game, "knightQuickenGuard");
  if (guard > 0) damage = Math.max(1, Math.round(damage * (1 - guard)));
  if (!talent(game, "knightRiposte") || !alive(attacker)) return damage;
  const state = knightState(game).quicken, basic = meleeBasic(game), player = game.player;
  if (!basic || game.time < state.riposteAt ||
      Math.hypot(attacker.x - player.x, attacker.y - player.y) > basic.reach(game) * config.riposteReach) return damage;
  state.riposteAt = game.time + config.riposteInterval;
  const stage = game.stageId;
  // Strike once the native hurt resolution has finished.
  game.schedule(0, () => riposte(game, attacker, stage));
  return damage;
}

// Unused target capacity is measured against the targets the swing selected.
// Sweep and splash victims are not in that list, and the extra slashes are plain
// damage events, so they can never be counted as targets or spawn more slashes.
function bladeFocus(game, skill, targets, stage) {
  const spare = Math.min(config.focusMaxSlashes, Math.round(skill.targets(game)) - targets.length);
  for (let index = 0; index < spare; index++) {
    game.schedule((index + 1) * config.focusInterval, () => {
      if (!stillFighting(game, stage) || !game.weapons.includes(skill)) return;
      const living = targets.filter(alive);
      if (!living.length) return;
      const target = living[index % living.length], player = game.player;
      showFocusSlash(game, { x: target.x, y: target.y, index });
      game.damageEnemy(target, skill.hitDamage(game) * config.focusDamage,
        derivedHit(skill.hitOpts(game), "Blade Focus", player.x, player.y, { knock: 0 }));
    });
  }
}

// Snapshot the exact direct-target points and cone footprint before native
// melee damage. One normal action can have many shapes, but creates one scar.
const swingSnapshots = new WeakMap();
export function captureQuickenSwing(game, skill, targets, mod, cfg, damage) {
  if (skill.id !== game.basicAttack || !game.weapons.includes(skill) ||
      !quickenActive(game) || !deityRank(game, QUICKEN_ID) || game.mochiVisualOnly) return;
  const player = game.player, origin = { x: player.x, y: player.y };
  const shapes = [];
  const cone = cfg.cone || (mod.cone > 0 && !cfg.slam);
  const radius = cone ? skill.reach(game) : 0;
  for (const target of targets) {
    if (!alive(target)) continue;
    // Native direct melee hits select targets rather than a fan; preserve the
    // world position of each selected target as a compact strike footprint.
    shapes.push({ kind: "point", x: target.x, y: target.y, radius: config.riftPointRadius });
    if (cone) shapes.push({
      kind: "cone", ...origin,
      direction: unit(target.x - origin.x, target.y - origin.y, player.facingX, player.facingY),
      radius, halfAngle: ((cfg.cone?.angle ?? 90) / 2) * Math.PI / 180
    });
  }
  if (shapes.length) swingSnapshots.set(skill, { game, stage: game.stageId, time: game.time, origin, damage, shapes });
  else swingSnapshots.delete(skill);
}

function riftSlash(game, snapshot, rank) {
  const state = knightState(game).quicken;
  state.scars = state.scars.filter(scar => scar.until > game.time && scar.stage === game.stageId);
  const scar = {
    origin: snapshot.origin, damage: snapshot.damage, shapes: snapshot.shapes,
    stage: snapshot.stage, until: game.time + config.riftLifetime
  };
  state.scars.push(scar);
  for (const shape of scar.shapes) showRiftScar(game, { ...shape, lifetime: config.riftLifetime });
  if (state.scars.length < config.riftSwings) return;
  const scars = state.scars;
  state.scars = [];
  for (const mark of scars) {
    const seen = new Set();
    const damage = mark.damage * riftRatio(rank);
    for (const shape of mark.shapes) {
      showRiftBurst(game, shape);
      const victims = shape.kind === "cone"
        ? enemiesInCone(game, shape.x, shape.y, shape.direction, shape.radius, shape.halfAngle)
        : enemiesInCircle(game, shape.x, shape.y, shape.radius);
      for (const enemy of victims) {
        if (seen.has(enemy)) continue;
        seen.add(enemy);
        game.damageEnemy(enemy, damage, {
          src: QUICKEN_ID, part: "Rift Slash", mochiDerived: true,
          fromX: shape.x, fromY: shape.y
        });
      }
    }
  }
}

// The native cast event fires once per released swing of the equipped weapon.
export function quickenCast(game, skill) {
  if (skill.id !== game.basicAttack || !game.weapons.includes(skill) || !skill.has("melee") || !quickenActive(game)) return;
  const shot = skill.shot;
  const targets = shot?.kind === "enemy" ? shot.all ?? [shot.e] : [];
  if (!targets.length) return;
  if (talent(game, "knightBladeFocus")) bladeFocus(game, skill, targets, game.stageId);
  const rank = deityRank(game, QUICKEN_ID);
  const snapshot = swingSnapshots.get(skill);
  swingSnapshots.delete(skill);
  if (rank && snapshot?.game === game && snapshot.stage === game.stageId && snapshot.time === game.time) {
    riftSlash(game, snapshot, rank);
  }
}
