import { trustConfig as config, sacredArmamentConfig as arm } from "../config.js";
import { alive, crusaderState, derivedHit, talent, unit } from "../mechanics.js";
import { showBaneMark, showBaneSmite, showSacredArrow, showTrustCast, showTrustShield } from "../vfx-hooks.js";
import { defineCrusaderSkill, deityText, message, percent } from "./shared.js";
import { elementalDamageNumberStyle } from "../../engine/damage-numbers.js";

export const TRUST_ID = "trust";
const buff = "crusaderTrust";
const SMITE_PART = "Demon Bane Smite";

export const trustActive = game => game.buffValue(buff) > 0;
export const trustHolyBonus = game => (trustActive(game) ? game.buffValue(buff) : 0);

const ARROW_PART = "Sacred Armament";
const hasArmament = game => (game.runItems?.deityLevel?.(TRUST_ID) ?? 0) > 0;
const elements = new Set(["fire", "water", "wind", "earth", "holy", "ghost", "shadow", "poison", "undead"]);

function hitElement(game, hit) {
  if (hit.elementOverride != null) return hit.elementOverride;
  if (hit.element != null) return hit.element;
  // The engine chooses the strongest infused element separately for each enemy.
  if (hit.src === "atk_infused" || hit.src === "atk_infused_melee") return "infused";
  const known = game.hitElem?.get?.(hit.src);
  if (known != null) return known;
  const def = hit.src && game.skillDef?.(hit.src);
  return def?.element ?? def?.tags?.find(tag => elements.has(tag)) ?? "neutral";
}

function shouldConvert(game, hit) {
  if (!hit || !trustActive(game) || hitElement(game, hit) !== "neutral") return false;
  if (hit.physical || (hit.src && hit.src === game.basicAttack)) return true;
  const tags = hit.src && game.skillDef?.(hit.src)?.tags;
  return Boolean(tags?.includes("physical") || (tags?.includes("melee") && !tags.includes("magic")));
}

const isHolyHit = (game, hit) => hitElement(game, hit) === "holy";

// Convert before native elemental math. Some attacks reuse the same hit object
// for a whole sweep. Preserve its identity and restore it even on a failed hit.
const installed = new WeakSet();
export function installTrustElementHook(game) {
  if (installed.has(game) || typeof game.damageEnemy !== "function") return;
  const original = game.damageEnemy;
  game.damageEnemy = function (enemy, amount, hit, ...rest) {
    if (!shouldConvert(this, hit)) return original.call(this, enemy, amount, hit, ...rest);
    if (!Object.isExtensible(hit)) {
      return original.call(this, enemy, amount, { ...hit, elementOverride: "holy" }, ...rest);
    }
    const previous = hit.elementOverride;
    const own = Object.hasOwn(hit, "elementOverride");
    hit.elementOverride = "holy";
    try {
      return original.call(this, enemy, amount, hit, ...rest);
    } finally {
      if (own) hit.elementOverride = previous;
      else delete hit.elementOverride;
    }
  };
  installed.add(game);
}

function volleyClock(game) {
  const state = crusaderState(game).trust;
  if (!state.armament || state.armament.stage !== game.stageId || game.time < state.armament.start) {
    state.armament = { stage: game.stageId, start: game.time };
  }
  return state.armament;
}

function arrowDamage(game) {
  const base = (game.stats.atk ?? 0) * arm.atkRatio + (game.stats.matk ?? 0) * arm.matkRatio;
  return Math.max(1, base * (1 + (game.skillMod?.(TRUST_ID)?.dmg ?? 0)));
}

function launchArrow(game, native, target, damage, offset = 0) {
  const { x, y, facingX, facingY } = game.player;
  const dir = unit(target.x - x, target.y - y, facingX, facingY);
  const position = { x: x - dir.y * offset, y: y + dir.x * offset };
  const direction = unit(target.x - position.x, target.y - position.y, dir.x, dir.y);
  const reach = Math.max(arm.range, Math.hypot(target.x - x, target.y - y));
  native.spawnProjectile(game, {
    source: TRUST_ID, position, direction, speed: arm.speed,
    lifetime: Math.hypot(reach, offset) / arm.speed, radius: arm.radius,
    damageCoefficient: damage, pierce: Number.MAX_SAFE_INTEGER,
    sprite: "tex_pok3", tint: 0xffffff,
    hit: { elementOverride: "holy", part: ARROW_PART, knock: 0 },
    onVisualCreate: showSacredArrow
  });
}

// Normal attacks use the selected targets only. Each flurry strike has
// its own primary hit, even if the same boss receives every strike.
function fireBasicArrow(game, native, enemy, hit) {
  if (!hit.src || hit.src !== game.basicAttack || hit.final || hit.mochiDerived ||
      game.player.dead || game.state === "over" || !trustActive(game) || !hasArmament(game)) return;
  if (hit.crusaderFlurryPrimary) {
    launchArrow(game, native, enemy, arrowDamage(game));
    return;
  }
  if (hit.part && !hit.mochiDirect) return;
  const state = crusaderState(game).trust;
  const skill = game.weapons?.find(skill => skill.id === hit.src);
  const shot = skill?.shot;
  // Ranged projectiles can land after the next shot has already been picked.
  if (shot?.kind === "enemy" && skill.has?.("melee") && !skill.firedBow &&
      !(shot.all ?? [shot.e]).includes(enemy)) return;
  const previous = state.basicArrows;
  if (!previous || previous.shot !== shot || previous.time !== game.time || previous.stage !== game.stageId) {
    state.basicArrows = { shot, time: game.time, stage: game.stageId, targets: new WeakSet(), damage: arrowDamage(game) };
  }
  const batch = state.basicArrows;
  if (batch.targets.has(enemy)) return;
  batch.targets.add(enemy);
  // Lethal hits still fire along the original line and can pierce enemies behind it.
  launchArrow(game, native, enemy, batch.damage);
}

function fireVolley(game, native) {
  const { x, y } = game.player;
  const distance = e => (e.x - x) ** 2 + (e.y - y) ** 2;
  const targets = game.enemiesInRadius(x, y, arm.range)
    .filter(e => alive(e) && !(e.hiddenUntil > game.time) && distance(e) <= arm.range ** 2)
    .sort((a, b) => distance(a) - distance(b));
  if (!targets.length) return false;
  const damage = arrowDamage(game);
  for (let i = 0; i < arm.arrowCount; i++) {
    const offset = (i - (arm.arrowCount - 1) / 2) * arm.launchSpread;
    launchArrow(game, native, targets[i] ?? targets[0], damage, offset);
  }
  return true;
}

export function trustTick(game, native) {
  if (game.mochiVisualOnly) return;
  const state = crusaderState(game).trust;
  const active = trustActive(game);
  state.active = active;
  if (!active || game.player.dead || game.state === "over" || !hasArmament(game)) {
    state.armament = null;
    return;
  }
  const clock = volleyClock(game);
  if (game.time - clock.start + 1e-9 < arm.interval) return;
  // No targets: keep one volley ready. Never queue missed shots.
  if (fireVolley(game, native)) clock.start = game.time;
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
    if (hasArmament(game) && !hit.mochiFinalExact) {
      const base = game.hitElementMult(TRUST_ID, enemy.def.id);
      if (base > 0) mult *= Math.max(1, arm.holyFloor / base);
    }
  }

  if (enemy && talent(game, "crusaderDemonBane") && hit.part !== SMITE_PART) {
    const stacks = crusaderState(game).trust.baneMarks.get(enemy) ?? 0;
    if (stacks > 0) {
      const isBossOrElite = Boolean(enemy.elite || enemy.def?.boss);
      const bossMult = isBossOrElite
        ? (config.baneBossMult + talent(game, "crusaderBaneBoss"))
        : 1;
      const perStack = config.baneBonusPerStack + talent(game, "crusaderBaneStacks") * config.baneBonusPerRank;
      mult *= 1 + stacks * perStack * bossMult;
    }
  }

  return mult;
}

// 掛載於 hooks.hit：
// 1) 天使之擊（破邪印記疊層 -> 疊滿觸發天罰閃擊）
// 2) 天使之護（聖屬性傷害累積再生型聖光護盾，最高 25% 最大 HP）
export function trustOnHit(game, enemy, dmg, hit, native) {
  if (!enemy || !hit || !Number.isFinite(dmg) || dmg <= 0 || game.mochiVisualOnly) return;
  // Basic attacks of any element may launch Holy arrows. Only actual Holy
  // damage builds shields and marks.
  if (native) fireBasicArrow(game, native, enemy, hit);
  if (!isHolyHit(game, hit)) return;

  // B 路線：天使之護（累積再生型聖光護盾）
  if (talent(game, "crusaderDivineProtection")) {
    const maxHp = game.stats?.maxHp ?? 0;
    const cap = Math.round(maxHp * config.shieldCapRatio);
    if (cap > 0) {
      const state = crusaderState(game).trust;
      const gain = Math.max(1, Math.min(Math.round(maxHp * 0.025), Math.round(dmg * 0.08 + maxHp * 0.01)));
      state.holyShield = Math.min(cap, (state.holyShield ?? 0) + gain);
      showTrustShield(game, state, cap);
    }
  }

  // A 路線：天使之擊（破邪印記 -> 天罰閃擊）
  if (talent(game, "crusaderDemonBane") && hit.part !== SMITE_PART) {
    const marks = crusaderState(game).trust.baneMarks;
    if (!alive(enemy)) {
      marks.delete(enemy);
      return;
    }

    const nextStacks = (marks.get(enemy) ?? 0) + 1;

    if (nextStacks >= config.baneMaxStacks) {
      marks.delete(enemy);
      // const smiteDmg = Math.max(1, Math.round(dmg * config.smiteDamage));
      const smiteDmg = (game.stats.atk ?? 0) * config.baneAtkRatio + (game.stats.matk ?? 0) * config.baneMAtkRatio;
      showBaneSmite(game, enemy);
      const holyMult = game.hitElementMult(TRUST_ID, enemy.def.id);
      const style = elementalDamageNumberStyle("holy", holyMult);
      game.damageEnemy(
        enemy,
        smiteDmg,
        derivedHit({ src: TRUST_ID }, SMITE_PART, enemy.x, enemy.y, {
        elementOverride: "holy"
      })
      );
    } else {
      marks.set(enemy, nextStacks);
      showBaneMark(game, enemy, marks);
    }
  }
}

// 掛載於 hooks.hurt：天使之護（常駐減傷 + 信任期間額外減傷 + 聖光護盾優先吸收傷害）
export function trustHurt(game, damage, source) {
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
      showTrustShield(game, state, Math.round(game.stats.maxHp * config.shieldCapRatio), source, absorbed);
    }
  }

  return remaining;
}

export function registerTrust(native) {
  defineCrusaderSkill(native, {
    id: TRUST_ID, icon: "cr_trust", type: "buff",
    tags: ["buff", "holy"], cooldown: config.cooldown,
    deity: [native.deityHaste(arm.hastePerRank), native.deityDuration(arm.durationBase, arm.durationPerRank),
      deityText(native, TRUST_ID, () => ({
        count: arm.arrowCount, interval: arm.interval, atk: percent(arm.atkRatio), matk: percent(arm.matkRatio),
        floor: percent(arm.holyFloor)
      }))],
    describe: rank => rank === 1
      ? message(native, "skill.trust", { d: config.duration, n: percent(config.holyDamageBonus) })
      : message(native, "level.trust", { n: percent(config.holyDamagePerLevel) }),
    create: skillId => new native.BuffSkill(skillId, native.constant(config.cooldown), (game, level, skill) => {
      if (game.mochiVisualOnly) return false;
      const duration = config.duration * skill.dur(game);
      const bonus = config.holyDamageBonus + config.holyDamagePerLevel * (level - 1);
      game.player.cast();
      native.sound.play("ef_endure", 0.4);
      const state = crusaderState(game).trust;
      if (!trustActive(game)) state.armament = null;
      game.addBuff(buff, bonus, duration, skill.id);
      state.active = true;
      if (hasArmament(game)) volleyClock(game);
      showTrustCast(game);
      return true;
    })
  });
}

// 保留舊匯出名稱相容性
export const trustDemonBaneHit = trustOnHit;
export function trustHitElement(game, hit) {
  if (shouldConvert(game, hit)) hit.elementOverride = "holy";
}
