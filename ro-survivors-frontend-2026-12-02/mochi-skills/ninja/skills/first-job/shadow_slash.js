import { installMikiriEmpowerment } from "./soul.js";
import { triggerCloneSkillEcho } from "../../mechanics/clone-skill-echo.js";

var shadowSlashStats = Object.freeze({
  cooldown: 6,
  damage: 95,
  damagePerRank: 0.2,
  range: 140,
  sound: "attack_dagger"
});
const shadowExecution = Object.freeze({
  width: 60,
  originalReachExtension: 30,
  lengthMultiplier: 3,
  widthMultiplier: 1.5,
  secondaryDamage: Object.freeze([0.70, 0.75, 0.80, 0.85, 0.90]),
  visualDuration: 0.45,
  playbackSpeed: 2 / 3,
  fallbackLength: 180
});
const shadowExecutionRatio = rank => shadowExecution.secondaryDamage[Math.min(5, Math.max(1, rank)) - 1];
const shadowExecutionTexts = {
  en: rank => `Shadow Execution: slash toward each lowest-HP target in a rectangle three times Shadow Slash's reach and ${shadowExecution.width * shadowExecution.widthMultiplier} units wide. Other enemies take ${Math.round(shadowExecutionRatio(rank)*100)}% damage at most once per cast.`,
  "zh-TW": rank => `影殺之術：朝每個剩餘生命百分比最低的主要目標發動矩形斬擊，長度為影子切有效攻擊距離的三倍，基礎寬度 ${shadowExecution.width * shadowExecution.widthMultiplier}。其他敵人受到 ${Math.round(shadowExecutionRatio(rank)*100)}% 傷害，每次施放最多一次。`
};
const shadowDeity = {
  name: {en:"Shadow Execution","zh-TW":"影殺之術"},
  texts: [shadowExecutionTexts],
  description: {en:shadowExecutionTexts.en(1),"zh-TW":shadowExecutionTexts["zh-TW"](1)},
  effects: () => [{text:shadowExecutionTexts.en, mod() {}}]
};
let shadowVisual = null;

export function setShadowExecutionVisual(renderer) {
  if (renderer !== null && typeof renderer !== "function") throw new TypeError("Invalid Shadow Execution renderer");
  shadowVisual = renderer;
}

function shadowExecutionEligible(enemy, game) {
  return !enemy.dead && !enemy.removed && enemy.hp > 0 && enemy.maxHp > 0 &&
    !(enemy.hiddenUntil > game.time);
}

function installShadowLine(weapon, engine) {
  const {pick, fire} = weapon;
  const rank = game => game.runItems.deityLevel(weapon.id);
  weapon.pick = function(game, count) {
    if (rank(game) <= 0) return pick.call(this,game,count);
    return pick.call(this,game,Infinity).filter(e => shadowExecutionEligible(e,game)).slice(0,count);
  };
  weapon.fire = function(game, aim) {
    const level = rank(game);
    if (level <= 0) return fire.call(this,game,aim);
    const targets = this.pick(game,this.targetCount(game));
    if (!targets.length) return false;
    const {x,y} = game.player;
    const directions = targets.map(target => {
      const dx = target.x-x, dy = target.y-y;
      const distance = Math.hypot(dx,dy);
      return {x:distance > 0 ? dx/distance : 1,y:distance > 0 ? dy/distance : 0};
    });
    const mod = this.mod(game);
    const originalReach = this.cfg.range*game.stats.reachMult*(1+mod.reach)+shadowExecution.originalReachExtension;
    const length = originalReach * shadowExecution.lengthMultiplier;
    const width = shadowExecution.width * shadowExecution.widthMultiplier * game.stats.areaMult;
    const halfWidth = width/2;
    const primaries = new Set(targets), others = new Set();
    for (const e of game.enemiesInRadius(x,y,Math.hypot(length,halfWidth)+1e-6)) {
      if (primaries.has(e) || !shadowExecutionEligible(e,game)) continue;
      const ex=e.x-x, ey=e.y-y;
      if (directions.some(({x:ux,y:uy}) => {
        const along=ex*ux+ey*uy;
        return along >= 0 && along <= length && Math.abs(ex*uy-ey*ux) <= halfWidth;
      })) others.add(e);
    }
    const damage = this.cfg.dmg(this.level)*(1+mod.dmg)*shadowExecutionRatio(level);
    const hit = {...mod.hit, src:this.id, part:"Shadow Execution", fromX:x, fromY:y};
    if (!fire.call(this,game,{kind:"enemy",e:targets[0],all:targets,only:true})) return false;
    for (const {x:ux,y:uy} of directions) {
      const visual = Object.freeze({
        origin:Object.freeze({x,y}), direction:Object.freeze({x:ux,y:uy}),
        length, width, angle:Math.atan2(uy,ux),
        duration:shadowExecution.visualDuration,
        positionAt(progress) {
          const distanceAlong = length*Math.max(0,Math.min(1,progress));
          return {x:x+ux*distanceAlong,y:y+uy*distanceAlong};
        },
        scaleFor(artworkLength,artworkWidth) {
          if (!(artworkLength > 0) || !(artworkWidth > 0)) throw new RangeError("Invalid slash artwork dimensions");
          return {longitudinal:length/artworkLength,lateral:width/artworkWidth};
        }
      });
      if ((!shadowVisual || shadowVisual(game,visual) !== true) && engine.sharedFxAvailable?.()) {
        engine.sharedFx(game).frameSequence({
          manifestUrl:new URL("../../../../assets/shadow/manifest.json",import.meta.url).href,
          anchor:{x,y}, ground:true, groundAngle:visual.angle,
          scale:width/shadowExecution.width,
          lengthScale:length/shadowExecution.fallbackLength/(width/shadowExecution.width),
          playbackSpeed:shadowExecution.playbackSpeed
        });
      }
    }
    for (const e of others) {
      if (shadowExecutionEligible(e,game)) game.damageEnemy(e,damage,{...hit});
    }
    return true;
  };
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function nearestDirection(angle) {
  const direction = Math.round(angle / (Math.PI / 4));
  return ((direction % 8) + 8) % 8;
}

export function installShadowSlashVisual(engine) {
  setShadowExecutionVisual((game, visual) => {
    if (!engine.sharedFxAvailable?.()) return false;
    const direction = nearestDirection(visual.angle);
    const widthScale = visual.width / shadowExecution.width;
    engine.sharedFx(game).frameSequence({
      manifestUrl: new URL("../../../../assets/str/str_shadow_execution/ground_cut/manifest.json", import.meta.url).href,
      anchor: {x: visual.origin.x, y: visual.origin.y},
      ground: true,
      groundAngle: visual.angle,
      scale: widthScale,
      lengthScale: visual.length / 284 / widthScale,
      playbackSpeed: shadowExecution.playbackSpeed,
      onError: (error) => console.warn("[shadow-execution-ground]", error)
    });
    const effect = engine.sharedFx(game).frameSequence({
      manifestUrl: new URL(`../../../../assets/str/str_shadow_execution/d${direction}/manifest.json`, import.meta.url).href,
      anchor: {x: visual.origin.x, y: visual.origin.y},
      ground: true,
      scale: 2 * widthScale,
      playbackSpeed: shadowExecution.playbackSpeed,
      onError: (error) => console.warn("[shadow-execution-visual]", error)
    });
    if (!effect) return false;
    let elapsedSeconds = 0;
    let movementFinished = false;
    const update = effect.update;
    effect.update = function(deltaMs) {
      if (movementFinished) return true;
      elapsedSeconds += deltaMs / 1000;
      const progress = clamp(elapsedSeconds / visual.duration, 0, 1);
      const position = visual.positionAt(progress);
      effect.anchor.x = position.x;
      effect.anchor.y = position.y;
      const finished = update.call(effect, deltaMs);
      if (progress >= 1 || finished) movementFinished = true;
      return movementFinished;
    };
    return true;
  });
}
var SHADOW_SLASH_VISUAL_CONFIG = Object.freeze({
  manifestUrl: "assets/str/str_shadow_slash/manifest.json",
  scale: 1,
  playbackSpeed: 1
});
function showShadowSlashVisual(game, engine, x, y) {
  if (engine.sharedFxAvailable?.()) {
    engine.sharedFx(game).frameSequence({
      ...SHADOW_SLASH_VISUAL_CONFIG,
      anchor: { x, y },
      onError: (error) => console.warn("[shadow-slash-visual]", error)
    });
  }
}
var shadowSlashSkill = {
  schemaVersion: 1,
  id: "shadow_slash",
  job: "ninja",
  legacyName: "Shadow Slash",
  name: { en: "Shadow Slash (Kagekiri)", "zh-TW": "影子切（Kagekiri）" },
  localization: { mode: "authored" },
  icon: "nj_kirikage",
  maxLevel: 8,
  description: {
    en: (rank) => rank === 1 ? "Slash the nearby enemy with the lowest remaining HP percentage." : `+${Math.round(shadowSlashStats.damagePerRank * 100)}% damage.`,
    "zh-TW": (rank) => rank === 1 ? "斬擊攻擊範圍內剩餘生命百分比最低的敵人。" : `傷害 +${Math.round(shadowSlashStats.damagePerRank * 100)}%。`,
    legacy: () => "Slash a nearby enemy."
  },
  requirements: { weapons: [] },
  classification: {
    registryType: "multi",
    tags: ["melee", "single", "physical", "neutral"]
  },
  stats: shadowSlashStats,
  upgrades: [],
  deity: shadowDeity,
  registryMetadata: {},
  behavior(id, engine, { stats: stats2 }) {
    const weapon = new engine.TargetedStrikeSkill(id, {
      cd: engine.constant(stats2.cooldown),
      dmg: engine.relativeScale(stats2.damage, stats2.damagePerRank),
      count: engine.constant(1),
      target: "nearest",
      melee: true,
      range: stats2.range,
      sound: stats2.sound,
      fx: (game, x, y) => {
        if (game.runItems.deityLevel(id) <= 0) showShadowSlashVisual(game, engine, x, y);
        return null;
      }
    });
    weapon.pick = (game, count) => {
      const mod = weapon.mod(game);
      const reach = stats2.range * game.stats.reachMult * (1 + mod.reach) + 30;
      return game.nearestEnemies(Number.POSITIVE_INFINITY, reach)
        .filter((enemy) => !enemy.removed && Number.isFinite(enemy.hp) && Number.isFinite(enemy.maxHp) && enemy.maxHp > 0)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
        .slice(0, count);
    };
    const nativeMod = weapon.mod;
    weapon.mod = function(game) {
      const mod = nativeMod.call(this, game);
      if (!game.stats.ext?.ninja_shadow_slash_flee_critical) return mod;
      const fleeBuff = game.buffValue("flee");
      const flee = fleeBuff > 0 ? 1 - (1 - game.stats.flee) * (1 - fleeBuff) : game.stats.flee;
      const bonus = Math.max(0, flee) * 0.5;
      const critBonus = (mod.hit.critBonus ?? 0) + bonus;
      const overflow = Math.max(0, game.stats.critChance + game.buffValue("crit") + critBonus - 1);
      return { ...mod, hit: { ...mod.hit, critBonus, critDmg: (mod.hit.critDmg ?? 0) + overflow } };
    };
    installShadowLine(weapon, engine);
    installMikiriEmpowerment(weapon);
    const nativeFire = weapon.fire;
    weapon.fire = function(game, ...args) {
      const success = nativeFire.call(this, game, ...args);
      if (success) {
        const mod = this.mod(game);
        const range = stats2.range * game.stats.reachMult * (1 + mod.reach) + 30;
        triggerCloneSkillEcho(game, {
          weapon: this, skillId: id, shape: "target", range, part: "Shadow Slash",
          visual: (_decoy, targets) => {
            for (const target of targets) showShadowSlashVisual(game, engine, target.x, target.y);
          }
        });
      }
      return success;
    };
    return weapon;
  }
};

export { shadowDeity, shadowSlashSkill };
