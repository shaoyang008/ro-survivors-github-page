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
  firstBounceDamageRatio: 0.8,
  bounceDamageStep: 0.2,
  minBounceDamageRatio: 0.4,
  baseRadius: 150,
  rankBounceEvery: 2,
  maxBounces: 10,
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
function galeRicochetDamageRatio(bounceIndex) {
  if (!Number.isInteger(bounceIndex) || bounceIndex < 0) return 0;
  return Math.max(
    galeRicochetConfig.minBounceDamageRatio,
    galeRicochetConfig.firstBounceDamageRatio - galeRicochetConfig.bounceDamageStep * bounceIndex
  );
}
function galeRicochetRadius(deityRank) {
  if (!Number.isInteger(deityRank) || deityRank <= 0) return 0;
  return galeRicochetConfig.baseRadius * (1 + galeRicochetConfig.rankRadiusStep * (deityRank - 1));
}
function findGaleRicochetTarget(game, position, hitSet, radius) {
  const eligible = game.enemies.filter((enemy) => enemy && !enemy.dead && !enemy.removed && !(enemy.hiddenUntil > game.time) && !hitSet.has(enemy) && Math.hypot(enemy.x - position.x, enemy.y - position.y) <= radius);
  if (!eligible.length) return null;
  const unmarked = eligible.filter((enemy) => !(enemy.ninjaConductionMarkUntil > game.time));
  const pool = unmarked.length ? unmarked : eligible;
  pool.sort((a, b) => Math.hypot(a.x - position.x, a.y - position.y) - Math.hypot(b.x - position.x, b.y - position.y));
  return pool[0] ?? null;
}
function runGaleRicochetChain(game, engine, weapon, options) {
  const {
    start,
    hitSet,
    bounces,
    radius,
    primaryCoefficient
  } = options;
  let previous = { x: start.x, y: start.y };
  const scheduledPositions = [{ x: start.x, y: start.y }];
  let terminated = false;
  for (let bounce = 0; bounce < bounces; bounce++) {
    game.schedule(bounce * galeRicochetConfig.bounceInterval, () => {
      if (terminated) return;
      const chainStart = scheduledPositions[scheduledPositions.length - 1];
      const enemy = findGaleRicochetTarget(game, chainStart, hitSet, radius);
      if (!enemy) {
        terminated = true;
        return;
      }
      hitSet.add(enemy);
      game.damageEnemy(enemy, primaryCoefficient * galeRicochetDamageRatio(bounce), {
        src: weapon.id,
        part: "Gale Ricochet",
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
    });
  }
  return hitSet;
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
    en: () => "Strike selected targets with wind magic.",
    "zh-TW": () => "以風屬性魔法攻擊選定目標。",
    legacy: () => "Golpea los objetivos seleccionados con magia de viento."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["ranged_strike", "multi", "magic", "wind"]
  },
  stats: {
    referenceCooldown: 1.8,
    cooldown: 1.8,
    damage: 60,
    count: 1,
    range: 480,
    clusterRange: 90,
    delay: 0.1,
    effectScale: 0.8,
    conductionMark: ninjaMarkConfig.conduction
  },
  upgrades: [],
  deity: {
    name: { en: "Gale Ricochet", "zh-TW": "颶風彈射" },
    texts: [{
      en: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} additional hits; damage starts at 80% of the primary strike basis and drops 20% per bounce to a 40% minimum; search radius ${Math.round(galeRicochetRadius(rank))}.`,
      "zh-TW": (rank) => `Gale Ricochet：額外 ${galeRicochetBounceCount(rank)} 次命中；傷害從主要打擊基礎傷害的 80% 開始，每次彈射遞減 20%，最低 40%；搜索半徑 ${Math.round(galeRicochetRadius(rank))}。`
    }],
    description: {
      en: "Gale Ricochet chains Wind Blade hits through nearby enemies.",
      "zh-TW": "Gale Ricochet 讓風刃在附近敵人間連鎖命中。"
    },
    galeRicochet: galeRicochetConfig,
    effects: () => [{
      text: (rank) => `Gale Ricochet: ${galeRicochetBounceCount(rank)} bounces, 80%→40% damage, ${Math.round(galeRicochetRadius(rank))}-unit radius.`,
      mod: () => {
      }
    }]
  },
  registryMetadata: { cast: ["single", "wind"] },
  behavior(id, engine, { stats: stats2, deity }) {
    const ricochetSessions = /* @__PURE__ */ new WeakMap();
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.constant(stats2.damage),
      count: engine.constant(stats2.count),
      target: "cluster",
      bossFirst: true,
      clusterR: () => stats2.clusterRange,
      range: stats2.range,
      delay: stats2.delay,
      onStrike: (game, _x2, _y2, _radius, target) => {
        applyNinjaConductionMark(
          game,
          target,
          (subject, talentId) => engine.talentValue(subject, talentId)
        );
        const deityRank = game.runItems.deityLevel(id);
        if (deityRank <= 0 || !target) return;
        let session = ricochetSessions.get(game);
        const castIdentity = Number.isInteger(weapon.casts) ? weapon.casts : Math.floor(game.time / galeRicochetConfig.reservationWindow);
        if (!session || session.castIdentity !== castIdentity || game.time - session.startedAt > galeRicochetConfig.reservationWindow) {
          session = {
            castIdentity,
            startedAt: game.time,
            scheduled: false,
            reserved: /* @__PURE__ */ new Set(),
            hitSet: /* @__PURE__ */ new Set()
          };
          ricochetSessions.set(game, session);
        }
        session.reserved.add(target);
        session.hitSet.add(target);
        if (session.scheduled) return;
        session.scheduled = true;
        game.schedule(galeRicochetConfig.reservationWindow, () => {
          const modifiers = weapon.mod(game);
          const primaryCoefficient = weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg);
          const bounces = galeRicochetBounceCount(deityRank);
          const radius = galeRicochetRadius(deityRank);
          for (const primary of [...session.reserved]) {
            runGaleRicochetChain(game, engine, weapon, {
              start: { x: primary.x, y: primary.y },
              hitSet: session.hitSet,
              bounces,
              radius,
              primaryCoefficient
            });
          }
        });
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
