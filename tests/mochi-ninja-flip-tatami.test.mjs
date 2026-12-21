import test from "node:test";
import assert from "node:assert/strict";
import { getTatamiWardState, installTatamiHooks, raiseWard } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/flip_tatami.js";

for (const job of ["ninja", "chunin"]) {
  test(`Flip Tatami observes and absorbs enemy projectiles for ${job}`, () => {
    const hooks = { tick: [], hurt: [] };
    installTatamiHooks(hooks, {});
    const weapon = { id: "flip_tatami" };
    let remainingDamage;
    const game = {
      classDef: { id: job }, player: { dead: false, x: 0, y: 0 }, state: "playing",
      time: 0, weapons: [weapon], cleanup: [], fx: [], buffs: new Map(),
      stats: { maxHp: 1000, ext: {} },
      runItems: { deityLevel: () => 0 },
      addBuff(id, value) { this.buffs.set(id, { value }); },
      clearBuff(id) { this.buffs.delete(id); },
      enemyArrow(source) {
        this.fx.push({ anchor: {}, upright: true, update: () => {
          remainingDamage = hooks.hurt[0](this, 60, source);
        } });
      }
    };
    hooks.tick[0](game);
    raiseWard(game, weapon, { barrierAbsorptionPercent: 0.1, barrierSeconds: 4 }, 55);
    game.enemyArrow({});
    game.fx[0].update();
    assert.equal(remainingDamage, 0);
    assert.equal(getTatamiWardState(game).remainingCapacity, 40);
    game.cleanup[0]();
    assert.equal(getTatamiWardState(game).terminationReason, "session-ended");
  });
}
