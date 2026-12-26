import { twoHandQuickenConfig as config, TWO_HAND_SWORD } from "../config.js";
import { alive, enemiesInCircle, enemiesInLine, unit } from "../mechanics/geometry.js";
import { knightState } from "../mechanics/state.js";
import { deityRank, derivedHit, meleeBasic, stillFighting, talent } from "../mechanics/skill.js";
import { showFocusSlash, showQuickenCast, showRiftBurst, showRiftScar, showRiposte } from "../vfx-hooks.js";
import { defineKnightSkill, deityText, message, percent } from "./shared.js";

export const QUICKEN_ID = "two_hand_quicken";
const buff = "twoHandQuicken";

// 時空斷裂（Rift Slash）：
// 累積 5 道裂隙後鎖定最遠 5 點五芒星順序 → 0.30s 一筆畫完 → 0.40s 點線雙色噴發 → 0.40s 雙色大爆發
const RIFT_SWINGS = 5;
const RIFT_PENTAGRAM_DAMAGE_MULT = 1.25;
const RIFT_LINE_HALF_WIDTH = config.riftLineHalfWidth ?? 34;
const RIFT_POINT_BURST_RADIUS = config.riftPointBurstRadius ?? 92;
const RIFT_FALLBACK_RADIUS = config.riftFallbackRadius ?? 135;
const RIFT_MIN_SPAN = 60;
const RIFT_DRAW_DURATION = 0.30;
const RIFT_ERUPT_DURATION = 0.40;
const RIFT_BURST_DURATION = 0.40;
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
const ALLOW_ANY_WEAPON_FOR_TEST = true;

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

// 從所有候選落點中以「最遠點採樣」挑出相距最遠的 5 個頂點並依極角排序；
// 若目標全數重疊（例如單挑 Boss）導致跨距不足，則以質心自動展開標準正五芒星。
function selectPentagramVertices(candidates) {
  if (!candidates.length) return null;
  let sumX = 0, sumY = 0;
  for (const pt of candidates) {
    sumX += pt.x;
    sumY += pt.y;
  }
  const center = { x: sumX / candidates.length, y: sumY / candidates.length };

  // 過濾極度重疊的候選點（< 4px）
  const unique = [];
  for (const pt of candidates) {
    if (!unique.some(u => Math.hypot(u.x - pt.x, u.y - pt.y) < 4)) {
      unique.push(pt);
    }
  }

  // 計算最大成對距離並找出最遠兩點
  let maxDistSq = -1;
  let pairA = 0, pairB = 0;
  for (let i = 0; i < unique.length; i++) {
    for (let j = i + 1; j < unique.length; j++) {
      const dx = unique[i].x - unique[j].x;
      const dy = unique[i].y - unique[j].y;
      const d2 = dx * dx + dy * dy;
      if (d2 > maxDistSq) {
        maxDistSq = d2;
        pairA = i;
        pairB = j;
      }
    }
  }

  // 點位不足 5 個或彼此過近（例如集中砍同一隻王）→ 自動展開標準正五芒星
  if (unique.length < RIFT_SWINGS || maxDistSq < RIFT_MIN_SPAN * RIFT_MIN_SPAN) {
    const regular = [];
    for (let i = 0; i < RIFT_SWINGS; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / RIFT_SWINGS;
      regular.push({
        x: center.x + Math.cos(ang) * RIFT_FALLBACK_RADIUS,
        y: center.y + Math.sin(ang) * RIFT_FALLBACK_RADIUS
      });
    }
    return { points: regular, center };
  }

  // 最遠點採樣（Farthest Point Sampling）
  const selected = [unique[pairA], unique[pairB]];
  const used = new Set([pairA, pairB]);
  while (selected.length < RIFT_SWINGS) {
    let bestIdx = -1;
    let bestMinDistSq = -1;
    for (let i = 0; i < unique.length; i++) {
      if (used.has(i)) continue;
      let minDistSq = Infinity;
      for (const s of selected) {
        const dx = unique[i].x - s.x;
        const dy = unique[i].y - s.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < minDistSq) minDistSq = d2;
      }
      if (minDistSq > bestMinDistSq) {
        bestMinDistSq = minDistSq;
        bestIdx = i;
      }
    }
    if (bestIdx < 0) break;
    used.add(bestIdx);
    selected.push(unique[bestIdx]);
  }

  // 依這 5 點的質心做極角排序，確保跳點連線形成乾淨的五芒星
  let cx = 0, cy = 0;
  for (const pt of selected) {
    cx += pt.x;
    cy += pt.y;
  }
  cx /= selected.length;
  cy /= selected.length;
  selected.sort((a, b) => Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx));
  return { points: selected, center: { x: cx, y: cy } };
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

  // 第 1～4 刀只落下洋紅紫節點；等第 5 刀鎖定五芒星順序後才依序一筆畫出五芒星
  const primary = scar.shapes[0];
  if (primary && state.scars.length < RIFT_SWINGS) {
    showRiftScar(game, { ...primary, radius: RIFT_POINT_BURST_RADIUS, lifetime: config.riftLifetime });
    return;
  }
  if (state.scars.length < RIFT_SWINGS) return;

  const scars = state.scars;
  state.scars = [];

  const candidates = [];
  let totalDamage = 0;
  for (const mark of scars) {
    totalDamage += mark.damage;
    for (const shape of mark.shapes) {
      if (shape.kind === "point") candidates.push({ x: shape.x, y: shape.y });
    }
  }
  const pentagram = selectPentagramVertices(candidates);
  if (!pentagram) return;

  const { points, center } = pentagram;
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

  // 0.30s 一筆畫完 + 0.40s 點線雙色噴發後，於 0.70s 大爆發瞬間結算 5 圓點＋5 線段實質傷害
  const detonate = () => {
    if (!stillFighting(game, stage)) return;
    const seen = new Set();
    // 1. 5 個大範圍洋紅頂點圓形爆發判定
    for (const pt of points) {
      for (const enemy of enemiesInCircle(game, pt.x, pt.y, RIFT_POINT_BURST_RADIUS)) {
        if (seen.has(enemy) || !alive(enemy)) continue;
        seen.add(enemy);
        game.damageEnemy(enemy, damage, {
          src: QUICKEN_ID, part: "Rift Slash", mochiDerived: true,
          fromX: pt.x, fromY: pt.y
        });
      }
    }
    // 2. 5 條青藍次元光刃線段爆發判定
    for (const { from, to } of edges) {
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      if (length < 1) continue;
      const direction = unit(to.x - from.x, to.y - from.y);
      for (const enemy of enemiesInLine(game, from.x, from.y, direction, length, RIFT_LINE_HALF_WIDTH)) {
        if (seen.has(enemy) || !alive(enemy)) continue;
        seen.add(enemy);
        game.damageEnemy(enemy, damage, {
          src: QUICKEN_ID, part: "Rift Slash", mochiDerived: true,
          fromX: from.x, fromY: from.y
        });
      }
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
