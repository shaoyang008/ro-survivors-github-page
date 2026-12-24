import { brandishSpearConfig as config } from "../config.js";
import { enemiesInCone, facing, rotate } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, derivedHit, stillFighting, withDynamicCards } from "../mechanics/skill.js";
import { showBrandishSwing, showSkirmishZone, showWingRiderSwing } from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const BRANDISH_ID = "brandish_spear";
const wingRatio = rank => config.wingDamage + config.wingDamagePerRank * (rank - 1);

function sweep(game, origin, direction, radius, damage, options, seen) {
  for (const enemy of enemiesInCone(game, origin.x, origin.y, direction, radius, config.halfAngle, false)) {
    if (seen?.has(enemy)) continue;
    seen?.add(enemy);
    game.damageEnemy(enemy, damage, options);
  }
}

// One attack pass: the rider, then the Wing Riders repeating the same pattern from
// both flanks. Phantom hits are plain damage events and never cast the skill, so they
// cannot summon more phantoms. `seen` limits each origin to one hit per enemy per cycle.
function attack(game, skill, heading, direction, ratio, knock, seen, show) {
  const player = game.player, radius = skill.reach(game), damage = skill.hitDamage(game) * ratio;
  const shape = { direction, radius, halfAngle: config.halfAngle };
  if (show) show(game, { x: player.x, y: player.y, ...shape });
  sweep(game, player, direction, radius, damage,
    { ...skill.hitOpts(game), fromX: player.x, fromY: player.y, knock }, seen?.main);
  const rank = deityRank(game, BRANDISH_ID);
  if (!rank) return;
  [1, -1].forEach((flank, index) => {
    const origin = {
      x: player.x - heading.y * config.wingOffset * flank,
      y: player.y + heading.x * config.wingOffset * flank
    };
    if (show) showWingRiderSwing(game, { ...origin, ...shape });
    sweep(game, origin, direction, radius, damage * wingRatio(rank),
      derivedHit(skill.hitOpts(game), "Wing Rider", origin.x, origin.y, { knock: 0 }), seen?.wings[index]);
  });
}

const sectors = (heading, dual) =>
  dual ? [rotate(heading, config.dualAngle), rotate(heading, -config.dualAngle)] : [heading];

// Finals are mutually exclusive. Defensively choose one mode if an old save has both.
const attackMode = ext => ext.knightLanceDance > 0 ? "dance" : ext.knightSkirmish > 0 ? "skirmish" : "instant";
const aimSectors = (heading, ext) => {
  const mode = attackMode(ext);
  return sectors(heading, mode === "dance" || (mode === "instant" && ext.knightDualSweep > 0));
};

const danceInterval = game => Math.max(config.danceMinInterval,
  config.danceInterval / Math.max(1, game.stats.speedMult * (1 + game.buffValue("speed"))));

export function registerBrandishSpear(native, coneEffect) {
  class BrandishSpear extends withDynamicCards(native.MeleeSkill) {
    sustained() { return this.formTalent("knightLanceDance") > 0 || this.formTalent("knightSkirmish") > 0; }
    // An instant sweep has no duration to extend.
    aspects() { return this.sustained() ? ["dmg", "cd", "area", "duration"] : ["dmg", "cd", "area"]; }
    targetInfo() { return "area"; }
    ready(game) {
      const player = game.player, ext = game.stats.ext;
      return aimSectors(facing(player), ext).some(direction =>
        enemiesInCone(game, player.x, player.y, direction, this.reach(game), config.halfAngle, false).length > 0);
    }
    aim(game) { return this.ready(game) ? { kind: "self", r: 0 } : null; }

    // Attacks where the rider is facing. It never turns toward an enemy.
    fire(game) {
      if (game.mochiVisualOnly || !this.ready(game)) return false;
      const ext = game.stats.ext, stage = game.stageId, player = game.player;
      const mode = attackMode(ext), dance = mode === "dance", skirmish = mode === "skirmish";
      native.animateAttack(game, this);
      native.sound.play("hit_sword", 0.45);
      if (dance || skirmish) {
        const duration = (dance ? config.danceDuration : config.skirmishDuration) * (1 + (this.mod(game).duration ?? 0));
        const run = knightState(game), current = run.brandish;
        // Both final talents share this one state; a second cast only extends it.
        if (current && current.skill === this && current.mode === mode && current.stage === stage && current.until > game.time) {
          current.until = Math.max(current.until, game.time + duration);
          // A new cast refreshes one Skirmish zone, never creates another tick loop.
          // Targets can be struck once again by that cast even at permanent uptime.
          if (skirmish) {
            current.cycle = 0;
            current.seen = null;
            current.nextCheck = 0;
          }
        } else {
          run.brandish = { skill: this, stage, mode, until: game.time + duration, nextSwing: 0, nextCheck: 0, cycle: 0, seen: null };
        }
        return true;
      }
      const dual = ext.knightDualSweep > 0;
      sectors(facing(player), dual).forEach((_direction, index) => {
        const swing = () => {
          const heading = facing(player);
          attack(game, this, heading, sectors(heading, dual)[index],
            dual ? config.dualDamage : 1, config.knock, null, showBrandishSwing);
        };
        if (index === 0) swing();
        else game.schedule(index * config.dualGap, () => {
          if (stillFighting(game, stage) && game.weapons.includes(this)) swing();
        });
      });
      return true;
    }
  }

  defineKnightSkill(native, {
    id: BRANDISH_ID, icon: "kn_brandishspear", type: "aoe",
    tags: ["melee", "area", "physical", "neutral"], cooldown: config.cooldown,
    deity: [native.deityDamage(0.15), native.deityArea(0.15, 0.03),
      deityText(native, BRANDISH_ID, rank => ({ p: percent(wingRatio(rank)) }))],
    describe: rank => rank === 1
      ? message(native, "skill.brandish_spear")
      : message(native, "level.damage", { n: percent(config.damagePerLevel) }),
    create: skillId => new BrandishSpear(skillId, {
      cd: native.constant(config.cooldown),
      dmg: native.relativeScale(config.damage, config.damagePerLevel),
      range: native.constant(config.range),
      // Ninja reuses this native cone visual through the skill registry.
      cone: { pct: 1, angle: config.halfAngle * 360 / Math.PI, fx: coneEffect }
    })
  });
}

// Lance Dance alternates left/right at movement-speed-scaled intervals.
// Skirmish stays strictly forward and hits each target once per active zone per origin.
export function brandishTick(game) {
  const run = knightState(game), state = run.brandish;
  if (!state) return;
  const mode = attackMode(game.stats.ext), dance = mode === "dance", skirmish = mode === "skirmish";
  if (game.time >= state.until || !stillFighting(game, state.stage) ||
      !game.weapons.includes(state.skill) || state.mode !== mode || (!dance && !skirmish)) {
    run.brandish = null;
    return;
  }
  const fresh = state.cycle === 0 || (dance && game.time >= state.nextSwing);
  if (fresh) {
    state.cycle++;
    state.seen = { main: new Set(), wings: [new Set(), new Set()] };
    if (dance) state.nextSwing = game.time + danceInterval(game);
  } else if (!skirmish || game.time < state.nextCheck) {
    return;
  }
  state.nextCheck = game.time + config.skirmishTick;
  const heading = facing(game.player);
  const directions = dance
    ? [sectors(heading, true)[state.cycle % 2 ? 0 : 1]]
    : [heading];
  const show = fresh ? (dance ? showBrandishSwing : showSkirmishZone) : null;
  for (const direction of directions) {
    attack(game, state.skill, heading, direction,
      dance ? config.danceDamage : config.skirmishDamage,
      dance ? config.danceKnock : config.skirmishKnock, state.seen, show);
  }
}
