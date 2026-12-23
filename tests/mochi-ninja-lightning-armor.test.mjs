import { test } from "node:test";
import assert from "node:assert/strict";
import { installLightningArmorHooks, lightningJoltSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/second-job/lightning_jolt.js";

test("lightning armor requests cyan without changing its damage or hit context", () => {
  const enemy = { x: 10, y: 0, hp: 100, def: {} };
  const hits = [];
  const game = {
    time: 1, cleanup: [], player: { x: 0, y: 0, die() {} },
    stats: { ext: {}, areaMult: 1 }, buffs: new Map(),
    runItems: { deityLevel: () => 1 },
    enemiesInRadius: () => [enemy],
    damageEnemy: (target, damage, options) => hits.push({ target, damage, options }),
    addBuff(id) { this.buffs.set(id, {}); },
    clearBuff(id) { this.buffs.delete(id); },
    recomputeStats() {}
  };
  const engine = {
    unitsPerMeter: 50, constant: value => () => value,
    relativeScale: value => () => value, sharedFxAvailable: () => false,
    AuraSkill: class {
      constructor(id, cfg) { this.id = id; this.cfg = cfg; this.level = 1; }
      fire() { return true; }
      release(run) { return this.fire(run); }
      mod() { return { area: 0, dmg: 0, cd: 0, hit: { numColor: 0x123456 } }; }
      eff() { return 0; }
      clearScene() {}
    }
  };
  const hooks = { tick: [], statModifiers: [] };
  installLightningArmorHooks(hooks, engine);
  const skill = lightningJoltSkill.behavior("lightning_strike", engine, lightningJoltSkill);
  skill.release(game);
  hooks.tick[0](game);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].target, enemy);
  assert.equal(hits[0].damage, skill.deity.auraDamage);
  assert.equal(hits[0].options.src, "lightning_strike");
  assert.equal(hits[0].options.part, "Lightning Armor");
  assert.equal(hits[0].options.numColor, 0x123456);
  assert.equal(hits[0].options.mochiNumColorOverride, 0x00ffff);
  game.cleanup.forEach(fn => fn());
});
