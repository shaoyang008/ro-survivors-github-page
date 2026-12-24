import { castConfiguredMirrorImage } from "../../../../standalone-mirror-image.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { captureNinjaSkillScene, installNinjaSkillSceneCleanup, isNinjaSkillSceneCurrent } from "../../mechanics/skill-lifecycle.js";

const cloneScenes = new WeakMap();
const cloneVisualAssets = new WeakMap();
const daggerReferences = new WeakMap();
const cloneVisualNames = ["summon_back", "summon_front", "dismiss_back", "dismiss_front"];
const cloneManifest = name => new URL(
  `../../../../assets/str/str_ninja_mirror_image/${name}/manifest.json`, import.meta.url
).href;

export function preloadMirrorImageVisuals(game, engine) {
  if (game.classDef?.id !== "ninja" && game.classDef?.id !== "chunin" &&
      !game.weapons?.some(weapon => weapon.id === "illusionary_clone")) return;
  loadMirrorImageVisuals(game, engine);
}

function loadMirrorImageVisuals(game, engine) {
  if (!engine.sharedFxAvailable?.() || cloneVisualAssets.has(game)) return;
  const ready = new Set();
  cloneVisualAssets.set(game, ready);
  const fx = engine.sharedFx(game);
  for (const name of cloneVisualNames) {
    void fx.preloadFrameSequence({ manifestUrl: cloneManifest(name) })
      .then(() => ready.add(name))
      .catch(error => console.warn(`[mirror-image-${name}]`, error));
  }
}

function clearMirrorImageScene(game) {
  const state = cloneScenes.get(game);
  if (!state) return;
  for (const decoy of [...state.clones.keys()]) decoy.dispose();
  for (const effect of [...state.effects]) effect.destroy();
  cloneScenes.delete(game);
}

function playCloneVisual(game, engine, state, clone, decoy, phase) {
  const names = [`${phase}_back`, `${phase}_front`];
  if (!names.every(name => cloneVisualAssets.get(game)?.has(name))) return false;
  const record = state.clones.get(decoy);
  const created = [];
  for (const [index, name] of names.entries()) {
    const effect = engine.sharedFx(game).frameSequence({
      manifestUrl: cloneManifest(name),
      anchor: { x: clone.x, y: clone.y },
      onError: error => console.warn(`[mirror-image-${name}]`, error)
    });
    if (!effect) {
      for (const previous of created) previous.destroy();
      return false;
    }
    created.push(effect);
    state.effects.add(effect);
    record.effects.add(effect);
    const view = effect.view;
    const placeholder = new engine.constructors.Container();
    const destroy = effect.destroy;
    effect.view = placeholder;
    effect.cloneVisualView = view;
    effect.destroy = function() {
      state.effects.delete(effect);
      record.effects.delete(effect);
      destroy.call(this);
      placeholder.destroy({ children: true });
      if (record.group && record.effects.size === 0) {
        record.group.destroy({ children: true });
        record.group = null;
      }
    };
    const spriteIndex = clone.view.getChildIndex(clone.sprite);
    clone.view.addChildAt(view, spriteIndex + (index > 0 ? 1 : 0));
  }
  return true;
}

function removeCloneVisuals(game, engine, state, clone, decoy) {
  const record = state.clones.get(decoy);
  if (!record) return;
  state.clones.delete(decoy);
  if (!record.effects.size) return;
  const group = new engine.constructors.Container();
  group.position.set(clone.x, clone.y);
  group.zIndex = clone.y;
  game.entityLayer.addChild(group);
  record.group = group;
  for (const effect of record.effects) group.addChild(effect.cloneVisualView);
}

function cloneMeleeReach(game, engine, weapon) {
  const basic = weapon ?? game.weapons?.find(candidate => candidate.id === game.basicAttack);
  if (!basic) throw new Error("Mirror Image requires the native basic attack");
  if (typeof basic.reach === "function" && !basic.shoots?.(game)) return basic.reach(game);
  let dagger = daggerReferences.get(engine);
  if (!dagger) {
    const create = engine.skills.atk_dagger?.create;
    if (typeof create !== "function") throw new Error("Mirror Image requires the native dagger basic attack");
    dagger = create();
    daggerReferences.set(engine, dagger);
  }
  if (typeof dagger.reach !== "function") throw new Error("Mirror Image requires native dagger reach");
  return dagger.reach(game);
}

function cloneAttackProfile(game, engine, weapon, profile, modifiers, damageRatio, attackSpeedMultiplier) {
  if (typeof weapon.finalCooldown !== "function") throw new Error("Mirror Image requires native attack cooldown");
  return {
    ...profile,
    damage: weapon.cfg.dmg(weapon.level) * (1 + modifiers.dmg) * damageRatio,
    reach: cloneMeleeReach(game, engine, weapon),
    interval: weapon.finalCooldown(game) / attackSpeedMultiplier
  };
}

function cloneConeAttack(game, engine, decoy, target, nearby, profile, strike, degrees) {
  const angle = Math.atan2(target.y - decoy.y, target.x - decoy.x);
  const halfAngle = degrees * Math.PI / 360;
  const effect = engine.basicAttackConeVisual(game, decoy.x, decoy.y, angle, profile.reach, halfAngle);
  if (effect) game.addFx(effect);
  for (const enemy of new Set(nearby)) {
    if (decoy.dead || game.player.dead || game.state === "over") break;
    if (!livingTarget(enemy, game) || Math.hypot(enemy.x - decoy.x, enemy.y - decoy.y) > profile.reach ||
        !game.walk.lineClear(decoy.x, decoy.y, enemy.x, enemy.y)) continue;
    const offset = Math.atan2(enemy.y - decoy.y, enemy.x - decoy.x) - angle;
    const delta = Math.atan2(Math.sin(offset), Math.cos(offset));
    if ((enemy.x === decoy.x && enemy.y === decoy.y) || Math.abs(delta) <= halfAngle) {
      strike(enemy, profile, "Clone Attack");
    }
  }
}

function livingTarget(enemy, game) {
  return !enemy.dead && !enemy.removed && enemy.hp > 0 && !(enemy.hiddenUntil > game.time);
}

function pathStep(state, walk, clone, goal, target, time, config) {
  const movedGoal = !state.goal ||
    Math.hypot(state.goal.x - goal.x, state.goal.y - goal.y) > 48;
  if (state.target !== target || movedGoal || time >= state.repathAt) {
    state.target = target;
    state.goal = { x: goal.x, y: goal.y };
    state.path = walk.pathTo(clone.x, clone.y, goal.x, goal.y) ?? [];
    state.repathAt = time + config.pathRefreshSeconds;
  }
  while (state.path.length && Math.hypot(
    state.path[0].x - clone.x, state.path[0].y - clone.y
  ) <= config.waypointTolerance) state.path.shift();
  return state.path[0] ?? null;
}

function moveToward(game, clone, goal, speed, delta, direct) {
  const dx = goal.x - clone.x, dy = goal.y - clone.y;
  const distance = Math.hypot(dx, dy);
  if (!distance || distance <= direct.stopDistance) return [0, 0];
  const amount = Math.min(distance - direct.stopDistance, speed * delta);
  const nx = clone.x + dx / distance * amount;
  const ny = clone.y + dy / distance * amount;
  const walk = game.walk;
  const resolve = walk?.resolveSwept ?? walk?.resolve;
  const [x, y] = resolve ? resolve.call(walk, clone.x, clone.y, nx, ny) : [nx, ny];
  clone.x = x;
  clone.y = y;
  direct.decoy.x = x;
  direct.decoy.y = y;
  clone.face?.(dx, dy);
  return [dx / distance, dy / distance];
}

function createAutonomousCloneController(game, config) {
  const states = new WeakMap();
  const units = config.unitsPerMeter;

  function update(world, clone, decoy, deltaMs) {
    if (world !== game || world.player.dead || !world.walk ||
        !Number.isFinite(deltaMs) || deltaMs <= 0) return [0, 0];
    const delta = Math.min(deltaMs / 1000, 0.1);
    let state = states.get(decoy);
    if (!state) {
      state = { target: null, goal: null, path: [], repathAt: 0 };
      states.set(decoy, state);
    }

    const player = world.player;
    const leash = config.leashRadiusMeters * units;
    const farFromPlayer = Math.hypot(clone.x - player.x, clone.y - player.y) > leash;
    let target = null;
    if (!farFromPlayer) {
      let nearest = Infinity;
      const candidates = world.enemiesInRadius(player.x, player.y, config.engageRadiusMeters * units);
      for (const enemy of candidates) {
        if (!livingTarget(enemy, world)) continue;
        const distance = Math.hypot(enemy.x - clone.x, enemy.y - clone.y);
        if (!Number.isFinite(distance)) {
          target = candidates.filter(candidate => livingTarget(candidate, world))
            .sort((a, b) =>
              Math.hypot(a.x - clone.x, a.y - clone.y) -
              Math.hypot(b.x - clone.x, b.y - clone.y))[0] ?? null;
          break;
        }
        if (!target || distance < nearest) {
          target = enemy;
          nearest = distance;
        }
      }
    }

    const walk = world.walk;
    if (target) {
      const distance = Math.hypot(target.x - clone.x, target.y - clone.y);
      const visible = walk.lineClear(clone.x, clone.y, target.x, target.y);
      const attackDistance = cloneMeleeReach(world, config.engine);
      if (visible && distance <= attackDistance) {
        state.target = target;
        state.path = [];
        return [0, 0];
      }
      const waypoint = visible
        ? target
        : pathStep(state, walk, clone, target, target, world.time, config);
      if (waypoint) {
        return moveToward(world, clone, waypoint, config.speed, delta, {
          decoy, stopDistance: visible ? attackDistance : 0
        });
      }
      target = null;
    }

    const distance = Math.hypot(player.x - clone.x, player.y - clone.y);
    if (distance <= config.followDistance) {
      state.target = null;
      state.path = [];
      return [0, 0];
    }
    let direction = walk.flowDir?.(clone.x, clone.y);
    if (!direction && walk.lineClear(clone.x, clone.y, player.x, player.y)) {
      const length = distance || 1;
      direction = [(player.x - clone.x) / length, (player.y - clone.y) / length];
    }
    if (direction) {
      const goal = {
        x: clone.x + direction[0] * Math.max(config.followDistance, distance),
        y: clone.y + direction[1] * Math.max(config.followDistance, distance)
      };
      state.target = null;
      state.path = [];
      return moveToward(world, clone, goal, config.speed, delta, { decoy, stopDistance: 0 });
    }
    const waypoint = pathStep(state, walk, clone, player, null, world.time, config);
    return waypoint
      ? moveToward(world, clone, waypoint, config.speed, delta, { decoy, stopDistance: 0 })
      : [0, 0];
  }

  function end(_world, _clone, decoy) {
    states.delete(decoy);
  }

  return { update, end };
}

function applyNinjaCardModifiers(weapon) {
  const nativeMod = weapon.mod;
  weapon.mod = function(game) {
    const mod = nativeMod.call(this, game);
    const cooldown = this.eff("devHaste");
    return { ...mod, cd: mod.cd + cooldown };
  };
}

export const mirrorImageSkill = {
  schemaVersion: 1,
  id: "illusionary_clone",
  job: "ninja",
  legacyName: "Mirror Image",
  name: { en: "Mirror Image", "zh-TW": "幻影分身" },
  localization: { mode: "authored" },
  icon: "nj_bunsinjyutsu",
  maxLevel: 1,
  description: {
    en: () => "Create a 30%-HP decoy for 5 seconds. It attracts normal enemies within 4 meters. Clone-count cards can raise the active limit to three. Shadow Clone unlocks cone attacks; Phantom Resonance unlocks skill echoes.",
    "zh-TW": () => "召喚持續5秒、生命值為自身最大生命30%的分身，吸引4公尺內的一般敵人。分身數量卡可將同時存在上限提高至3個；影分身解鎖扇形普攻，幻影共鳴解鎖技能回響。"
  },
  requirements: { weapons: [] },
  classification: { registryType: "buff", tags: ["buff", "physical", "melee", "ninja"] },
  stats: { cooldown: 18, duration: 5, hpRatio: 0.3, radiusMeters: 4, maxActiveClones: 3 },
  upgrades: [
    // Keep the legacy key for saved upgrades; BuffSkill supplies new Cooldown picks.
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "cloneDuration", name: { en: "Duration", "zh-TW": "持續時間" }, base: 0, step: 1, byRarity: [1, 1, 1, 1, 1], fmt: "s" },
    { key: "cloneHealth", name: { en: "Clone Maximum HP", "zh-TW": "分身最大生命" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "attractionRadius", name: { en: "Attraction Radius", "zh-TW": "吸引範圍" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "cloneCount", name: { en: "Clone Count", "zh-TW": "分身數量" }, base: 0, step: 1, byRarity: [1, 1, 1, 1, 1], fmt: "n" }
  ],
  deity: {
    name: { en: "Autonomous Clone", "zh-TW": "自律分身" },
    description: {
      en: "Clones approach nearby enemies and follow the player when no suitable target is available. Basic attacks require the Shadow Clone talent.",
      "zh-TW": "分身自動接近附近敵人，沒有合適目標時會跟隨玩家；普通攻擊需要習得影分身天賦。"
    },
    texts: [{
      en: () => "Autonomous Clone: clones approach enemies and follow the player when idle. Basic attacks require the Shadow Clone talent.",
      "zh-TW": () => "自律分身：分身自動接近附近敵人，沒有合適目標時會跟隨玩家；普通攻擊需要習得影分身天賦。"
    }],
    effects: () => [{
      text: () => "Autonomous Clone: clones approach enemies and follow the player when idle. Basic attacks require the Shadow Clone talent.",
      mod: () => {}
    }]
  },
  registryMetadata: {},
  behavior(id, engine, definition) {
    const { stats } = definition;
    const skill = new engine.BuffSkill(id, engine.constant(stats.cooldown), (game, _level, weapon) => {
      const deityActive = game.runItems.deityLevel(id) > 0;
      const ext = game.stats.ext ?? {};
      const shadowCloneFinal = ext.ninja_chunin_shadow_clone_final > 0;
      const attackDamageBonus = Math.max(0, ext.ninja_chunin_clone_attack_damage ?? 0);
      const attackDamageRatio = shadowCloneFinal
        ? CHUNIN_TALENT_BALANCE.clone.basicAttackDamageRatio * (1 + attackDamageBonus)
        : 0;
      const attackSpeedMultiplier = 1 + Math.max(0, ext.ninja_chunin_clone_attack_speed ?? 0);
      loadMirrorImageVisuals(game, engine);
      let state = cloneScenes.get(game);
      if (state && !isNinjaSkillSceneCurrent(game, state.scene)) {
        clearMirrorImageScene(game);
        state = null;
      }
      const scene = captureNinjaSkillScene(game, "illusionary_clone", clearMirrorImageScene);
      if (!state) {
        state = { scene, clones: new Map(), effects: new Set() };
        cloneScenes.set(game, state);
      } else {
        state.scene = scene;
      }
      const autonomous = deityActive
        ? createAutonomousCloneController(game, {
          ...CHUNIN_TALENT_BALANCE.clone.autonomous,
          unitsPerMeter: engine.unitsPerMeter,
          engine
        })
        : null;
      return castConfiguredMirrorImage(game, {
        hp: game.stats.maxHp * (stats.hpRatio + Math.max(0, weapon.eff("cloneHealth"))),
        secs: stats.duration + Math.max(0, weapon.eff("cloneDuration")) +
          Math.max(0, ext.ninja_chunin_clone_duration ?? 0),
        attractionRadius: stats.radiusMeters * engine.unitsPerMeter * (1 + Math.max(0, weapon.eff("attractionRadius"))),
        count: 1 + Math.max(0, Math.floor(weapon.eff("cloneCount"))),
        maxActive: stats.maxActiveClones,
        attackDamageRatio,
        attackSpeedMultiplier,
        attackProfile: (world, basic, profile, modifiers) =>
          cloneAttackProfile(world, engine, basic, profile, modifiers, attackDamageRatio, attackSpeedMultiplier),
        isAttackTarget: (world, decoy, enemy) => {
          if (typeof world.walk?.lineClear !== "function") {
            throw new Error("Mirror Image requires native line-of-sight checks");
          }
          return world.walk.lineClear(decoy.x, decoy.y, enemy.x, enemy.y);
        },
        onAttack: (world, clone, decoy, target, nearby, profile, strike) => {
          engine.faceTarget({ player: clone }, target.x, target.y);
          cloneConeAttack(world, engine, decoy, target, nearby, profile, strike, CHUNIN_TALENT_BALANCE.clone.basicAttackConeDegrees);
        },
        visualAlpha: 0.7,
        visualTint: 0xd0d5df,
        fadeInMs: 250,
        onUpdate: autonomous?.update,
        onSpawn: (world, clone, decoy) => {
          state.clones.set(decoy, { effects: new Set(), group: null });
          return playCloneVisual(world, engine, state, clone, decoy, "summon");
        },
        onEnd: (world, clone, decoy, reason) => {
          autonomous?.end(world, clone, decoy);
          if (reason !== "defeated" && reason !== "expired") return true;
          if (!isNinjaSkillSceneCurrent(world, state.scene)) return true;
          return playCloneVisual(world, engine, state, clone, decoy, "dismiss");
        },
        onRemove: (world, clone, decoy) => removeCloneVisuals(world, engine, state, clone, decoy)
      });
    }, ["cd"]);
    applyNinjaCardModifiers(skill);
    installNinjaSkillSceneCleanup(skill, clearMirrorImageScene);
    return skill;
  }
};
