import { bashMomentumConfig as momentum, bashCrashConfig as crash } from "../mechanics/config.js";
import { canLaunch } from "../../engine/launch.js";
import { showBashMomentum, showBashUppercut, showBashCrash } from "../vfx-hooks.js";

const states = new WeakMap();
const crashText = {
  es: "Impacto demoledor: Golpe fuerte lanza al objetivo principal hacia arriba; al caer recibe daño físico adicional y salpica a los enemigos cercanos.",
  en: "Crashing Blow: Bash launches the main target straight up. On landing it takes extra physical damage and nearby enemies take splash damage.",
  "zh-TW": "崩擊：狂擊將主要目標垂直擊飛，落地時對其造成額外物理傷害，並對周圍敵人造成濺射傷害。",
  "pt-BR": "Golpe Esmagador: Golpe Fulminante lança o alvo principal para cima; ao cair, ele sofre dano físico adicional e os inimigos próximos sofrem dano em área.",
  ja: "崩撃：バッシュが主対象を真上に打ち上げ、着地時に追加の物理ダメージを与え、周囲の敵に範囲ダメージを与える。"
};

function stateOf(game) {
  let state = states.get(game);
  if (!state) states.set(game, state = { stacks: 0, gained: new Map(), active: null, crashClaimed: false, airborne: new WeakSet() });
  return state;
}

export function bashMomentumStacks(game) {
  return states.get(game)?.stacks ?? 0;
}

// One stack per direct physical attack. Bash, derived hits, deity hits and
// damage over time never feed Momentum, so it cannot charge itself.
export function gainBashMomentum(native, game, _enemy, damage, hit) {
  if (!game.stats.ext.bashMomentum || damage <= 0 || !hit?.src || hit.src === "bash" ||
      hit.final || hit.mochiDerived || (hit.part && !hit.mochiDirect) ||
      !native.skills[hit.src]?.tags?.includes("physical")) return;
  const state = stateOf(game);
  // A multi-target attack lands all of its direct hits in the same step.
  if (state.gained.get(hit.src) === game.time) return;
  state.gained.set(hit.src, game.time);
  if (state.stacks >= momentum.maxStacks) return;
  state.stacks++;
  showBashMomentum(game, { stacks: state.stacks, max: momentum.maxStacks });
}

export function bashMomentumMultiplier(game, _enemy, hit) {
  if (hit.src !== "bash" || hit.part || hit.final || hit.bashSplash) return 1;
  return 1 + (states.get(game)?.active ?? 0);
}

function land(game, enemy, damage, rank, x, y) {
  const alive = !enemy.dead && !enemy.removed && enemy.hp > 0;
  if (alive) { x = enemy.x; y = enemy.y; }
  showBashCrash(game, { x, y, radius: crash.splashRadius });
  const exact = { src: "bash", final: true, mochiFinalExact: true, fromX: x, fromY: y };
  if (alive) {
    game.damageEnemy(enemy, damage * (crash.landingDamage + crash.landingDamagePerRank * (rank - 1)),
      { ...exact, part: "Crashing Blow" });
  }
  const splash = damage * (crash.splashDamage + crash.splashDamagePerRank * (rank - 1));
  for (const other of game.enemiesInRadius(x, y, crash.splashRadius)) {
    if (other === enemy || other.dead || other.removed) continue;
    game.damageEnemy(other, splash, { ...exact, part: "Crashing Blow Splash", knock: crash.splashKnock });
  }
}

// Native hit callbacks run before the original hit's kill check, so a lethal Bash
// arrives here with hp <= 0. The corpse is never damaged again; only the splash lands.
export function onBashHit(game, enemy, damage, hit) {
  if (hit.src !== "bash" || hit.part || hit.bashSplash || hit.final || damage <= 0) return;
  const rank = game.runItems.deityLevel("bash");
  if (!rank) return;
  const state = stateOf(game);
  // Native melee fire processes its main target before splash/extra targets.
  // Guard one deity effect for the actual Bash action, even with target cards.
  if (state.active === null || state.crashClaimed) return;
  state.crashClaimed = true;
  if (state.airborne.has(enemy)) return;
  state.airborne.add(enemy);
  const lethal = enemy.hp <= 0;
  // Bosses and launch-immune enemies take the landing hit but are never controlled.
  const controlled = !lethal && canLaunch(enemy);
  if (controlled) {
    enemy.stunUntil = Math.max(enemy.stunUntil ?? 0, game.time + crash.airTime);
    // The native melee knockback was applied before this hook: the launch is purely vertical.
    enemy.kx = enemy.ky = 0;
  }
  const x = enemy.x, y = enemy.y, stage = game.stageId;
  if (controlled) showBashUppercut(game, { enemy, x, y, duration: crash.airTime, height: crash.liftHeight, controlled, lethal });
  game.schedule(crash.airTime, () => {
    state.airborne.delete(enemy);
    if (game.state === "over" || game.player.dead || game.stageId !== stage) return;
    land(game, enemy, damage, rank, x, y);
  });
}

export function registerBash(native, effects) {
  native.deityEffects.bash = [native.deityDamage(0.2), {
    text: () => crashText[native.settings.lang] ?? crashText.en,
    mod() {}
  }];
  return native.registerSkill("bash", "Bash", "sm_bash",
    rank => rank === 1
      ? "Golpe potente al enemigo más cercano. Sus cartas de daño le dan probabilidad de aturdir."
      : "+3% daño y +10% alcance.",
    rank => {
      const skill = new native.MeleeSkill(rank, {
        cd: native.constant(0.9),
        dmg: native.relativeScale(183.75 / native.damageDivisor, 0.03),
        range: native.relativeScale(100, 0.1),
        hit: (_game, weapon) => effects.hit(weapon),
        sound: "ef_bash",
        fx: game => native.endureVisualEffect(game.player.x, game.player.y),
        slam: { r: effects.slamRadius, fx: effects.slamVisual }
      });
      skill.dmgRider = effects.damageRider;
      const fire = skill.fire;
      // Every target of one Bash shares the consumed Momentum.
      skill.fire = function (game, aim) {
        const state = stateOf(game);
        state.active = game.stats.ext.bashMomentum ? state.stacks * momentum.damagePerStack : 0;
        state.crashClaimed = false;
        try {
          const fired = fire.call(this, game, aim);
          if (fired && state.stacks) {
            state.stacks = 0;
            showBashMomentum(game, { stacks: 0, max: momentum.maxStacks });
          }
          return fired;
        } finally {
          state.active = null;
          state.crashClaimed = false;
        }
      };
      return skill;
    });
}
