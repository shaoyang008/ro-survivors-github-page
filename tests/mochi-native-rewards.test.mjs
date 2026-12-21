import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/main-B5fPZH1M.js", import.meta.url), "utf8");
const start = source.indexOf("killEnemy(e,t=!1,killContext){");
const end = source.indexOf("mysteryDrop(e,t,s,n){", start);
assert.ok(start >= 0 && end > start, "Missing native kill and drop methods");

const makeGame = new Function("hooks", "random", `
  const ns = { kill: hooks }, ge = random;
  const dg = {}, $n = {}, jr = {}, kl = { mob: 1, boss: 1 };
  const Lk = 1, SN = 1, Fr = 0, iy = 0, f7 = 0, m7 = 0, p7 = 0;
  const A7 = 1, E7 = 1, S7 = 0, T7 = 1, Gn = 0;
  const Dr = () => 1, awardStandaloneShadowDyeForKill = () => false;
  class Game { ${source.slice(start, end)} }
  return new Game();
`);

function fixture({ multiplier = 1, story = false, replica = false } = {}) {
  let rolls = 0;
  const context = { critical: true, lethal: true, attacker: {} };
  const game = makeGame([(_game, _enemy, hit) => {
    assert.equal(hit, context);
    hit.normalRewardMultiplier = multiplier;
  }], () => { rolls++; return 0.1; });
  const drops = [], accountExp = [];
  Object.assign(game, {
    time: 10, timeStopUntil: 0, coop: replica ? { replica: true } : null,
    isStory: story, script: {}, difficulty: { easy: 1 },
    player: { dead: false }, stats: { ext: {}, discovery: 0, extraGemChance: 0, potionDropMult: 0, maxHp: 100 },
    hp: 100, lastMeatAt: 0, kills: 0, killsBy: new Map(), pickups: [],
    discSum: 0, discKills: 0, bosses: [], dieSounds: new Map(),
    events: {}, charExp: { kill: (...args) => accountExp.push(args) },
    deathEffects() {}, dropEnemyGear() {}, seasonBall() {}, partyZeny: () => 1, monsterCardExp: () => 1,
    dropGem: (_x, _y, value) => drops.push(["exp", value]),
    dropPickup: (kind, _x, _y, value, _id, _quality, _src, _ignore, factor = 1) =>
      drops.push([kind, kind === "zeny" ? Math.round(value * factor) : value]),
    dropMeat() {}, spreadAroundChest() {}, zenyPayout() {},
    replicaDeath() {}, payKill() {}
  });
  const enemy = {
    def: { id: "test", exp: 10, level: 1 }, x: 0, y: 0, gemMult: 1,
    sprite: {}, setState() {}
  };
  return { game, enemy, context, drops, accountExp, rolls: () => rolls };
}

test("native kill hooks adjust ordinary rewards after rolls without duplicating payouts", () => {
  const normal = fixture(), boosted = fixture({ multiplier: 1.5 });
  normal.game.killEnemy(normal.enemy, false, normal.context);
  boosted.game.killEnemy(boosted.enemy, false, boosted.context);
  boosted.game.killEnemy(boosted.enemy, false, boosted.context);
  assert.deepEqual(normal.drops, [["exp", 10], ["zeny", 6]]);
  assert.deepEqual(boosted.drops, [["exp", 15], ["zeny", 9]]);
  assert.equal(boosted.rolls(), normal.rolls());
  assert.deepEqual(boosted.accountExp, normal.accountExp);
});

test("story and replica kills do not apply ordinary reward bonuses", () => {
  const story = fixture({ multiplier: 2, story: true });
  story.game.killEnemy(story.enemy, false, story.context);
  assert.deepEqual(story.drops, [["exp", 10], ["zeny", 6]]);
  const replica = fixture({ multiplier: 2, replica: true });
  replica.game.killEnemy(replica.enemy, false, replica.context);
  assert.deepEqual(replica.drops, []);
});
