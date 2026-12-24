import { curveMochiProjectileReturn } from "../../../engine/projectile.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { captureNinjaSkillScene, installNinjaSkillSceneCleanup, isNinjaSkillSceneCurrent } from "../../mechanics/skill-lifecycle.js";

const huuma = CHUNIN_TALENT_BALANCE.huuma;
const huumaVisuals = new WeakMap();
const huumaSequences = ["spin_normal", "spin_phantom", "spin_formation", "rending_flight", "rending_formation"];
const huumaManifest = name => new URL(
  `../../../../assets/str/str_ninja_huuma/${name}/manifest.json`, import.meta.url
).href;
const visualError = error => console.warn("[huuma-visual]", error);

export function preloadHuumaVisuals(game, engine) {
  if ((game.classDef?.id !== "ninja" && game.classDef?.id !== "chunin" &&
      !game.weapons?.some(weapon => weapon.id === "huuma")) ||
      !engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  for (const name of huumaSequences) {
    void fx.preloadFrameSequence({ manifestUrl: huumaManifest(name) }).catch(visualError);
  }
}

function clearHuumaVisuals(game) {
  const effects = huumaVisuals.get(game);
  if (effects) for (const effect of [...effects]) effect.destroy();
  huumaVisuals.delete(game);
}

function trackHuumaVisual(game, effect, scene) {
  let effects = huumaVisuals.get(game);
  if (!effects) huumaVisuals.set(game, effects = new Set());
  effects.add(effect);
  const destroy = effect.destroy;
  effect.destroy = function() {
    effects.delete(effect);
    destroy.call(this);
  };
  const update = effect.update;
  effect.update = function(delta) {
    if (!isNinjaSkillSceneCurrent(game, scene)) return true;
    return update.call(this, delta);
  };
}

function addHuumaSequence(game, engine, name, { anchor, radius, referenceRadius, squash, zone, projectile, scene }) {
  const scale = radius / referenceRadius;
  const effect = engine.sharedFx(game).frameSequence({
    manifestUrl: huumaManifest(name), anchor, scale, zone, onError: visualError
  });
  if (!effect) return;
  const plane = effect.view;
  const parent = plane.parent;
  if (!parent) {
    effect.destroy();
    throw new Error("Missing Huuma effect layer");
  }
  const holder = new engine.constructors.Container();
  parent.addChildAt(holder, parent.getChildIndex(plane));
  holder.addChild(plane);
  effect.view = holder;
  const destroy = effect.destroy;
  effect.destroy = function() {
    destroy.call(this);
    holder.destroy({ children: true });
  };
  const update = effect.update;
  effect.update = function(delta) {
    if (projectile) {
      if (projectile.dead || projectile.view.destroyed) return true;
      effect.anchor.x = projectile.x;
      effect.anchor.y = projectile.y + 30;
      const height = projectile.h0 + projectile.hSlope * projectile.travel -
        game.heightAt(effect.anchor.x, effect.anchor.y);
      effect.lift = 30 + (Number.isFinite(height) ? Math.max(0, height) / game.world3d.spriteLift(1) : 0);
    }
    plane.scale.set(1, game.world3d.groundSquashAt(effect.anchor.x, effect.anchor.y) / squash);
    return update.call(this, delta);
  };
  trackHuumaVisual(game, effect, scene);
}

function showHuumaProjectile(game, engine, projectile, phantom = false) {
  if (game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  try {
    const scene = captureNinjaSkillScene(game, "huuma-visuals", clearHuumaVisuals);
    const options = {
      anchor: { x: projectile.x, y: projectile.y + 30 },
      radius: projectile.radius, referenceRadius: 28, squash: 0.86,
      zone: { expiresAt: Infinity }, projectile, scene
    };
    if (projectile.mochiCollisionProfile) addHuumaSequence(game, engine, "rending_flight", options);
    addHuumaSequence(game, engine, phantom ? "spin_phantom" : "spin_normal", options);
  } catch (error) {
    visualError(error);
  }
}

function showHuumaFormation(game, engine, origin, radius, duration, rending, stats) {
  if (game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  try {
    const scene = captureNinjaSkillScene(game, "huuma-visuals", clearHuumaVisuals);
    const zone = { expiresAt: game.time + duration };
    const options = { anchor: origin, radius, referenceRadius: 56, squash: 0.61, zone, scene };
    if (rending) addHuumaSequence(game, engine, "rending_formation", options);
    addHuumaSequence(game, engine, "spin_formation", options);
    const view = engine.tintedSpriteModel(stats.sprite, stats.spriteScale, false, 0xa8e9f4);
    view.alpha = 0.65;
    let disposed = false;
    const effect = {
      __mochiNinjaFx: true, view, anchor: { ...origin }, upright: true,
      destroy() {
        if (disposed) return;
        disposed = true;
        view.destroy({ children: true });
      },
      update(delta) {
        if (disposed || game.time >= zone.expiresAt) return true;
        view.rotation += stats.spin * delta / 1000;
        return false;
      }
    };
    game.addFx(effect);
    trackHuumaVisual(game, effect, scene);
  } catch (error) {
    visualError(error);
  }
}

function resolveRendingCollision(_game, { enemy, from, to, nativeRadius }) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1,
    ((enemy.x - from.x) * dx + (enemy.y - from.y) * dy) / lengthSquared));
  const distance = Math.hypot(enemy.x - (from.x + dx * t), enemy.y - (from.y + dy * t));
  const targetRadius = Math.max(0, enemy.def?.radius ?? 0) * 0.6;
  if (distance <= nativeRadius + targetRadius) return { damageMultiplier: 1 };
  if (distance <= nativeRadius * huuma.windRadiusRatio + targetRadius) {
    return { damageMultiplier: huuma.windDamageRatio };
  }
  return null;
}

const rendingCollisionProfile = Object.freeze({
  radiusMultiplier: huuma.windRadiusRatio,
  resolve: resolveRendingCollision
});

function applyNinjaCardModifiers(weapon, { area = false } = {}) {
  const nativeMod = weapon.mod;
  weapon.mod = function(game) {
    const mod = nativeMod.call(this, game);
    const damage = this.eff("devDamage");
    const cooldown = this.eff("devHaste");
    const areaBonus = area ? this.eff("devArea") : 0;
    const ext = game.stats.ext ?? {};
    return {
      ...mod,
      dmg: (1 + mod.dmg) * (1 + damage) - 1,
      cd: mod.cd + cooldown + Math.max(0, ext.ninja_chunin_huuma_return_haste ?? 0),
      area: mod.area + areaBonus
    };
  };
}

function copyProjectileHit(hit) {
  const copied = {};
  for (const [key, value] of Object.entries(hit ?? {})) {
    if (key !== "src" && key !== "afterHit" &&
        key !== "mochiProjectile" && key !== "mochiDamageCoefficient" &&
        key !== "mochiImpact") copied[key] = value;
  }
  return copied;
}

var huumaShurikenSkill = {
  schemaVersion: 1,
  id: "huuma",
  job: "ninja",
  legacyName: "Huuma Shuriken",
  name: { en: "Huuma Shuriken", "zh-TW": "投擲風魔飛鏢" },
  icon: "nj_huuma",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1
      ? "Huuma Shuriken flies straight out and returns. Cross Return adds a separately tracked curved phantom return; Rending Huuma extends the collision edge to 150% radius for 50% damage."
      : "+20% damage.",
    "zh-TW": (rank) => rank === 1
      ? "風魔手裏劍直線飛出後返回；交叉迴旋使幻影沿獨立曲線返回，裂空風魔則延伸碰撞範圍並降低外圈傷害。"
      : "傷害 +20%。",
    legacy: (rank) => rank === 1 ? "Shuriken gigante que va y vuelve atravesándolo todo." : "+20% daño."
  },
  requirements: { weapons: [] },
  classification: { registryType: "projectile", tags: ["projectile", "pierce", "return", "physical", "neutral"] },
  stats: {
    cooldown: 8,
    damage: 39,
    damagePerRank: 0.2,
    count: 1,
    speed: 380,
    aim: "spread",
    pierce: 99,
    returns: true,
    spin: 14,
    radius: 28,
    life: 1.8,
    sprite: "tex_huuma",
    spriteScale: 2.4
  },
  upgrades: [
    // Keep legacy effect keys for saved upgrades; native projectile aspects provide these picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devArea", name: { en: "Area", "zh-TW": "範圍" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "projectileCount", name: { en: "Projectile Count", "zh-TW": "投射物數量" }, base: 0, step: 1, byRarity: [1, 1, 1, 1, 1], fmt: "n", when: () => false }
  ],
  deity: {
    name: { en: "Rending Huuma", "zh-TW": "裂空風魔" },
    damage: 0.15,
    count: 1,
    pierceBase: 0.1,
    pierceEvery: 1,
    windRadiusRatio: huuma.windRadiusRatio,
    windDamageRatio: huuma.windDamageRatio,
    description: {
      en: "The inner blade deals full damage. Its cutting wind reaches 150% of the normal collision radius and deals 50% damage outside the inner area. Area modifiers scale both radii.",
      "zh-TW": "內圈刀刃造成完整傷害；外圈破空風刃延伸至正常碰撞半徑的150%，造成50%傷害。範圍修正會同步影響內外圈。"
    },
    texts: ["legacy", "legacy", "legacy", {
      en: () => `Rending Huuma: outer collision radius ${Math.round(huuma.windRadiusRatio * 100)}% of normal, dealing ${Math.round(huuma.windDamageRatio * 100)}% damage.`,
      "zh-TW": () => `裂空風魔：外圈碰撞半徑為正常範圍的${Math.round(huuma.windRadiusRatio * 100)}%，造成${Math.round(huuma.windDamageRatio * 100)}%傷害。`
    }],
    effects: (helpers, c2) => [
      helpers.damage(c2.damage),
      helpers.count("proyectil"),
      helpers.area(0.1, 0.02),
      {
        text: () => `Rending Huuma: outer collision radius ${Math.round(c2.windRadiusRatio * 100)}% of normal, dealing ${Math.round(c2.windDamageRatio * 100)}% damage.`,
        mod: () => {}
      }
    ]
  },
  registryMetadata: { cast: ["single", "neutral"] },
  behavior(id, engine, definition) {
    const stats2 = definition.stats;
    const deity = definition.deity;
    let weapon;
    weapon = new engine.ProjectileSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      count: rank => stats2.count + Math.max(0, Math.floor(weapon.eff("projectileCount"))),
      speed: stats2.speed,
      aim: stats2.aim,
      pierce: engine.constant(stats2.pierce),
      returns: stats2.returns,
      spin: stats2.spin,
      radius: stats2.radius,
      life: stats2.life,
      view: () => engine.tintedSpriteModel(stats2.sprite, stats2.spriteScale),
      sound: "nj_throw",
      hit: () => ({ hitFx: engine.hitEffect }),
      mochiProjectileCreate(game, { projectile }) {
        if (projectile.mochiCollisionProfile && projectile.view) {
          projectile.view.tint = 0xffdca8;
        }
        showHuumaProjectile(game, engine, projectile);
      },
      mochiProjectileCollisionProfile(game) {
        return game.runItems.deityLevel(id) > 0 ? rendingCollisionProfile : null;
      },
      mochiProjectileTurnaround(game, { projectile }) {
        const ext = game.stats.ext ?? {};
        const deityActive = game.runItems.deityLevel(id) > 0;
        const crossReturn = ext.ninja_chunin_cross_return_final > 0;
        const phantomFormation = ext.ninja_chunin_phantom_huuma_final > 0;
        if (!deityActive && !crossReturn && !phantomFormation) return;
        projectile.hit = new Set();
        const origin = { x: projectile.x, y: projectile.y + 30 };
        const dx = game.player.x - origin.x, dy = game.player.y - origin.y;
        const distance = Math.hypot(dx, dy);
        const hasReturn = distance > 0;
        const direction = hasReturn ? { x: dx / distance, y: dy / distance } : null;
        const hit = copyProjectileHit(projectile.hitOpts);
        const speed = Math.hypot(projectile.vx, projectile.vy) || stats2.speed;
        const outboundDamage = projectile.damage;
        const returnDamage = outboundDamage *
          (1 + Math.max(0, ext.ninja_chunin_huuma_return_damage ?? 0));
        if (phantomFormation) {
          const duration = huuma.phantomDuration +
            Math.max(0, ext.ninja_chunin_huuma_phantom_duration ?? 0);
          const radius = (huuma.phantomRadiusMeters +
            Math.max(0, ext.ninja_chunin_huuma_phantom_radius ?? 0)) *
            engine.unitsPerMeter * game.stats.areaMult * (1 + weapon.mod(game).area);
          const damage = outboundDamage *
            (huuma.phantomDamageRatio +
              Math.max(0, ext.ninja_chunin_huuma_phantom_damage ?? 0));
          const ticks = Math.floor(duration / huuma.phantomInterval);
          const phantomRadius = deityActive ? radius * deity.windRadiusRatio : radius;
          showHuumaFormation(game, engine, origin, radius, duration,
            !!projectile.mochiCollisionProfile, stats2);
          for (let tick = 1; tick <= ticks; tick++) {
            game.schedule(tick * huuma.phantomInterval, () => {
              if (game.state === "over") return;
              for (const enemy of game.enemiesInRadius(origin.x, origin.y, phantomRadius)) {
                if (enemy.dead || enemy.removed || enemy.hp <= 0 ||
                    enemy.hiddenUntil > game.time) continue;
                const distance = Math.hypot(enemy.x - origin.x, enemy.y - origin.y);
                if (deityActive && distance > radius * deity.windRadiusRatio) continue;
                const damageMultiplier = deityActive && distance > radius
                  ? deity.windDamageRatio
                  : 1;
                game.damageEnemy(enemy, damage * damageMultiplier, {
                  ...hit, src: id, part: "Phantom Huuma",
                  fromX: origin.x, fromY: origin.y
                });
              }
            });
          }
        }
        if (!hasReturn) return;
        if (crossReturn) {
          const side = projectile.vx >= 0 ? 1 : -1;
          curveMochiProjectileReturn(projectile, game, {
            angleOffset: side * huuma.returnCurveAngle,
            duration: huuma.returnCurveDuration
          });
          engine.spawnProjectile(game, {
            position: origin, direction, speed,
            damageCoefficient: returnDamage * huuma.returnPhantomDamageRatio,
            sprite: stats2.sprite, source: id, pierce: stats2.pierce,
            lifetime: stats2.life, radius: projectile.radius, tint: 0xa8e9f4, alpha: 0.65,
            scale: stats2.spriteScale, spin: stats2.spin,
            orient: stats2.orient ?? 0, hit, returns: true, returning: true,
            onVisualCreate: phantom => showHuumaProjectile(game, engine, phantom, true),
            ...(projectile.mochiCollisionProfile
              ? { collisionProfile: projectile.mochiCollisionProfile }
              : {}),
            returnCurve: {
              angleOffset: -side * huuma.returnCurveAngle,
              duration: huuma.returnCurveDuration
            }
          });
        }
        projectile.damage = returnDamage;
      }
    });
    applyNinjaCardModifiers(weapon, { area: true });
    installNinjaSkillSceneCleanup(weapon, clearHuumaVisuals);
    return weapon;
  }
};

export { huumaShurikenSkill };
