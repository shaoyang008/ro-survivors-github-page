import { ninjaMarkConfig, applyNinjaConductionMark } from "../mechanics/elemental-marks.js";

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
  normalFirstBounceDamageRatio: 0.75,
  normalBounceDamageStep: 0.15,
  normalMinBounceDamageRatio: 0.45,
  deityFirstBounceDamageRatio: 0.85,
  deityBounceDamageStep: 0.10,
  deityMinBounceDamageRatio: 0.65,
  baseRadius: 150,
  rankBounceEvery: 2,
  maxBounces: 10,
  maxTotalHitsPerCast: 12,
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
function findGaleRicochetTarget(game, position, hitSet, radius, allowRepeat, previousTarget) {
  const eligible = game.enemies.filter((enemy) => enemy && enemy !== previousTarget && !enemy.dead && !enemy.removed && !(enemy.hiddenUntil > game.time) && Math.hypot(enemy.x - position.x, enemy.y - position.y) <= radius);
  if (!eligible.length) return null;
  const unhit = eligible.filter((enemy) => !hitSet.has(enemy));
  const poolInput = unhit.length ? unhit : allowRepeat ? eligible : [];
  if (!poolInput.length) return null;
  const unmarked = poolInput.filter((enemy) => !(enemy.ninjaConductionMarkUntil > game.time));
  const pool = unmarked.length ? unmarked : poolInput;
  pool.sort((a, b) => Math.hypot(a.x - position.x, a.y - position.y) - Math.hypot(b.x - position.x, b.y - position.y));
  return pool[0] ?? null;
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
      const enemy = findGaleRicochetTarget(
        game,
        chainStart,
        hitSet,
        radius,
        deityRank > 0,
        lastTarget
      );
      if (!enemy) {
        terminated = true;
        return;
      }
      hitSet.add(enemy);
      session.chainHitCount++;
      const ratio = deityRank > 0
        ? deityChainDamageRatio(bounce)
        : normalChainDamageRatio(bounce);
      game.damageEnemy(enemy, primaryCoefficient * ratio, {
        src: weapon.id,
        part: deityRank > 0 ? "Gale Ricochet" : "Wind Blade Chain",
        power: weapon.power(game),
        fromX: chainStart.x,
        fromY: chainStart.y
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
  let session = sessions.get(game);
  if (!session || session.castIdentity !== castIdentity) {
    session = {
      castIdentity,
      scheduled: false,
      primaryHitCount: 0,
      chainHitCount: 0,
      primaryHits: [],
      hitSet: new Set()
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
    en: () => `Strike targets with wind magic and chain to nearby enemies (up to ${galeRicochetConfig.maxTotalHitsPerCast} total hits per cast).`,
    "zh-TW": () => `以風屬性魔法攻擊目標並連鎖至附近敵人（每次施放最多${galeRicochetConfig.maxTotalHitsPerCast}次命中）。`,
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
      en: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} additional hits, up to ${galeRicochetConfig.maxTotalHitsPerCast} total hits per cast; prioritizes unhit enemies, then repeats hits only when none remain (never the immediately previous target); damage starts at 85% and drops 10% per bounce to a 65% minimum; search radius ${Math.round(galeRicochetRadius(rank))}.`,
      "zh-TW": (rank) => `颶風彈射：額外${galeRicochetBounceCount(rank)}次命中，每次施放最多${galeRicochetConfig.maxTotalHitsPerCast}次命中；優先命中尚未受擊的敵人，無可用目標時才允許重複命中（不可立即重複前一目標）；傷害從85%開始，每次彈射遞減10%，最低65%；搜索半徑${Math.round(galeRicochetRadius(rank))}。`
    }],
    description: {
      en: "Gale Ricochet chains Wind Blade hits with a shared per-cast hit cap, prioritizing unhit targets and repeating hits only after none remain.",
      "zh-TW": "颶風彈射讓風刃連鎖命中，共用每次施放的命中上限，優先尚未受擊的敵人，沒有剩餘目標時才允許重複命中。"
    },
    galeRicochet: galeRicochetConfig,
    effects: () => [{
      text: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} bounces, up to ${galeRicochetConfig.maxTotalHitsPerCast} total hits per cast, 85%→65% damage, unhit targets first, ${Math.round(galeRicochetRadius(rank))}-unit radius.`,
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
        afterHit: (game, target, resolvedDamage) => {
          if (!target || !Number.isFinite(resolvedDamage) || resolvedDamage <= 0) return;
          const castIdentity = Number.isInteger(weapon.casts)
            ? weapon.casts
            : Math.floor(game.time / galeRicochetConfig.reservationWindow);
          const session = createGaleRicochetSession(game, ricochetSessions, castIdentity);
          session.primaryHitCount++;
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
    return weapon;
  }
};

export { windBladeSkill };
