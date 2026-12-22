import { ninjaMarkConfig, applyNinjaConductionMark } from "../../mechanics/elemental-marks.js";

var WIND_BLADE_VISUAL_CONFIG = Object.freeze({
  textureUrl: "assets/fxtex/tex_huujin.png",
  tint: "#7CFF4F",
  rotationsPerSecond: 5,
  flightSpeed: 1200,
  afterimages: 10,
  afterimageSpacingSeconds: 0.055,
  arrivalFadeSeconds: 0.15,
  scale: 1
});
function previewWindBlade(game, engine, start, end) {
  if (!engine.sharedFxAvailable?.()) return null;
  return engine.sharedFx(game).projectile({
    texture: WIND_BLADE_VISUAL_CONFIG.textureUrl,
    tint: WIND_BLADE_VISUAL_CONFIG.tint,
    start,
    end,
    speed: WIND_BLADE_VISUAL_CONFIG.flightSpeed,
    rotation: WIND_BLADE_VISUAL_CONFIG.rotationsPerSecond,
    afterimages: WIND_BLADE_VISUAL_CONFIG.afterimages,
    afterimageSpacing: WIND_BLADE_VISUAL_CONFIG.afterimageSpacingSeconds,
    arrivalFade: WIND_BLADE_VISUAL_CONFIG.arrivalFadeSeconds,
    scale: WIND_BLADE_VISUAL_CONFIG.scale,
    onError: (error) => console.warn("[wind-blade-visual]", error)
  });
}
var galeRicochetConfig = Object.freeze({
  baseBounces: 4,
  normalFirstBounceDamageRatio: 0.80,
  normalBounceDamageStep: 0.20,
  normalMinBounceDamageRatio: 0.40,
  deityFirstBounceDamageRatio: 0.80,
  deityBounceDamageStep: 0.20,
  deityMinBounceDamageRatio: 0.60,
  baseRadius: 150,
  rankBounceEvery: 2,
  maxBounces: 10,
  maxTotalHitsPerCast: 12,
  maxSingleTargetHitsPerCast: 5,
  rankRadiusStep: 0.05,
  bounceInterval: 0.08,
  reservationWindow: 0.08
});
function galeRicochetBounceCount(deityRank) {
  if (!Number.isInteger(deityRank) || deityRank <= 0) return 0;
  return Math.min(
    galeRicochetConfig.maxBounces,
    galeRicochetConfig.baseBounces + Math.floor((deityRank - 1) / galeRicochetConfig.rankBounceEvery)
  );
}
function normalChainDamageRatio(bounceIndex) {
  if (!Number.isInteger(bounceIndex) || bounceIndex < 0) return 0;
  return Math.max(
    galeRicochetConfig.normalMinBounceDamageRatio,
    galeRicochetConfig.normalFirstBounceDamageRatio - galeRicochetConfig.normalBounceDamageStep * bounceIndex
  );
}
function deityChainDamageRatio(bounceIndex) {
  if (!Number.isInteger(bounceIndex) || bounceIndex < 0) return 0;
  return Math.max(
    galeRicochetConfig.deityMinBounceDamageRatio,
    galeRicochetConfig.deityFirstBounceDamageRatio - galeRicochetConfig.deityBounceDamageStep * bounceIndex
  );
}
function galeRicochetRadius(deityRank) {
  if (!Number.isInteger(deityRank) || deityRank <= 0) return 0;
  return galeRicochetConfig.baseRadius * (1 + galeRicochetConfig.rankRadiusStep * (deityRank - 1));
}
function findGaleRicochetTarget(game, position, hitSet, hitCounts, radius, allowRepeat, previousTarget) {
  let eligibleCount = 0, lone = null, best = null, bestPriority = -1, bestDistance = Infinity;
  for (const enemy of game.enemies) {
    if (!enemy || enemy.dead || enemy.removed || enemy.hiddenUntil > game.time) continue;
    const distance = Math.hypot(enemy.x - position.x, enemy.y - position.y);
    if (!(distance <= radius)) continue;
    eligibleCount++;
    lone = enemy;
    if (enemy === previousTarget) continue;
    const unhit = !hitSet.has(enemy);
    if (!unhit && !allowRepeat) continue;
    const priority = (unhit ? 2 : 0) + (enemy.ninjaConductionMarkUntil > game.time ? 0 : 1);
    if (priority > bestPriority || (priority === bestPriority && distance < bestDistance)) {
      best = enemy;
      bestPriority = priority;
      bestDistance = distance;
    }
  }
  if (allowRepeat && eligibleCount === 1) {
    return (hitCounts.get(lone) ?? 0) < galeRicochetConfig.maxSingleTargetHitsPerCast
      ? { enemy: lone, single: true } : null;
  }
  return best ? { enemy: best, single: false } : null;
}
function recordWindBladeCooldownHit(game, weapon, session, enemy) {
  if (!session.cooldownTargets || session.cooldownTargets.has(enemy)) return;
  session.cooldownTargets.add(enemy);
  if (session.cooldownTargets.size <= 1 || session.cooldownTargets.size > 6 ||
      weapon.casts !== session.cooldownCast || !Number.isFinite(weapon.timer)) return;
  weapon.timer = Math.max(0, weapon.timer - 0.1);
}
function runGaleRicochetChain(game, engine, weapon, options) {
  const {
    start,
    previousTarget,
    hitSet,
    bounces,
    radius,
    primaryCoefficient,
    deityRank,
    session
  } = options;
  let lastTarget = previousTarget;
  let lastRatio = 1;
  const scheduledPositions = [{ x: start.x, y: start.y }];
  let terminated = false;
  for (let bounce = 0; bounce < bounces; bounce++) {
    game.schedule(bounce * galeRicochetConfig.bounceInterval, () => {
      if (terminated) return;
      if (session.primaryHitCount + session.chainHitCount >= galeRicochetConfig.maxTotalHitsPerCast) {
        terminated = true;
        return;
      }
      const chainStart = scheduledPositions[scheduledPositions.length - 1];
      const target = findGaleRicochetTarget(
        game,
        chainStart,
        hitSet,
        session.hitCounts,
        radius,
        deityRank > 0,
        lastTarget
      );
      if (!target) {
        terminated = true;
        return;
      }
      const { enemy, single } = target;
      hitSet.add(enemy);
      session.hitCounts.set(enemy, (session.hitCounts.get(enemy) ?? 0) + 1);
      session.chainHitCount++;
      const ratio = Math.min(lastRatio, deityRank > 0 && !single
        ? deityChainDamageRatio(bounce)
        : normalChainDamageRatio(bounce));
      lastRatio = ratio;
      game.damageEnemy(enemy, primaryCoefficient * ratio, {
        src: weapon.id,
        part: deityRank > 0 ? "Gale Ricochet" : "Wind Blade Chain",
        power: weapon.power(game),
        fromX: chainStart.x,
        fromY: chainStart.y,
        afterHit: (run, target, damage) => {
          if (damage > 0) recordWindBladeCooldownHit(run, weapon, session, target);
        }
      });
      applyNinjaConductionMark(
        game,
        enemy,
        (subject, talentId) => engine.talentValue(subject, talentId)
      );
      previewWindBlade(game, engine, chainStart, { x: enemy.x, y: enemy.y });
      scheduledPositions.push({ x: enemy.x, y: enemy.y });
      lastTarget = enemy;
    });
  }
  return hitSet;
}
function createGaleRicochetSession(game, sessions, castIdentity) {
  if (typeof castIdentity === "object" && castIdentity !== null) {
    if (!castIdentity.session) {
      castIdentity.session = {
        castIdentity, scheduled: false, primaryHitCount: 0, chainHitCount: 0,
        primaryHits: [], hitSet: new Set(), hitCounts: new Map(),
        cooldownTargets: new Set(), cooldownCast: castIdentity.cooldownCast
      };
    }
    return castIdentity.session;
  }
  let session = sessions.get(game);
  if (!session || session.castIdentity !== castIdentity) {
    session = {
      castIdentity,
      scheduled: false,
      primaryHitCount: 0,
      chainHitCount: 0,
      primaryHits: [],
      hitSet: new Set(),
      hitCounts: new Map()
    };
    sessions.set(game, session);
  }
  return session;
}
var windBladeSkill = {
  schemaVersion: 1,
  id: "wind_blade",
  job: "ninja",
  legacyName: "Wind Blade",
  name: { en: "Wind Blade", "zh-TW": "風刃" },
  localization: { mode: "authored" },
  icon: "nj_huujin",
  maxLevel: 8,
  description: {
    en: () => `Strike targets with wind magic and chain to nearby enemies. Chain damage is 80%, 60%, then 40% (up to ${galeRicochetConfig.maxTotalHitsPerCast} total hits per cast).`,
    "zh-TW": () => `以風屬性魔法攻擊目標並連鎖至附近敵人。連鎖傷害依序為80%、60%、之後40%（每次施放最多${galeRicochetConfig.maxTotalHitsPerCast}次命中）。`,
    legacy: () => "Golpea los objetivos seleccionados con magia de viento."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "wind"]
  },
  stats: {
    cooldown: 4,
    sound: "nj_wind_blade",
    damage: 60,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    effectScale: 0.8,
    conductionMark: ninjaMarkConfig.conduction
  },
  upgrades: [
    {
      key: "chain_targets",
      name: { en: "Chain targets", "zh-TW": "連鎖目標" },
      base: 0,
      step: 1,
      byRarity: [1, 1, 1, 1, 1],
      fmt: "n"
    }
  ],
  deity: {
    name: { en: "Gale Ricochet", "zh-TW": "颶風彈射" },
    texts: [{
      en: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} additional hits, up to ${galeRicochetConfig.maxTotalHitsPerCast} per cast; prioritizes unhit enemies, then alternates targets. Chain damage is 80%, then 60%. With no other target in range, the current target can be hit again, damage falls to 40%, and that target is limited to ${galeRicochetConfig.maxSingleTargetHitsPerCast} hits per cast. Search radius ${Math.round(galeRicochetRadius(rank))}.`,
      "zh-TW": (rank) => `颶風彈射：額外${galeRicochetBounceCount(rank)}次命中，每次施放最多${galeRicochetConfig.maxTotalHitsPerCast}次；優先命中尚未受擊的敵人，之後交替命中。連鎖傷害依序為80%、之後60%。範圍內沒有其他目標時可連續命中同一目標，傷害降至40%，該目標每次施放最多受擊${galeRicochetConfig.maxSingleTargetHitsPerCast}次。搜索半徑${Math.round(galeRicochetRadius(rank))}。`
    }],
    description: {
      en: "Gale Ricochet prioritizes unhit enemies and can repeatedly hit a lone target, up to five times per cast.",
      "zh-TW": "颶風彈射優先命中尚未受擊的敵人；範圍內只剩單一目標時可連續命中，每次施放最多對其命中五次。"
    },
    galeRicochet: galeRicochetConfig,
    effects: () => [{
      text: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} bounces, up to ${galeRicochetConfig.maxTotalHitsPerCast} total hits per cast, 80%→60% damage. A lone target can be hit up to ${galeRicochetConfig.maxSingleTargetHitsPerCast} times, with damage falling to 40%. Radius: ${Math.round(galeRicochetRadius(rank))}.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "wind"] },
  behavior(id, engine, { stats: stats2 }) {
    const ricochetSessions = /* @__PURE__ */ new WeakMap();
    const pendingPrimaryHits = /* @__PURE__ */ new WeakMap();
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      sound: stats2.sound,
      hit: () => ({
        afterHit: (game, target, resolvedDamage, hit) => {
          if (!target || !Number.isFinite(resolvedDamage) || resolvedDamage <= 0) return;
          const castIdentity = hit?.ninjaWindBladeCast ?? (Number.isInteger(weapon.casts)
            ? weapon.casts
            : Math.floor(game.time / galeRicochetConfig.reservationWindow));
          if (typeof castIdentity === "object" && castIdentity.cooldownCast === undefined) {
            castIdentity.cooldownCast = weapon.casts;
          }
          const session = createGaleRicochetSession(game, ricochetSessions, castIdentity);
          recordWindBladeCooldownHit(game, weapon, session, target);
          session.primaryHitCount++;
          session.hitCounts.set(target, (session.hitCounts.get(target) ?? 0) + 1);
          const primaryHit = {
            enemy: target,
            position: { x: target.x, y: target.y },
            positionCaptured: false
          };
          session.primaryHits.push(primaryHit);
          session.hitSet.add(target);
          const pending = pendingPrimaryHits.get(game) ?? [];
          pending.push(primaryHit);
          pendingPrimaryHits.set(game, pending);
          if (session.scheduled) return;
          session.scheduled = true;
          const deityRank = game.runItems.deityLevel(id);
          game.schedule(galeRicochetConfig.reservationWindow, () => {
            const modifiers = weapon.mod(game);
            const primaryCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
            const masteryRank = engine.talentValue(game, "windBladeChainTargets");
            const effectValue = Number(weapon.eff?.("chain_targets"));
            const storedValue = Number(weapon.effUp?.chain_targets);
            const cardChainBonus = Math.max(
              0,
              Math.floor(Math.max(
                Number.isFinite(effectValue) ? effectValue : 0,
                Number.isFinite(storedValue) ? storedValue : 0
              ))
            );
            const talentTargetBonus = Math.max(0, Math.min(2, Math.floor(masteryRank)));
            const normalBounces = talentTargetBonus + cardChainBonus;
            const deityBounces = deityRank > 0 ? galeRicochetBounceCount(deityRank) : 0;
            const requestedBounces = normalBounces + deityBounces;
            const bounces = Math.min(
              requestedBounces,
              Math.max(0, galeRicochetConfig.maxTotalHitsPerCast - session.primaryHitCount)
            );
            const radius = deityRank > 0 ? galeRicochetRadius(deityRank) : galeRicochetConfig.baseRadius;
            const primary = session.primaryHits[session.primaryHits.length - 1];
            if (!primary || bounces <= 0) return;
            runGaleRicochetChain(game, engine, weapon, {
              start: primary.position,
              previousTarget: primary.enemy,
              hitSet: session.hitSet,
              bounces,
              radius,
              primaryCoefficient,
              deityRank,
              session
            });
          });
        }
      }),
      onStrike: (game, strikeX, strikeY, _radius, target) => {
        applyNinjaConductionMark(
          game,
          target,
          (subject, talentId) => engine.talentValue(subject, talentId)
        );
        if (!target) return;
        const pending = pendingPrimaryHits.get(game);
        if (!pending) return;
        for (let index = pending.length - 1; index >= 0; index--) {
          const primaryHit = pending[index];
          if (primaryHit.enemy !== target || primaryHit.positionCaptured) continue;
          primaryHit.position = { x: strikeX, y: strikeY };
          primaryHit.positionCaptured = true;
          pending.splice(index, 1);
          if (!pending.length) pendingPrimaryHits.delete(game);
          break;
        }
      },
      fxOnHit: true,
      fx: (game, x, y) => {
        const start = { x: game.player.x, y: game.player.y };
        const end = { x, y };
        previewWindBlade(game, engine, start, end);
        return null;
      }
    });
    const nativeMod = weapon.mod;
    weapon.mod = function(game) {
      const mod = nativeMod.call(this, game);
      if (!game.stats?.ext?.ninja_learn_wind_blade) return mod;
      return { ...mod, hit: { ...mod.hit, ninjaWindBladeCast: {} } };
    };
    return weapon;
  }
};

export { windBladeSkill };
