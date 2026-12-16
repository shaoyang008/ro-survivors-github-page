import { doubleAttackMastery } from "../mechanics/config.js";
import { doubleAttackTranslations as translations } from "./double_attack_text.js";

var translations2 = { "zh-TW": { "Double Attack Haste": "急速", ...translations } };
const doubleAttackSkill = {
  schemaVersion: 1,
  id: "double_attack_active",
  job: "thief",
  name: { en: "Double Attack", "zh-TW": "二刀連擊" },
  description: {
    en: ["A quick dagger technique that hits the nearest enemy twice.", "Each rank offers Damage, Haste, or Range upgrades."],
    "zh-TW": ["以短刀快速攻擊最近的敵人兩次。", "每級可選擇傷害、急速或射程升級。"]
  },
  icon: "tf_double",
  maxLevel: 8,
  classification: {
    type: "melee",
    targeting: "single",
    damageType: "physical",
    element: "neutral",
    tags: ["melee", "single", "physical", "neutral"]
  },
  requirements: { weapons: ["dagger"] },
  stats: {
    damage: 100,
    damageUsesDivisor: true,
    cooldown: 2,
    referenceCooldown: 2,
    range: 85,
    hitCount: 2,
    hitInterval: 0.1,
    knockback: 40,
    masteryAttacks: doubleAttackMastery.attacks,
    masteryDuration: doubleAttackMastery.duration
  },
  upgrades: [
    { key: "devDamage", name: { en: "Damage", "zh-TW": "傷害" }, labelKey: "Daño", base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "devHaste", name: { en: "Haste", "zh-TW": "急速" }, labelKey: "Celeridad", languageLabelKeys: { "zh-TW": "Double Attack Haste" }, base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" },
    { key: "devRange", name: { en: "Range", "zh-TW": "射程" }, labelKey: "Alcance", base: 0, step: 0.1, byRarity: [1, 1, 1, 1, 1], fmt: "pct" }
  ],
  deity: {
    name: { en: "Endless Combo", "zh-TW": "無盡連擊" },
    descriptionKey: "Endless Combo: cada golpe tiene un 25% de probabilidad de añadir otro, hasta 5 golpes extra y 5 enemigos por lanzamiento.",
    description: {
      en: "Endless Combo: each hit has a 25% chance to add another, up to 5 extra hits and 5 enemies per cast. When a target dies, extra hits can transfer to the nearest enemy within skill range of that target.",
      "zh-TW": "無盡連擊：每次命中有 25% 機率追加一擊，每次施放最多追加 5 擊並攻擊 5 個敵人。目標死亡時，追加攻擊可轉移至該目標周圍技能射程內最近的敵人。"
    },
    chance: 0.25,
    maxExtraHits: 5,
    maxTargets: 5,
    maxTransfers: 4
  },
  translations: translations2,
  validate: validateDoubleAttack,
  behavior: createDoubleAttack
};
function validateDoubleAttack({ id: id2, stats, deity }) {
  if (!Number.isFinite(stats.hitInterval) || stats.hitInterval < 0 || !Number.isFinite(stats.knockback) || stats.knockback < 0 || !Number.isInteger(stats.masteryAttacks) || stats.masteryAttacks < 1 || !Number.isFinite(stats.masteryDuration) || stats.masteryDuration <= 0) {
    throw new Error(`Invalid skill stats: ${id2}`);
  }
  if (!Number.isFinite(deity.chance) || deity.chance < 0 || deity.chance > 1 || !Number.isInteger(deity.maxExtraHits) || deity.maxExtraHits < 0 || !Number.isInteger(deity.maxTargets) || deity.maxTargets < 1 || !Number.isInteger(deity.maxTransfers) || deity.maxTransfers < 0 || deity.maxTransfers >= deity.maxTargets) {
    throw new Error(`Invalid deity: ${id2}`);
  }
}
function createDoubleAttack(id2, api, definition) {
  const { Skill, faceTarget, animateAttack, hitEffect } = api.runtime;
  const { stats, deity, requirements } = definition;
  class DoubleAttackSkill extends Skill {
    targets() {
      return 1;
    }
    aspects() {
      return [];
    }
    mod(game) {
      const mod = super.mod(game);
      return { ...mod, dmg: (1 + mod.dmg) * (1 + this.eff("devDamage")) - 1, cd: mod.cd + this.eff("devHaste"), reach: mod.reach + this.eff("devRange") };
    }
    pick(game) {
      return game.nearestEnemies(1, this.reach(game));
    }
    fire(game, aim) {
      return api.weaponAllowed(game, requirements.weapons) ? super.fire(game, aim) : false;
    }
  }
  const instance = new DoubleAttackSkill(id2, {
    ...api.meleeStats(stats),
    sound: "ef_hit2",
    hit: (level, weapon) => {
      const state = {
        active: true,
        stageId: null,
        target: null,
        rangeOrigin: null,
        baseRemaining: stats.hitCount - 1,
        successfulHits: 0,
        baseHitSeen: false,
        extraPending: 0,
        extraIssued: 0,
        transfers: 0,
        targets: /* @__PURE__ */ new Set()
      };
      const deityActive = (game) => game.runItems.deityLevel(definition.id) > 0;
      const isCurrentRun = (game) => state.active && game.state !== "over" && !game.player.dead && game.stageId === state.stageId && game.weapons.includes(weapon) && api.weaponAllowed(game, requirements.weapons);
      const isDead = (target) => !target || target.dead || target.hp <= 0;
      const isPresent = (game, target) => !!target && !target.removed && game.enemies.includes(target);
      const inRange = (game, target) => {
        const origin = state.rangeOrigin ?? game.player;
        return game.enemiesInRadius(origin.x, origin.y, weapon.reach(game)).includes(target);
      };
      const isValidTarget = (game, target) => !isDead(target) && isPresent(game, target);
      const finish = () => {
        state.active = false;
        state.extraPending = 0;
      };
      const findTransfer = (game) => {
        if (state.transfers >= deity.maxTransfers || state.targets.size >= deity.maxTargets) return null;
        const origin = state.target;
        const candidates = [...game.enemiesInRadius(origin.x, origin.y, weapon.reach(game))];
        candidates.sort((a, b) => Math.pow(a.x - origin.x, 2) + Math.pow(a.y - origin.y, 2) - Math.pow(b.x - origin.x, 2) - Math.pow(b.y - origin.y, 2));
        const target = candidates.find((enemy) => isValidTarget(game, enemy) && !state.targets.has(enemy));
        if (!target) return null;
        state.rangeOrigin = { x: origin.x, y: origin.y };
        state.transfers++;
        state.targets.add(target);
        return target;
      };
      let afterHit;
      const scheduleNext = (game) => {
        if (!isCurrentRun(game)) return finish();
        if (!deityActive(game)) state.extraPending = 0;
        if (state.baseRemaining > 0) {
          if (isValidTarget(game, state.target)) {
            if (!inRange(game, state.target)) return finish();
            state.baseRemaining--;
            game.schedule(stats.hitInterval, () => perform(game, "base"));
            return;
          }
          if (!isDead(state.target)) return finish();
          state.baseRemaining = 0;
        }
        if (state.extraPending <= 0) return finish();
        if (!isDead(state.target) && (!isValidTarget(game, state.target) || !inRange(game, state.target))) return finish();
        state.extraPending--;
        game.schedule(stats.hitInterval, () => perform(game, "bonus"));
      };
      const perform = (game, kind) => {
        if (!isCurrentRun(game)) return finish();
        if (kind === "bonus" && !deityActive(game)) {
          state.extraPending = 0;
          return finish();
        }
        let target = state.target;
        if (isDead(target)) {
          if (kind === "base") {
            state.baseRemaining = 0;
            return scheduleNext(game);
          }
          target = findTransfer(game);
          if (!target) return finish();
          state.target = target;
        } else if (!isValidTarget(game, target)) return finish();
        if (!inRange(game, target)) return finish();
        faceTarget(game, target.x, target.y);
        animateAttack(game, weapon);
        const hitOpts = weapon.hitOpts(game);
        hitOpts.afterHit = (game2, target2, damage, opts) => afterHit(game2, target2, damage, opts, kind);
        const player = game.player;
        const stacking = weapon.mod(game).hit.doubleAttackStacking ?? 0;
        game.damageEnemy(target, weapon.hitDamage(game) * (1 + state.successfulHits * stacking), { knock: stats.knockback, fromX: player.x, fromY: player.y, ...hitOpts });
      };
      afterHit = (game, target, damage, opts, kind = "base") => {
        if (!state.active || opts?.part) return;
        const first = state.stageId === null;
        if (first) {
          state.stageId = game.stageId;
          state.target = target;
          state.targets.add(target);
        }
        if (!isCurrentRun(game)) return finish();
        if (first) state.baseRemaining += Math.floor(weapon.mod(game).hit.doubleAttackHits ?? 0);
        if (damage > 0) {
          state.successfulHits++;
          if (kind === "base" && !state.baseHitSeen) {
            state.baseHitSeen = true;
            if (game.stats.ext.doubleAttackMastery) {
              game.addBuff("doubleAttackMastery", stats.masteryAttacks, stats.masteryDuration, weapon.id);
              Object.assign(game.buffs.get("doubleAttackMastery"), { stageId: game.stageId, weapon });
            }
          }
        }
        if (damage > 0 && deityActive(game) && state.extraIssued < deity.maxExtraHits && Math.random() < deity.chance) {
          state.extraIssued++;
          state.extraPending++;
        }
        scheduleNext(game);
      };
      return {
        sound: "ef_hit2",
        hitFx: (game, target) => hitEffect(game, target),
        afterHit
      };
    }
  });
  return instance;
}

export { doubleAttackSkill };
