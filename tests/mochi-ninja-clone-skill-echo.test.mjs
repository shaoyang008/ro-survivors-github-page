import test from "node:test";
import assert from "node:assert/strict";
import { hazeSlasherSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/haze_slasher.js";
import { setShadowExecutionVisual, shadowSlashSkill } from "../ro-survivors-frontend-2026-12-02/mochi-skills/ninja/skills/first-job/shadow_slash.js";

class Skill {
  constructor(id, cfg) {
    this.id = id;
    this.cfg = cfg;
    this.level = 1;
  }
  mod() { return { dmg: 0, area: 0, reach: 0, hit: {}, count: 0 }; }
  power() { return 1; }
  targetCount() { return 1; }
}

class AuraSkill extends Skill {
  fire(game) {
    this.cfg.fx(game, game.player.x, game.player.y, this.cfg.radius(this.level));
    return true;
  }
}

class TargetedStrikeSkill extends Skill {
  fire(game, aim) {
    const targets = aim?.only ? aim.all : this.pick(game, this.targetCount(game));
    for (const target of targets) this.cfg.fx(game, target.x, target.y);
    return targets.length > 0;
  }
}

function fixture(definition, deityRank = 0) {
  const visuals = [], hits = [], manifests = [];
  const enemies = [
    { x: 10, y: 0, hp: 100, maxHp: 100 },
    { x: 1008, y: 0, hp: 50, maxHp: 100 },
    { x: 2008, y: 0, hp: 30, maxHp: 100 }
  ];
  const engine = {
    AuraSkill, TargetedStrikeSkill,
    constructors: { Container: class {}, Sprite: class {} },
    constant: value => () => value,
    relativeScale: (value, step) => level => value * (1 + step * (level - 1)),
    sharedFxAvailable: () => true,
    sharedFx: () => ({
      frameSequence: effect => { visuals.push(effect); },
      preloadFrameSequence: ({ manifestUrl }) => {
        manifests.push(manifestUrl);
        return Promise.resolve({ manifest: { format: "str-layer-atlas-json" } });
      }
    })
  };
  const game = {
    classDef: { id: "chunin" }, state: "playing", time: 0, buffs: new Map(),
    player: { x: 0, y: 0, facingX: 1, facingY: 0, mirrorDecoys: [
      { x: 1000, y: 0 }, { x: 2000, y: 0 }, { x: 3000, y: 0, dead: true }
    ] },
    stats: { ext: { ninja_chunin_phantom_resonance_final: 1 }, areaMult: 1, reachMult: 1 },
    runItems: { deityLevel: () => deityRank },
    addFx: effect => { visuals.push(effect); },
    nearestEnemies: (_count, radius) => enemies.filter(enemy => Math.hypot(enemy.x, enemy.y) <= radius),
    enemiesInRadius: (x, y, radius) => enemies.filter(enemy => Math.hypot(enemy.x - x, enemy.y - y) <= radius),
    damageEnemy: (enemy, damage, hit) => hits.push({ enemy, damage, hit })
  };
  return { game, enemies, visuals, hits, manifests, weapon: definition.behavior(definition.id, engine, definition) };
}

test("clone Haze Slasher plays once at each living clone, including without nearby enemies", () => {
  const { game, enemies, visuals, hits, manifests, weapon } = fixture(hazeSlasherSkill);
  enemies[2].removed = true;
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(visuals.map(effect => effect.anchor), [
    { x: 0, y: 0 }, { x: 0, y: 0 },
    { x: 1000, y: 0 }, { x: 1000, y: 0 },
    { x: 2000, y: 0 }, { x: 2000, y: 0 }
  ]);
  assert.deepEqual(manifests.map(url => url.match(/(cone_(?:wake|slash))\/manifest\.json$/)?.[1]), [
    "cone_wake", "cone_slash", "cone_wake", "cone_slash", "cone_wake", "cone_slash"
  ]);
  assert.equal(hits.length, 1);
  assert.equal(hits[0].hit.ninjaCloneEchoOf, "haze_slasher");
});

for (const rank of [0, 1]) {
  test(`clone Shadow Slash plays on each selected target with deity rank ${rank}`, () => {
    const { game, enemies, visuals, hits, weapon } = fixture(shadowSlashSkill, rank);
    setShadowExecutionVisual(() => true);
    try {
      assert.equal(weapon.fire(game), true);
      const slashEffects = visuals.filter(effect => effect.manifestUrl === "assets/str/str_shadow_slash/manifest.json");
      assert.deepEqual(slashEffects.map(effect => effect.anchor), [
        ...(rank === 0 ? [{ x: 10, y: 0 }] : []),
        { x: 1008, y: 0 }, { x: 2008, y: 0 }
      ]);
      assert.deepEqual(hits.map(hit => hit.enemy), [enemies[1], enemies[2]]);
      assert.ok(hits.every(hit => hit.hit.ninjaCloneEchoOf === "shadow_slash"));
    } finally {
      setShadowExecutionVisual(null);
    }
  });
}

test("clone echoes do not play visuals without the talent", () => {
  const { game, visuals, hits, weapon } = fixture(hazeSlasherSkill);
  game.stats.ext.ninja_chunin_phantom_resonance_final = 0;
  assert.equal(weapon.fire(game), true);
  assert.deepEqual(visuals.map(effect => effect.anchor), [{ x: 0, y: 0 }, { x: 0, y: 0 }]);
  assert.deepEqual(hits, []);
});
