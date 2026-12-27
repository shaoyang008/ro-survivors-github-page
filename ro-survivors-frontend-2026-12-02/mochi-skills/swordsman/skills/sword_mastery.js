import { swordMasteryConfig as config } from "../mechanics/config.js";
import { basicAttackSpeed } from "../../engine/basic-attack.js";
import { preloadSwordMasteryFx, showSwordMasteryCombo, showSwordMasteryFinisher, showSwordMasterySwordWave } from "../vfx-hooks.js";

const id = "sword_mastery";
// 劍術精通限定裝備劍類（單手劍 / 雙手劍）
const SWORD_WEAPONS = ["검", "양손검"];
export const wieldsSword = game => SWORD_WEAPONS.includes(game.loadout?.weapon?.wtype);
const meleeAttack = game => game.weapons.find(w => w.id === game.basicAttack && w.has("melee"));
const description = "Combo de 2 golpes de 100% de daño básico cada uno. Hasta 2 golpes más por talentos y 2 por cartas (máximo 6).";

export function registerSwordMastery(native) {
  for (const [language, desc, talent, single, plural] of [
    ["en", "Strike twice for 100% basic attack damage each. Talents and cards each add up to 2 hits (6 total).", "Sword Mastery: +{n} combo hits.", "+{0} slash", "+{0} slashes"],
    ["zh-TW", "連擊 2 下，每下造成 100% 普攻傷害。天賦與強化卡各可增加 2 下，最多 6 下。", "劍術精通連擊次數 +{n}。", "連擊 +{0} 下", "連擊 +{0} 下"],
    ["ja", "通常攻撃の100%のダメージで2連撃。天賦と強化カードでそれぞれ最大2回追加（合計6回）。", "剣術修練の連撃回数 +{n}。", "連撃 +{0}回", "連撃 +{0}回"],
    ["pt-BR", "Ataca 2 vezes com 100% do dano básico por golpe. Talentos e cartas adicionam até 2 golpes cada (6 no total).", "Maestria com espada: +{n} golpes no combo.", "+{0} corte", "+{0} cortes"]
  ]) {
    Object.assign(native.translations[language], {
      [description]: desc, "Maestría con espada: +{n} golpes de combo.": talent,
      "+{0} tajo": single, "+{0} tajos": plural
    });
  }
  native.hooks.start.push(game => {
    if (native.getJobLineage(game.classDef.id).includes("swordsman")) preloadSwordMasteryFx(game, native);
  });
  native.referenceCooldowns[id] = config.cooldown;
  native.targeting[id] = "single";
  native.skillTags[id] = ["melee", "single", "physical", "neutral"];
  native.skillUpgrades[id] = [];
  native.deityEffects[id] = [{
    text: rank => `Finishing Slash: basic attacks have a ${Math.round((0.15 + 0.03 * Math.max(0, rank - 1)) * 100)}% chance to trigger Sword Mastery (no cooldown, cannot self-trigger). Finish the combo or send unused strikes forward as a sword wave.`,
    mod() {}
  }];

  class SwordMastery extends native.MeleeSkill {
    aspects() { return ["dmg", "cd", "count"]; }
    countUnit() { return "tajo"; }
    countCardCap() { return config.maxCardHits; }
    targetInfo() { return { n: 1, grows: false }; }
    targets() { return 1; }
    reach(game) { return wieldsSword(game) ? (meleeAttack(game)?.reach(game) ?? 0) : 0; }
    pick(game) { return wieldsSword(game) ? game.nearestEnemies(1, this.reach(game)) : []; }
    // Basic.hitDamage already includes weapon power. Only apply Mastery modifiers here.
    power() { return 1; }

    fire(game, aim) {
      if (!wieldsSword(game)) return false;
      const basic = meleeAttack(game);
      if (!basic || game.mochiVisualOnly) return false;
      const target = aim?.kind === "enemy" ? aim.e : this.pick(game)[0];
      if (!target || target.dead || target.removed || target.hp <= 0) return false;
      const player = game.player, stage = game.stageId;
      const dx = target.x - player.x, dy = target.y - player.y;
      const length = Math.hypot(dx, dy);
      const facingX = length ? dx / length : 1, facingY = length ? dy / length : 0;
      const talentHits = Math.min(config.maxTalentHits, game.stats.ext.swordMasteryHits ?? 0);
      const count = config.hitCount + talentHits + Math.min(config.maxCardHits, this.up.count);
      preloadSwordMasteryFx(game, native);
      const deity = game.runItems.deityLevel(id) > 0;
      const parentCast = { skill: id };
      const locked = { kind: "enemy", e: target, all: [target], only: true };
      this.shot = locked;
      let used = 0, successes = 0, lastSuccess = -1, nextAt = game.time;
      const finish = () => {
        if (!deity) return;
        const remainingHits = count - used;
        const damage = basic.hitDamage(game) * this.hitDamage(game);
        const position = { x: target.x, y: target.y };
        const hit = { parentCast, elementOverride: game.hitElem.get(basic.id) ?? basic.element };
        if (target.dead || target.hp <= 0) {
          if (!remainingHits) return;
          native.spawnProjectile(game, {
            source: id, position, direction: { x: facingX, y: facingY },
            speed: config.swordWaveSpeed, lifetime: config.swordWaveLife,
            radius: config.swordWaveRadius, sprite: "tex_pok3", alpha: 0,
            damageCoefficient: damage * config.swordWaveDamagePerRemainingHit * remainingHits,
            pierce: Number.MAX_SAFE_INTEGER, excludeEnemy: target,
            hit: { ...hit, part: "Sword Wave", knock: 20 },
            onVisualCreate: projectile => showSwordMasterySwordWave(game, {
              ...position, facingX, facingY, remainingHits, radius: config.swordWaveRadius,
              duration: config.swordWaveLife, projectile
            })
          });
        } else if (!remainingHits && !target.removed) {
          game.damageEnemy(target, damage * config.finisherDamage, {
            ...hit, src: id, part: "Finishing Slash", fromX: player.x, fromY: player.y, knock: 60,
            afterHit: (world, enemy, resolved) => {
              if (resolved > 0) {
                const facingLength = Math.hypot(player.facingX, player.facingY);
                const hasFacing = Number.isFinite(facingLength) && facingLength > 0;
                showSwordMasteryFinisher(world, {
                  x: enemy.x, y: enemy.y,
                  facingX: hasFacing ? player.facingX / facingLength : facingX,
                  facingY: hasFacing ? player.facingY / facingLength : facingY,
                  radius: config.swordWaveRadius
                });
              }
            }
          });
        }
      };

      // Reuse native melee fire (including Sweep), not release: no second cooldown,
      // cast event or echo roll. Never mutate the equipped weapon or its hit options.
      let interval;
      const strike = Object.create(basic);
      strike.pick = () => [target];
      strike.mod = run => {
        const mod = basic.mod(run), mastery = this.mod(run);
        const ramp = run.stats.ext.swordMasteryRamp ? config.rampPerHit * successes : 0;
        const hit = { ...mod.hit, parentCast, sourceCast: id, hitIndex: used };
        const previous = hit.afterHit;
        hit.afterHit = function (world, enemy, damage, options) {
          previous?.call(this, world, enemy, damage, options);
          if (damage > 0 && enemy === target && !options.part && options.hitIndex === used && lastSuccess !== used) {
            lastSuccess = used;
            successes++;
            showSwordMasteryCombo(world, {
              x: enemy.x, y: enemy.y, facingX, facingY, hitIndex: used, duration: interval
            });
          }
        };
        hit.critBonus = (hit.critBonus ?? 0) + (mastery.hit.critBonus ?? 0);
        return { ...mod, hit, dmg: (1 + mod.dmg) * (1 + mastery.dmg) * config.damagePerHit * (1 + ramp) - 1 };
      };
      const next = () => {
        if (game.state === "over" || player.dead || game.stageId !== stage || !wieldsSword(game) ||
            !game.weapons.includes(this) || !game.weapons.includes(basic)) return;
        if (target.dead || target.hp <= 0) return finish();
        if (target.removed || !game.enemies.includes(target)) return;
        interval = config.hitInterval / basicAttackSpeed(game);
        strike.fire(game, locked);
        used++;
        if (used === count || target.dead || target.hp <= 0) finish();
        else {
          // Carry frame rounding forward instead of adding a frame to every strike.
          nextAt += interval;
          game.schedule(Math.max(0, nextAt - game.time - 1e-9), next);
        }
      };
      next();
      return true;
    }
  }

  native.registerSkill(id, "Sword Mastery", "sm_sword",
    () => description,
    skillId => {
      const skill = new SwordMastery(skillId, {
        cd: native.constant(config.cooldown), dmg: native.constant(config.damagePerHit)
      });
      skill.noRepeat = true;
      return skill;
    });
  native.skills[id].weapons = [...SWORD_WEAPONS];
}

// Deity hook: basic attacks with a sword have a chance to auto-proc Sword Mastery.
const SWORD_MASTERY_PROC_BASE = 0.15;
const SWORD_MASTERY_PROC_PER_RANK = 0.03;
export function swordMasteryBasicProc(game, enemy, damage, hit) {
  if (damage <= 0 || !wieldsSword(game) || game.mochiVisualOnly) return;
  if (!hit || hit.src !== game.basicAttack || hit.part || hit.final || hit.sourceCast || hit.mochiDerived) return;
  const rank = game.runItems?.deityLevel?.(id) ?? 0;
  if (rank <= 0) return;
  const chance = SWORD_MASTERY_PROC_BASE + SWORD_MASTERY_PROC_PER_RANK * (rank - 1);
  if (Math.random() >= chance) return;
  const skill = game.weapons?.find(w => w.id === id);
  if (!skill || !enemy || enemy.dead || enemy.removed || enemy.hp <= 0) return;
  skill.fire(game, { kind: "enemy", e: enemy, all: [enemy], only: true });
}
