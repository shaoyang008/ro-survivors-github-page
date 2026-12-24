import { CHUNIN_JOB } from "../../progression.js";
import { CHUNIN_TALENT_BALANCE } from "../../chunin-balance.js";
import { captureNinjaSkillScene, installNinjaSkillSceneCleanup, isNinjaSkillSceneCurrent } from "../../mechanics/skill-lifecycle.js";

const successfulCasts = new WeakMap();
const bountyTargets = new WeakMap();
const bountyRewards = new WeakMap();
const greedyTargets = new WeakMap();
const greedyRewards = new WeakMap();
const windfallRewards = new WeakMap();
const coinVisuals = new WeakMap();
const coinSequences = [
  "normal_impact", "all_in_impact", "reward_glint",
  ...["normal", "all_in"].flatMap(kind =>
    Array.from({ length: 8 }, (_, direction) => `${kind}_trace_${direction}`))
];
const coinManifest = name => new URL(
  `../../../../assets/str/str_ninja_throw_coins/${name}/manifest.json?v=3`, import.meta.url
).href;
const visualError = error => console.warn("[throw-coins-visual]", error);

export function preloadThrowCoinsVisuals(game, engine) {
  if ((game.classDef?.id !== "ninja" && game.classDef?.id !== CHUNIN_JOB &&
      !game.weapons?.some(weapon => weapon.id === "throw_zeny")) ||
      !engine.sharedFxAvailable?.()) return;
  const fx = engine.sharedFx(game);
  for (const name of coinSequences) {
    void fx.preloadFrameSequence({ manifestUrl: coinManifest(name) }).catch(visualError);
  }
}

function clearCoinVisuals(game) {
  const effects = coinVisuals.get(game);
  if (effects) for (const effect of [...effects]) effect.destroy();
  coinVisuals.delete(game);
}

function addCoinVisual(game, engine, name, anchor, scene, offset = 0) {
  const effect = engine.sharedFx(game).frameSequence({
    manifestUrl: coinManifest(name), anchor, scale: 0.9, onError: visualError
  });
  if (!effect) return;
  let effects = coinVisuals.get(game);
  if (!effects) coinVisuals.set(game, effects = new Set());
  effects.add(effect);
  const destroy = effect.destroy;
  effect.destroy = function() {
    effects.delete(effect);
    destroy.call(this);
  };
  if (offset) {
    const view = effect.view;
    const parent = view.parent;
    if (!parent) {
      effect.destroy();
      throw new Error("Missing Throw Coins effect layer");
    }
    const holder = new engine.constructors.Container();
    parent.addChildAt(holder, parent.getChildIndex(view));
    holder.addChild(view);
    effect.view = holder;
    const destroyOffset = effect.destroy;
    effect.destroy = function() {
      destroyOffset.call(this);
      holder.destroy({ children: true });
    };
  }
  const update = effect.update;
  effect.update = function(delta) {
    if (!isNinjaSkillSceneCurrent(game, scene)) return true;
    if (offset) {
      const scale = game.pixelScale(anchor.x, anchor.y);
      if (scale > 0) effect.view.children[0].position.set(offset / scale, 0);
    }
    return update.call(this, delta);
  };
}

function showCoinVisuals(game, engine, anchor, cast) {
  if (game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  try {
    const scene = captureNinjaSkillScene(game, "throw-coins-visuals", clearCoinVisuals);
    const kind = cast?.allOrNothing ? "all_in" : "normal";
    addCoinVisual(game, engine, `${kind}_impact`, anchor, scene);
    if (typeof game.screenPos !== "function") return;
    const origin = cast?.origin ?? game.player;
    const start = game.screenPos(origin.x, origin.y);
    const end = game.screenPos(anchor.x, anchor.y);
    const dx = end.x - start.x, dy = end.y - start.y;
    if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 24) return;
    const direction = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 8) % 8;
    const count = cast?.planned ?? 1;
    for (let index = 0; index < count; index++) {
      addCoinVisual(game, engine, `${kind}_trace_${direction}`, anchor, scene,
        (index - (count - 1) / 2) * 16);
    }
  } catch (error) {
    visualError(error);
  }
}

function showCoinReward(game, engine, anchor) {
  if (game.mochiVisualOnly || !engine.sharedFxAvailable?.()) return;
  try {
    const scene = captureNinjaSkillScene(game, "throw-coins-visuals", clearCoinVisuals);
    addCoinVisual(game, engine, "reward_glint", anchor, scene);
  } catch (error) {
    visualError(error);
  }
}

function eligibleChuninLootEnemy(game, enemy) {
  const script = game.script;
  return !!enemy && !enemy.trap && !enemy.scripted && !enemy.def?.scripted &&
    !enemy.def?.boss && !enemy.def?.t3 && !enemy.def?.flee &&
    !enemy.def?.noLoot && !enemy.def?.noReward &&
    Number.isFinite(enemy.def?.exp) && enemy.def.exp > 0 &&
    !game.endless && !game.isStory && !game.glastStory && !game.serverDrops && !game.pvp &&
    !script?.story && !script?.arena && !script?.season && !game.coop?.replica;
}

function markChuninBountyTarget(game, enemy) {
  if (game.classDef?.id !== CHUNIN_JOB ||
      !(game.stats.ext?.ninja_chunin_bounty_hunter_final > 0) ||
      !enemy?.elite || enemy.def?.boss || !eligibleChuninLootEnemy(game, enemy)) return;
  let targets = bountyTargets.get(game);
  if (!targets) bountyTargets.set(game, targets = new WeakSet());
  targets.add(enemy);
}

function markChuninGreedyTarget(game, enemy) {
  if (game.classDef?.id !== CHUNIN_JOB ||
      !(game.stats.ext?.ninja_chunin_greedy_mark > 0) || !enemy) return;
  let targets = greedyTargets.get(game);
  if (!targets) greedyTargets.set(game, targets = new WeakSet());
  targets.add(enemy);
}

function openFreeBountyChest(game) {
  if (typeof game.openPartyChest !== "function") {
    throw new Error("Bounty Hunter requires the native free chest opening interface");
  }
  game.openPartyChest(0);
  game.coop?.chestOpened?.(0);
}

export function installThrowCoinsHooks(hooks, engine) {
  hooks.kill.push((game, enemy, hitContext) => {
    const windfallChance = game.stats.ext?.ninja_chunin_windfall ?? 0;
    if (game.classDef?.id === CHUNIN_JOB && windfallChance > 0 &&
        !enemy.elite && eligibleChuninLootEnemy(game, enemy) &&
        hitContext?.source === "throw_zeny" && hitContext.attacker === game.player &&
        hitContext.lethal === true && hitContext.resolvedDamage > 0) {
      let rewarded = windfallRewards.get(game);
      if (!rewarded) windfallRewards.set(game, rewarded = new WeakSet());
      if (!rewarded.has(enemy)) {
        rewarded.add(enemy);
        const chance = Math.min(1, windfallChance * (hitContext.critical
          ? CHUNIN_TALENT_BALANCE.throwCoins.criticalWindfallChance /
            CHUNIN_TALENT_BALANCE.throwCoins.windfallChance
          : 1));
        if (engine.combatRandom(game) < chance) {
          const x = enemy.x, y = enemy.y;
          game.schedule(0, () => {
            if (game.state !== "over" && !game.player.dead) {
              const previousCount = game.pickups.length;
              game.dropPickup("chest", x, y);
              const chest = game.pickups[previousCount];
              if (chest?.kind === "chest") showCoinReward(game, engine, { x: chest.x, y: chest.y });
            }
          });
        }
      }
    }

    const targets = bountyTargets.get(game);
    if (targets?.has(enemy)) {
      targets.delete(enemy);
      let rewarded = bountyRewards.get(game);
      if (!rewarded) bountyRewards.set(game, rewarded = new WeakSet());
      if (!rewarded.has(enemy)) {
        rewarded.add(enemy);
        if (eligibleChuninLootEnemy(game, enemy) && !game.player.dead &&
            engine.combatRandom(game) < CHUNIN_TALENT_BALANCE.throwCoins.bountyFreeChestChance) {
          openFreeBountyChest(game);
        }
      }
    }

    const marked = greedyTargets.get(game);
    if (!marked?.has(enemy)) return;
    marked.delete(enemy);
    let rewarded = greedyRewards.get(game);
    if (!rewarded) greedyRewards.set(game, rewarded = new WeakSet());
    if (rewarded.has(enemy)) return;
    rewarded.add(enemy);
    if (game.classDef?.id !== CHUNIN_JOB ||
        !(game.stats.ext?.ninja_chunin_greedy_blade_final > 0) ||
        !eligibleChuninLootEnemy(game, enemy) ||
        hitContext?.attacker !== game.player ||
        hitContext?.critical !== true || hitContext?.lethal !== true) return;
    const globalCritChance = Math.max(0, Math.min(1,
      game.stats.critChance + game.buffValue("crit")));
    const multiplier = Math.min(
      CHUNIN_TALENT_BALANCE.throwCoins.criticalKillRewardCap,
      1 + globalCritChance
    );
    const currentMultiplier = Number.isFinite(hitContext.normalRewardMultiplier)
      ? hitContext.normalRewardMultiplier
      : 1;
    hitContext.normalRewardMultiplier = Math.max(
      currentMultiplier,
      multiplier
    );
  });
}

function applyNinjaCardModifiers(weapon, { criticalDamage = false } = {}) {
  const nativeMod = weapon.mod;
  weapon.mod = function(game) {
    const mod = nativeMod.call(this, game);
    const damage = this.eff("devDamage");
    const cooldown = this.eff("devHaste");
    const criticalBonus = criticalDamage ? this.eff("devCritDamage") : 0;
    return {
      ...mod,
      dmg: (1 + mod.dmg) * (1 + damage) - 1,
      cd: mod.cd + cooldown,
      hit: criticalDamage
        ? { ...mod.hit, critDmg: (mod.hit.critDmg ?? 0) + criticalBonus }
        : mod.hit
    };
  };
}

export const throwCoinsSkill = {
  schemaVersion: 1,
  id: "throw_zeny",
  job: "ninja",
  legacyName: "Throw Coins",
  name: { en: "Throw Coins", "zh-TW": "金錢投擲" },
  localization: { mode: "authored" },
  icon: "nj_zenynage",
  maxLevel: 1,
  description: {
    en: () => "Spend Zeny to strike the highest-maximum-HP enemy within 8 meters. Each Additional Stake raises the per-cast limit by 1, up to 3; each extra planned Zeny adds 70 base damage. Thrifty reduces the cost without reducing that damage.",
    "zh-TW": () => "消耗金錢攻擊8公尺內最大生命值最高的敵人。每次追加賭注使單次上限增加1，最多3點；每額外規劃投入1點金錢，基礎傷害增加70。節儉會減少消耗但不降低該傷害。"
  },
  requirements: { weapons: [] },
  classification: { registryType: "single", tags: ["physical", "ranged_strike", "single", "neutral"] },
  stats: { cooldown: 7, damage: 140, rangeMeters: 8, maxZeny: 3, additionalZenyDamage: 70 },
  upgrades: [
    // Keep legacy effect keys for saved upgrades; native aspects provide new Damage/Cooldown picks.
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devHaste", name: { en: "Cooldown", "zh-TW": "冷卻時間" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct", when: () => false },
    { key: "devCritDamage", name: { en: "Critical Damage", "zh-TW": "暴擊傷害" }, base: 0, step: 0.2, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "additionalStake", name: { en: "Additional Stake", "zh-TW": "追加賭注" }, base: 0, step: 1, byRarity: [1, 1, 1, 1, 1], fmt: "n" }
  ],
  deity: {
    name: { en: "All or Nothing", "zh-TW": "孤注一擲" },
    triggerChance: 0.2,
    damageMultiplier: 3,
    description: {
      en: "Each successful cast has a 20% chance to deal triple damage for twice the planned Zeny. Thrifty discounts the final payment by 1; if that cost is unaffordable, the normal cast is used.",
      "zh-TW": "每次成功施放有20%機率以兩倍原定投入造成三倍傷害；節儉會在加倍後折抵1點金錢，若最終金額無法支付則改為正常投擲。"
    },
    texts: [{
      en: () => `All or Nothing: ${Math.round(throwCoinsSkill.deity.triggerChance * 100)}% chance to deal ${throwCoinsSkill.deity.damageMultiplier}x damage for twice the planned Zeny; Thrifty discounts the final payment, and unaffordable deity casts fall back to normal.`,
      "zh-TW": () => `孤注一擲：有${Math.round(throwCoinsSkill.deity.triggerChance * 100)}%機率以兩倍原定投入造成${throwCoinsSkill.deity.damageMultiplier}倍傷害；節儉會減少最終消耗，無法支付時改為正常投擲。`
    }],
    effects: (_helpers, deity) => [{
      text: () => `All or Nothing: ${Math.round(deity.triggerChance * 100)}% chance to deal ${deity.damageMultiplier}x damage for twice the planned Zeny; Thrifty discounts the final payment, and unaffordable deity casts fall back to normal.`,
      mod: () => {}
    }]
  },
  registryMetadata: {},
  behavior(id, engine, definition) {
    const { stats } = definition;
    let visualCast = null;
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats.cooldown),
      dmg: engine.constant(stats.damage),
      count: engine.constant(1),
      target: "nearest",
      range: stats.rangeMeters * engine.unitsPerMeter,
      sound: "ef_coin2",
      hit: () => {
        const cast = visualCast;
        return {
          afterHit(game, target, resolvedDamage) {
            if (!Number.isFinite(resolvedDamage) || resolvedDamage <= 0) return;
            showCoinVisuals(game, engine, { x: target.x, y: target.y }, cast);
            if (target.removed) return;
            const ext = game.stats.ext ?? {};
            if (ext.ninja_chunin_bounty_hunter_final > 0) {
              markChuninBountyTarget(game, target);
            }
            if (ext.ninja_chunin_greedy_mark > 0) {
              markChuninGreedyTarget(game, target);
            }
          }
        };
      },
      fx: (_game, x, y) => engine.sharedFxAvailable?.()
        ? null : engine.sprite("str_maemor", x, y, 0.9, 0)
    });
    applyNinjaCardModifiers(weapon, { criticalDamage: true });
    weapon.pick = function(game, count) {
      const { x, y } = game.player;
      return game.enemiesInRadius(x, y, this.cfg.range)
        .filter(enemy => !enemy.dead && !enemy.removed && enemy.hp > 0 &&
          Number.isFinite(enemy.maxHp) && enemy.maxHp > 0 && !(enemy.hiddenUntil > game.time))
        .sort((a, b) => b.maxHp - a.maxHp)
        .slice(0, count);
    };
    const nativeRelease = weapon.release;
    weapon.release = function(game) {
      if (game.player.dead || (!game.endless &&
          (!Number.isFinite(game.zeny) || game.zeny < 1))) return false;
      const target = this.pick(game, 1)[0];
      if (!target) return false;
      const requested = Math.min(stats.maxZeny, 1 + Math.max(0, Math.floor(this.eff("additionalStake"))));
      const affordable = game.endless ? Infinity : Math.floor(game.zeny);
      const planned = game.endless ? requested : Math.min(requested, affordable);
      const ext = game.stats.ext ?? {};
      const priorSuccessfulCasts = successfulCasts.get(game) ?? 0;
      const thrifty = ext.ninja_chunin_thrifty > 0 &&
        (priorSuccessfulCasts + 1) % 3 === 0;
      const deity = definition.deity;
      const deityActive = game.runItems.deityLevel(id) > 0;
      const originalDamage = this.cfg.dmg;
      const plannedBonusDamage = (planned - 1) * stats.additionalZenyDamage;
      const normalDamage = originalDamage(this.level) + plannedBonusDamage;
      const deityRoll = deityActive &&
        engine.combatRandom(game) < deity.triggerChance;
      const discount = thrifty ? 1 : 0;
      const normalCost = Math.max(0, planned - discount);
      const deityCost = Math.max(0, planned * 2 - discount);
      const allOrNothing = deityRoll && affordable >= deityCost;
      const spent = allOrNothing ? deityCost : normalCost;
      if (!game.endless) game.zeny -= spent;
      this.cfg.dmg = level => (level === this.level
        ? normalDamage
        : originalDamage(level) + plannedBonusDamage) *
        (allOrNothing ? deity.damageMultiplier : 1);
      const previousVisualCast = visualCast;
      visualCast = { allOrNothing, planned, origin: { x: game.player.x, y: game.player.y } };
      let success = false;
      try {
        success = nativeRelease.call(this, game, { kind: "enemy", e: target, all: [target], only: true });
        return success;
      } finally {
        visualCast = previousVisualCast;
        this.cfg.dmg = originalDamage;
        if (success) successfulCasts.set(game, priorSuccessfulCasts + 1);
        else if (!game.endless) game.zeny += spent;
      }
    };
    installNinjaSkillSceneCleanup(weapon, clearCoinVisuals);
    return weapon;
  }
};
