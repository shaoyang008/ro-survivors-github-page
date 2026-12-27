import { twoHandQuickenConfig as config, TWO_HAND_SWORD } from "../config.js";
import { alive, enemiesInCircle, enemiesInLine, unit } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, derivedHit, meleeBasic, stillFighting, talent } from "../mechanics/skill.js";
import { showFocusSlash, showQuickenCast, showRiftBurst, showRiftScar, showRiposte } from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const QUICKEN_ID = "two_hand_quicken";
const buff = "twoHandQuicken";

// 時空斷裂（Rift Slash）：
// 第 1～4 刀於玩家周圍依一筆畫順序亮起並跟隨移動；第 5 刀原地釘住正五芒星 →
// 0.30s 一筆畫完 → 0.40s 點線發光 → 0.40s 大爆發（依十頂點五芒星實際面積結算傷害）
const RIFT_SWINGS = 5;
const RIFT_PENTAGRAM_DAMAGE_MULT = 1.25;
const RIFT_LINE_HALF_WIDTH = config.riftLineHalfWidth ?? 34;
const RIFT_POINT_BURST_RADIUS = config.riftPointBurstRadius ?? 92;
const RIFT_PENTAGRAM_RADIUS = config.riftFallbackRadius ?? 145;
const RIFT_DRAW_DURATION = 0.30;
const RIFT_ERUPT_DURATION = 0.40;
const RIFT_BURST_DURATION = 0.40;
// 10 頂點正五芒星內凹半徑比例（sin(18°) / sin(54°) ≈ 0.382，略放寬至 0.41 讓邊緣手感更順）
const PENTAGRAM_INNER_RATIO = 0.41;
const PENTAGRAM_DRAW_ORDER = [0, 2, 4, 1, 3];
const PENTAGRAM_EDGE_INDICES = [
  [0, 2],
  [2, 4],
  [4, 1],
  [1, 3],
  [3, 0]
];

const riftRatio = rank =>
  (config.riftDamage + config.riftDamagePerRank * (rank - 1)) * RIFT_PENTAGRAM_DAMAGE_MULT;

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
        n: RIFT_SWINGS, p: percent(riftRatio(rank)), t: config.riftLifetime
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

function pentagramVertexOffset(vertexIndex, radius) {
  const ang = -Math.PI / 2 + (vertexIndex * Math.PI * 2) / RIFT_SWINGS;
  return { x: Math.cos(ang) * radius, y: Math.sin(ang) * radius };
}

function buildRegularPentagram(center, radius) {
  const points = [];
  for (let i = 0; i < RIFT_SWINGS; i++) {
    const off = pentagramVertexOffset(i, radius);
    points.push({ x: center.x + off.x, y: center.y + off.y });
  }
  return points;
}

// 建立精準的 10 頂點正五芒星多邊形（5 個外尖角＋5 個內凹角交替）
function buildPentagramStarPolygon(center, radius) {
  const innerR = radius * PENTAGRAM_INNER_RATIO;
  const pts = [];
  for (let i = 0; i < RIFT_SWINGS * 2; i++) {
    const ang = -Math.PI / 2 + (i * Math.PI) / RIFT_SWINGS;
    const r = i % 2 === 0 ? radius : innerR;
    pts.push({ x: center.x + Math.cos(ang) * r, y: center.y + Math.sin(ang) * r });
  }
  return pts;
}

function pointInPolygon(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i].x, yi = pts[i].y;
    const xj = pts[j].x, yj = pts[j].y;
    const intersect = ((yi > py) !== (yj > py)) &&
      (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-12) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
}

function enemiesInPentagram(game, center, radius) {
  const starPts = buildPentagramStarPolygon(center, radius);
  const hit = [];
  for (const enemy of game.enemiesInRadius(center.x, center.y, radius + 24)) {
    if (!alive(enemy)) continue;
    if (pointInPolygon(enemy.x, enemy.y, starPts)) hit.push(enemy);
  }
  return hit;
}

// Snapshot the exact direct-target points before native melee damage.
// One normal action can hit multiple targets, but creates one scar (counting as 1 of 5).
const swingSnapshots = new WeakMap();
export function captureQuickenSwing(game, skill, targets, mod, cfg, damage) {
  if (skill.id !== game.basicAttack || !game.weapons.includes(skill) ||
      !quickenActive(game) || !deityRank(game, QUICKEN_ID) || game.mochiVisualOnly) return;
  const player = game.player, origin = { x: player.x, y: player.y };
  const shapes = [];
  for (const target of targets) {
    if (!alive(target)) continue;
    shapes.push({ kind: "point", x: target.x, y: target.y, radius: RIFT_POINT_BURST_RADIUS });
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

  const player = game.player;
  const count = state.scars.length;

  // 第 1～4 刀：在玩家周圍依一筆畫順序亮起待機點並跟隨移動
  if (count < RIFT_SWINGS) {
    const vertexIdx = PENTAGRAM_DRAW_ORDER[count - 1];
    const off = pentagramVertexOffset(vertexIdx, RIFT_PENTAGRAM_RADIUS);
    showRiftScar(game, {
      x: player.x + off.x,
      y: player.y + off.y,
      offsetX: off.x,
      offsetY: off.y,
      followPlayer: true,
      radius: RIFT_POINT_BURST_RADIUS,
      lifetime: config.riftLifetime
    });
    return;
  }

  // 第 5 刀：於玩家當下位置原地釘住正五芒星，開始 0.30s 描繪 → 0.40s 發光 → 0.40s 爆發
  const scars = state.scars;
  state.scars = [];

  let totalDamage = 0;
  for (const mark of scars) totalDamage += mark.damage;

  const center = { x: player.x, y: player.y };
  const points = buildRegularPentagram(center, RIFT_PENTAGRAM_RADIUS);
  const edges = PENTAGRAM_EDGE_INDICES.map(([a, b]) => ({ from: points[a], to: points[b] }));
  const damage = (totalDamage / scars.length) * riftRatio(rank);
  const stage = game.stageId;
  const detonateDelay = RIFT_DRAW_DURATION + RIFT_ERUPT_DURATION;

  showRiftBurst(game, {
    kind: "pentagram",
    points,
    edges,
    center,
    halfWidth: RIFT_LINE_HALF_WIDTH,
    pointRadius: RIFT_POINT_BURST_RADIUS,
    drawDuration: RIFT_DRAW_DURATION,
    eruptDuration: RIFT_ERUPT_DURATION,
    burstDuration: RIFT_BURST_DURATION
  });

  // 0.70s 大爆發瞬間，依精準 10 頂點正五芒星實際面積結算傷害
  const detonate = () => {
    if (!stillFighting(game, stage)) return;
    for (const enemy of enemiesInPentagram(game, center, RIFT_PENTAGRAM_RADIUS)) {
      game.damageEnemy(enemy, damage, {
        src: QUICKEN_ID, part: "Rift Slash", mochiDerived: true,
        fromX: center.x, fromY: center.y
      });
    }
  };
  if (typeof game.schedule === "function") {
    game.schedule(detonateDelay, detonate);
  } else {
    detonate();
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
