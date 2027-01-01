// Independent visual hooks for every Crusader skill.
// Visual failures never reach combat code.
import { createSharedFxRuntime, canUseSharedFxAssets } from "../ninja/fx.js";
import { SPEAR_WEAPONS, grandCrossConfig } from "./config.js";

// ============================================================================
// 特效時長統一設定區（單位：秒），方便直接微調每個技能的視覺節奏
// ============================================================================
export const DURATIONS = {
  guardCast: 1.18,             // 自動防禦：銀白聖盾顯形至消散
  guardEnter: .33,             // 兩枚盾徽淡入
  guardOrbit: 4.20,            // 雙盾繞行一周
  guardGleam: 2.40,            // 盾面光澤循環
  guardBlock: .405,             // 單次格擋衝擊
  guardPulse: .26,             // 格擋後盾徽發亮
  guardRelease: .34,           // 防禦結束後淡出
  lightHeal: .82,              // 光之盾格擋後的回血螺旋
  lightHealGap: .17,           // 密集格擋的流光最小視覺間隔，不影響回血
  graceLight: 1.42,            // 神祐之光：施放時落下的聚光
  graceEdgeIn: .16,            // 盾徽金邊浮現
  graceEdgeOut: .29,           // 神祐之光結束，金邊退去
  graceStep: .16,              // 增傷菱晶亮起
  graceShine: 1.85,            // 滿層金光週期
  reflectHit: .52,             // 反擊星芒
  reflectWave: .63,            // 神祐反射：符文與金弧
  reflectTravel: .21,          // 外弧抵達射程
  reflectOpen: .065,           // 冰藍扇形展開
  waveRefresh: 1 / 60,         // 扇形動態貼圖更新間隔
  counterLead: .042,           // 單體受擊視覺延遲，傷害即時結算
  counterHit: .39,             // 冰藍反擊星芒
  trustCast: 1.14,             // 信任：雙螺旋升起與消散
  trustGrace: 2.60,            // 信任期間：一輪微光上升
  trustRelease: .30,           // 信任結束：殘光消退
  baneForm: .16,               // 破邪印記：每層光劍成形
  baneFloat: 1.75,             // 印記懸浮週期
  baneSmite: .70,              // 第五層：天罰閃擊
  protectionRise: .28,         // 護盾累積或消耗的過渡
  protectionBreath: 2.90,      // 護盾穩定時緩慢明滅
  protectionBreak: .32,        // 護盾耗盡淡出
  protectionAbsorb: .46,       // 護盾吸收光芒
  sacredArrowFade: 0.12,       // 聖光箭尾端淡出。飛行時間由 config.js 的射程與速度決定。
  grandCrossGround: 2.00,      // 三段審判共用同一片聖光
  grandCrossPillar: 2.00,      // 光幕與地面同步淡出
  goldenCrossGround: 2.00,
  goldenCrossPillar: 2.00,
  goldenCrossTrace: 0.20,      // 聖紋展開，隨後浮現星芒
  goldenCrossMoteLife: 1.28,   // 每顆光塵上升的基準時間
  goldenCrossSparkLife: 0.93,  // 各星芒獨立交錯
  grandCrossWindup: grandCrossConfig.hitDelay, // 地面與光幕在第一擊時同步全亮
  grandCrossPillarDelay: 0.05, // 光幕比地面晚 0.05 秒開始
  grandCrossFade: 0.50,        // 銀白與黃金共用，僅在結尾淡出
  consecratedGround: grandCrossConfig.groundDuration, // 基礎 4 秒，實戰依持續時間修正
  groundBeat: grandCrossConfig.groundTickInterval, // 與傷害節拍同源
  groundRise: .44,
  groundRelease: .44,
  groundFlow: 1.85,
  groundBreath: 2.8,   // 整體微光週期
  groundTwinkle: 1.92, // 四端星芒各自明滅
  groundGlimmer: 1.46, // 固定光點明滅
  groundSettle: .20,  // 波前停在聖域邊界
  groundOrbit: 2.8,   // 外圈光點移動四分之一圈
  orbAppear: .18,
  orbFlow: .64,               // 光點向中心移動的基準時間
  orbCompress: .30,           // 星芒收束
  orbSettle: .06,             // 壓縮完成至釋放的短暫停頓
  orbTransition: .15,          // 三擊各自的形態過渡
  orbAfterFade: .08,           // 審判完全消失後到爆發的間隔
  groundBlessing: 1.12,        // 強化聖紋的流光週期，聖印留到地面消失
  orbSwirl: 1.48,
  orbStar: .19,              // 爆發回彈與淡出
  orbStep: grandCrossConfig.hitInterval,
  convergenceRing: .94,
  convergenceExpand: .32,
  convergenceCore: .56,
  sacredRedraw: 1/30, // 長駐聖紋、光球的動態貼圖更新間隔
  holyCrossHit: 0.42,           // 聖十字攻擊：單次交叉斬擊
  holyCrossFinisher: 0.55,      // 聖十字攻擊：五連擊終結爆發
  shieldCharge: 0.45,           // 盾擊：前方衝擊
  spearLineThrust: 0.28,        // 敏槍：直線長方形貫穿刺擊
  quickenAfterimageInterval: 0.065, // 長矛加速術：殘影生成間隔
  quickenAfterimageLife: 0.26   // 長矛加速術：單張殘影淡出時間
};

export const HOLY_LIGHT = { orbLift: 150 };
export const CROSS_DETAIL = { strands: 1, particles: 1 };

let primitives = null, visualNative = null;
const atlasState = new WeakMap();
const installed = new WeakSet();
const spearQuickenTint = new WeakMap();
const onError = error => console.warn("[crusader-fx]", error);

const GOLD = 0xffda25;

const sheet = (name, frameCount, originX, originY) => ({
  texture: `assets/crusader-fx/${name}.png`,
  frameWidth: 256, frameHeight: 256, columns: 4, rows: Math.ceil(frameCount / 4),
  originX, originY, frameCount, layers: [{ row: 0, alpha: 1 }], onError
});

// 1024x768 (4x3, 256x256/cell) transparent RGBA PNG atlases
const grandCrossAtlas = sheet("grand_cross", 12, 128, 128);
const grandCrossPillarAtlas = sheet("grand_cross_pillar", 12, 128, 184);
const goldenCrossAtlas = sheet("golden_cross", 12, 128, 128);
const goldenCrossPillarAtlas = sheet("golden_cross_pillar", 12, 128, 184);
const goldenGloryAtlas = sheet("golden_cross_glory", 12, 128, 184);
const holySheets = {
  silverrelease: sheet("converging_light_silver_release",12,128,184),
  goldrelease: sheet("converging_light_gold_release",12,128,184),
  silvergather: sheet("converging_light_silver_gather",12,128,184),
  goldgather: sheet("converging_light_gold_gather",12,128,184),
  silverblessing: sheet("converging_light_silver_blessing",12,128,128),
  field: sheet("consecrated_ground",12,128,128),
  silverseed: sheet("converging_light_silver_seed",12,128,184),
  silverswirl: sheet("converging_light_silver_swirl",12,128,184),
  silverstar: sheet("converging_light_silver_star",12,128,184),
  silverwave: sheet("converging_light_silver_wave",12,128,128),
  silverflash: sheet("converging_light_silver_flash",12,128,184),
  goldseed: sheet("converging_light_gold_seed",12,128,184),
  goldswirl: sheet("converging_light_gold_swirl",12,128,184),
  goldstar: sheet("converging_light_gold_star",12,128,184),
  goldwave: sheet("converging_light_gold_wave",12,128,128),
  goldflash: sheet("converging_light_gold_flash",12,128,184)
};
const holyCrossAtlas = sheet("holy_cross", 12, 128, 128);
const shieldChargeAtlas = sheet("shield_charge", 12, 64, 128);

function preloadCrusaderFx(game) {
  if (atlasState.has(game)) return atlasState.get(game);
  if (!visualNative || typeof document === "undefined" || !canUseSharedFxAssets()) return;
  try { prepareCrossSheets(); prepareArrow(); prepareTrust(); } catch (error) { onError(error); }
  const fx = createSharedFxRuntime(game, visualNative);
  atlasState.set(game, fx);
  for (const atlas of [grandCrossAtlas, grandCrossPillarAtlas, goldenCrossAtlas, goldenCrossPillarAtlas, goldenGloryAtlas, ...Object.values(holySheets), holyCrossAtlas, shieldChargeAtlas]) {
    void Promise.resolve().then(() => fx.preloadGridAtlas(atlas)).catch(onError);
  }
  return fx;
}

function playAtlas(game, atlas, opts, configure, priority = false) {
  if (game.mochiVisualOnly) return false;
  try {
    const fx = preloadCrusaderFx(game);
    if (!fx) return false;
    if (!priority && typeof game.fxRoom === "function" && !game.fxRoom()) return true;
    const effect = fx.gridAtlas({ ...atlas, ...opts });
    if (effect) {
      effect.upright = true;
      configure?.(effect);
    }
    return Boolean(effect);
  } catch (error) {
    onError(error);
    return false;
  }
}

export function installCrusaderFx(native, coneEffect) {
  visualNative = native;
  if (native.hooks?.start && !installed.has(native.hooks)) {
    installed.add(native.hooks);
    native.hooks.start.push(game => {
      try {
        if (native.getJobLineage?.(game.classDef?.id)?.includes("crusader")) preloadCrusaderFx(game);
      } catch (error) { onError(error); }
    });
  }
  primitives = {
    cone: coneEffect,
    ring: (x, y, radius, color) => native.liftEffect(native.ringBurstEffect(x, y - 25, radius, color), 25)
  };
}

function draw(game, create) {
  if (!primitives || typeof game.addFx !== "function" || (typeof game.fxRoom === "function" && !game.fxRoom())) return;
  try {
    const effect = create(primitives);
    if (effect) game.addFx(effect);
  } catch (error) {
    onError(error);
  }
}

const angle = direction => Math.atan2(direction.y, direction.x);
const cone = (game, { x, y, direction, radius, halfAngle }) =>
  draw(game, fx => fx.cone(game, x, y, angle(direction), radius, halfAngle));
const ring = (game, { x, y, radius }, color) => draw(game, fx => fx.ring(x, y, radius, color));

// --- 長矛加速術：金色染色＋殘影（同騎士雙手劍加速） ---
function goldTint(base) {
  const r = (base >> 16) & 255, g = (base >> 8) & 255, b = base & 255;
  return (r << 16) | (Math.round(g * 218 / 255) << 8) | Math.round(b * 37 / 255);
}

function restoreGold(state) {
  for (const [sprite, record] of state.layers) {
    if (!sprite.destroyed && sprite.tint === record.applied) sprite.tint = record.base;
  }
  state.layers.clear();
}

function applyGold(game, state) {
  const sprites = game.player?.sprite?.sprites;
  const current = new Set(typeof sprites?.values === "function" ? sprites.values() : []);
  for (const [sprite, record] of state.layers) {
    if (current.has(sprite)) continue;
    if (!sprite.destroyed && sprite.tint === record.applied) sprite.tint = record.base;
    state.layers.delete(sprite);
  }
  for (const sprite of current) {
    if (!sprite || sprite.destroyed || typeof sprite.tint !== "number") continue;
    let record = state.layers.get(sprite);
    if (record && sprite.tint === record.applied) continue;
    const base = sprite.tint & 0xffffff;
    record = { base, applied: base === 0xffffff ? GOLD : goldTint(base) };
    sprite.tint = record.applied;
    state.layers.set(sprite, record);
  }
}

function spawnQuickenAfterimage(game) {
  if (game.mochiVisualOnly || !visualNative?.Container || !visualNative?.Sprite || typeof game.addFx !== "function") return;
  const player = game.player;
  const sprites = player?.sprite?.sprites;
  const sources = typeof sprites?.values === "function" ? [...sprites.values()] : [];
  if (!sources.length) return;

  const view = new visualNative.Container();
  let copied = 0;
  for (const src of sources) {
    if (!src || src.destroyed || !src.texture || src.visible === false) continue;
    try {
      const ghost = new visualNative.Sprite(src.texture);
      if (src.anchor && ghost.anchor?.set) ghost.anchor.set(src.anchor.x ?? 0.5, src.anchor.y ?? 1);
      if (src.scale && ghost.scale?.set) ghost.scale.set(src.scale.x, src.scale.y);
      ghost.x = src.x ?? 0;
      ghost.y = src.y ?? 0;
      ghost.rotation = src.rotation ?? 0;
      ghost.tint = GOLD;
      ghost.alpha = (typeof src.alpha === "number" ? src.alpha : 1) * 0.55;
      view.addChild(ghost);
      copied++;
    } catch { /* 略過單一圖層 */ }
  }
  if (!copied) {
    view.destroy({ children: true });
    return;
  }

  const totalLifeMs = DURATIONS.quickenAfterimageLife * 1000;
  let life = totalLifeMs;
  const ax = player.x, ay = player.y;
  game.addFx({
    view,
    __mochiNinjaFx: true,
    upright: true,
    anchor: { x: ax, y: ay },
    lift: 0,
    update(delta) {
      life -= Math.max(0, Number(delta) || 0);
      const t = Math.max(0, life / totalLifeMs);
      view.alpha = t * 0.55;
      return life <= 0 || game.state === "over";
    },
    destroy() {
      view.destroy({ children: true });
    }
  });
}

function showSpearGold(game) {
  if (game.mochiVisualOnly || !visualNative?.Container || typeof game.addFx !== "function") return;
  const canShow = () => SPEAR_WEAPONS.includes(game.loadout?.weapon?.wtype);
  const existing = spearQuickenTint.get(game);
  if (existing) {
    if (canShow()) applyGold(game, existing);
    return;
  }
  const state = { layers: new Map(), afterimageCd: 0 };
  const view = new visualNative.Container();
  const effect = {
    view, __mochiNinjaFx: true, upright: true,
    anchor: { x: game.player.x, y: game.player.y }, lift: 0,
    update(delta) {
      try {
        if (game.player?.dead || game.state === "over" || !(game.buffValue("crusaderSpearQuicken") > 0)) return true;
        if (canShow()) {
          applyGold(game, state);
          state.afterimageCd -= Math.max(0, Number(delta) || 0);
          if (state.afterimageCd <= 0) {
            state.afterimageCd = DURATIONS.quickenAfterimageInterval * 1000;
            spawnQuickenAfterimage(game);
          }
        } else {
          restoreGold(state);
        }
        return false;
      } catch (error) { onError(error); return true; }
    },
    destroy() {
      try { restoreGold(state); }
      finally {
        if (spearQuickenTint.get(game) === state) spearQuickenTint.delete(game);
        view.destroy({ children: true });
      }
    }
  };
  spearQuickenTint.set(game, state);
  try {
    game.addFx(effect);
    if (canShow()) applyGold(game, state);
  } catch (error) { effect.destroy(); throw error; }
}

// 貼地長方形攻擊範圍顯示（Pixi v8 Graphics 優先，備援 Sprite+Canvas，最後才退回窄扇形）
let rectTextureCanvas = null;
function getRectCanvas() {
  if (rectTextureCanvas || typeof document === "undefined") return rectTextureCanvas;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 32;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(255, 232, 133, 0.24)";
    ctx.fillRect(1, 1, 126, 30);
    ctx.strokeStyle = "rgba(255, 243, 176, 0.9)";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, 126, 30);
  }
  rectTextureCanvas = canvas;
  return rectTextureCanvas;
}

function drawGroundRect(game, { x, y, direction, length, halfWidth, color = 0xffe885, border = 0xfff3b0, duration = DURATIONS.spearLineThrust }) {
  if (game.mochiVisualOnly || typeof game.addFx !== "function") return false;
  if (typeof game.fxRoom === "function" && !game.fxRoom()) return true;
  try {
    const GraphicsCtor = visualNative?.Graphics ?? visualNative?.PIXI?.Graphics;
    const SpriteCtor = visualNative?.Sprite ?? visualNative?.Pt ?? visualNative?.PIXI?.Sprite;
    let view = null;

    if (GraphicsCtor) {
      const g = new GraphicsCtor();
      g.rect(0, -halfWidth, length, halfWidth * 2)
        .fill({ color, alpha: 0.24 })
        .stroke({ width: 2, color: border, alpha: 0.9 });
      g.rotation = angle(direction);
      view = g;
    } else if (SpriteCtor && typeof SpriteCtor.from === "function") {
      const canvas = getRectCanvas();
      if (canvas) {
        const sprite = SpriteCtor.from(canvas);
        sprite.anchor?.set?.(0, 0.5);
        sprite.width = length;
        sprite.height = halfWidth * 2;
        sprite.rotation = angle(direction);
        view = sprite;
      }
    }

    if (!view) return false;

    let elapsed = 0;
    game.addFx({
      view,
      anchor: { x, y },
      upright: false,
      update(dtMs) {
        elapsed += dtMs / 1000;
        const progress = Math.min(1, elapsed / duration);
        view.alpha = 1 - progress;
        if (elapsed >= duration) {
          view.destroy?.();
          return true;
        }
        return false;
      }
    });
    return true;
  } catch (error) {
    onError(error);
    return false;
  }
}

// Trust
// One texture set shared by all arrows. The native projectile handles position,
// camera projection, rotation, collision and disposal. Keep its normal sprite
// as a fallback if the sheet is still loading or unavailable.
let arrowImage, arrowFrames;
function prepareArrow() {
  if (arrowImage || typeof Image !== "function") return;
  arrowImage = new Image();
  arrowImage.src = new URL("../../assets/crusader-fx/sacred_armament_arrow.png", import.meta.url).href;
}

export function showSacredArrow(projectile) {
  try {
    prepareArrow();
    if (!arrowFrames) {
      const Sprite = visualNative?.Sprite;
      if (!Sprite?.from || !arrowImage?.complete || arrowImage.naturalWidth !== 1024 ||
          arrowImage.naturalHeight !== 768) return;
      arrowFrames = Array.from({ length: 12 }, (_, i) => {
        const cell = crossCanvas(256, 256);
        cell.getContext("2d").drawImage(arrowImage, i % 4 * 256, Math.floor(i / 4) * 256,
          256, 256, 0, 0, 256, 256);
        const sprite = Sprite.from(cell);
        const texture = sprite.texture;
        sprite.destroy({ texture: false, textureSource: false });
        return texture;
      });
    }
    const view = projectile.view;
    projectile.baseScale = .49;
    view.scale.set(projectile.baseScale);
    view.texture = arrowFrames[0];
    const update = view.update?.bind(view);
    view.update = ms => {
      update?.(ms);
      const fade = Math.min(DURATIONS.sacredArrowFade, projectile.maxLife * .35);
      const elapsed = projectile.maxLife - projectile.life;
      const frame = projectile.life > fade
        ? Math.min(8, Math.floor(9 * elapsed / (projectile.maxLife - fade)))
        : 9 + Math.floor(3 * (1 - projectile.life / Math.max(.001, fade)));
      view.texture = arrowFrames[Math.max(0, Math.min(11, frame))];
    };
  } catch (error) { onError(error); }
}

// Trust and Auto Guard atlases are shared across all casters and enemies. Effects own their
// sprites only. No per-enemy canvas drawing or per-frame texture uploads.
const trustFiles = {
  guardGold: "auto_guard_contact_gold", lightGold: "shield_of_light_contact_gold", reflectSingle: "reflect_shield_single",
  reflectCore: "reflect_shield_contact",
  reflectCast: "reflect_shield_cast", reflectCrest: "reflect_shield_crest",
  reflectTrail: "reflect_shield_orbit", reflectBlock: "reflect_shield_block",
  reflectHit: "reflect_shield_hit", reflectWave: "reflect_shield_wave",
  lightCast: "shield_of_light_cast", lightCrest: "shield_of_light_crest",
  lightTrail: "shield_of_light_orbit", lightBlock: "shield_of_light_block",
  lightHeal: "shield_of_light_heal",
  graceLight: "divine_grace_light", graceTrim: "divine_grace_trim",
  graceStacks: "divine_grace_stacks",
  guardCast: "auto_guard_cast", guardCrest: "auto_guard_crest",
  guardTrail: "auto_guard_orbit", guardBlock: "auto_guard_block",
  cast: "trust_cast", grace: "trust_grace", mark: "demon_bane_mark",
  smite: "demon_bane_smite", shield: "divine_protection", absorb: "divine_absorb"
};
const trustImages = new Map();
const trustObjects = new WeakMap();

function prepareTrust() {
  if (typeof Image !== "function") return;
  for (const [name, file] of Object.entries(trustFiles)) {
    if (trustImages.has(name)) continue;
    const image = new Image();
    const slot = { image, frames: [], failed: false };
    trustImages.set(name, slot);
    image.onerror = () => { slot.failed = true; onError(new Error("Cannot load " + file)); };
    image.src = new URL("../../assets/crusader-fx/" + file + ".png", import.meta.url).href;
  }
}

function trustTexture(slot, i) {
  if (slot.frames[i]) return slot.frames[i];
  const cell = crossCanvas(256, 256);
  cell.getContext("2d").drawImage(slot.image, i % 4 * 256, (i >> 2) * 256, 256, 256, 0, 0, 256, 256);
  const src = visualNative.Sprite.from(cell);
  const texture = src.texture;
  src.destroy({ texture: false, textureSource: false });
  return slot.frames[i] = texture;
}

// Fractional frames blend two neighboring cells. For persistent states, frame
// position represents the stack count or actual shield ratio, not elapsed time.
function trustLayer(game, owner, name, scale, priority = false) {
  if (game.mochiVisualOnly || !owner || !game.player || !game.addFx || !visualNative?.Sprite?.from ||
      !visualNative.Container || typeof document === "undefined") return;
  const stage = game.stageId;
  let slots = trustObjects.get(owner);
  if (!slots) trustObjects.set(owner, slots = {});
  const previous = slots[name];
  if (previous && previous.stage === stage && previous.game === game && !previous.view.destroyed)
    return previous;
  if (!priority && typeof game.fxRoom === "function" && !game.fxRoom()) return;
  prepareTrust();
  const sheet = trustImages.get(name);
  if (!sheet || sheet.failed) return;
  const view = new visualNative.Container();
  const fx = {
    view, game, stage, anchor: owner, upright: true, lift: 0,
    __mochiNinjaFx: true, sharedFx: true, age: 0, sprites: [], scale,
    draw(pair, position, alpha, x = 0, y = 0, flip = 1, overlay = null) {
      // The talent changes the art only. Reuse the same slots, anchors and animation.
      const source = overlay ? trustImages.get(overlay)
        : this.altSheet?.image.naturalWidth ? this.altSheet : sheet;
      if (!source || source.failed || !source.image.complete || !source.image.naturalWidth) return;
      const f = Math.max(0, Math.min(11, position)), left = Math.floor(f);
      const blend = f - left;
      for (let i = 0; i < 2; i++) {
        const idx = pair * 2 + i;
        let s = this.sprites[idx];
        const opacity = Math.min(1, alpha * (i ? blend : 1 - blend));
        if (opacity < .002) { if (s) s.visible = false; continue; }
        const texture = trustTexture(source, left + i);
        if (!s) {
          s = this.sprites[idx] = new visualNative.Sprite(texture);
          s.anchor.set(.5, name === "mark" || name === "guardTrail" || name === "reflectWave" ? .5 : 184 / 256);
          view.addChild(s);
        } else if (s.texture !== texture) s.texture = texture;
        s.visible = true;
        s.scale.set(this.scale * flip, this.scale);
        s.position.set(x, y);
        s.alpha = opacity;
      }
    },
    update(ms) {
      try {
        if (slots[name] !== this || view.destroyed || game.stageId !== stage || game.state === "over" ||
            game.player.dead || sheet.failed || (name === "mark" && (owner.dead || owner.removed || owner.hp <= 0))) return true;
        const dt = Math.max(0, +ms || 0) / 1000;
        this.age += dt;
        return this.paint(this.age, dt);
      } catch (error) { onError(error); return true; }
    },
    destroy() {
      if (slots[name] === this) delete slots[name];
      if (!view.destroyed) view.destroy({ children: true });
    }
  };
  slots[name] = fx;
  try { game.addFx(fx); } catch (error) { fx.destroy(); throw error; }
  return fx;
}

function trustBurst(fx, duration, flip = 1, dx = 0, dy = 0) {
  if (!fx) return;
  fx.age = 0;
  fx.paint = function (time) {
    if (time >= duration) return true;
    this.draw(0, 11 * time / duration, 1, dx, dy, flip);
    return false;
  };
  fx.paint(0);
}

export function showTrustCast(game) {
  try {
    const D = DURATIONS;
    const cast = trustLayer(game, game.player, "cast", .76, true);
    trustBurst(cast, D.trustCast);
    const grace = trustLayer(game, game.player, "grace", .76, true);
    if (!grace) return;
    grace.age = 0;
    grace.release = 0;
    grace.paint = function (t, dt) {
      if (game.buffValue("crusaderTrust") > 0) this.release = 0;
      else this.release += dt;
      if (this.release >= D.trustRelease) return true;
      const a = crossEase(t, D.trustCast) * (1 - crossEase(this.release, D.trustRelease));
      const phase = (t / D.trustGrace) % 1;
      this.draw(0, 11 * phase, .91 * a);
      this.draw(1, 11 * ((phase + .5) % 1), .72 * a, 0, 0, -1);
      return false;
    };
  } catch (error) { onError(error); }
}

function baneHeight(enemy) {
  const scale = enemy.def?.scale || 1;
  const height = enemy.sprite?.height || enemy.view?.height || 62 * scale;
  return Math.max(62, Math.min(260, height + 23));
}

export function showBaneMark(game, enemy, marks) {
  try {
    const fx = trustLayer(game, enemy, "mark", enemy.def?.boss ? .43 : .34, !!enemy.def?.boss);
    if (!fx) return;
    fx.lift = baneHeight(enemy);
    fx.from = fx.frame ?? 0;
    fx.goal = Math.min(6, 2 * ((marks.get(enemy) ?? 1) - 1));
    fx.changed = fx.age;
    if (fx.paint) return;
    fx.paint = function (t) {
      if (!marks.get(enemy)) return true;
      const p = crossEase(t - this.changed, DURATIONS.baneForm);
      const angle = Math.PI * 2 * t / DURATIONS.baneFloat;
      this.frame = this.from + (this.goal - this.from) * p;
      this.scale = (enemy.def?.boss ? .43 : .34) * (1 + .15 * Math.sin(p * Math.PI));
      this.draw(0, this.frame, enemy.hiddenUntil > game.time ? 0 : .95 + .05 * Math.cos(angle), 0, -2.4 * Math.sin(angle));
      return false;
    };
    fx.paint(0);
  } catch (error) { onError(error); }
}

export function showBaneSmite(game, enemy) {
  try {
    // A new stack can be applied before the next update. Remove only the
    // consumed mark, and keep the impact at the hit position even on a kill.
    const slots = trustObjects.get(enemy);
    if (slots?.mark) { slots.mark.view.visible = false; delete slots.mark; }
    const fx = trustLayer(game, enemy, "smite", enemy.def?.boss ? 1.05 : .88, !!enemy.def?.boss);
    if (!fx) return;
    fx.anchor = { x: enemy.x, y: enemy.y };
    fx.lift = Math.max(8, baneHeight(enemy) * .52 - 29 * fx.scale);
    trustBurst(fx, DURATIONS.baneSmite);
  } catch (error) { onError(error); }
}

export function showTrustShield(game, state, cap, source, absorbed = 0) {
  try {
    const D = DURATIONS;
    const fx = trustLayer(game, game.player, "shield", .73, true);
    if (!fx) return;
    const goal = Math.min(1, state.holyShield / Math.max(1, cap));
    if (!fx.paint) {
      fx.level = goal;
      fx.alpha = 0;
      fx.paint = function (t, dt) {
        const k = Math.min(1, dt / (this.goal > 0 ? D.protectionRise : D.protectionBreak));
        this.alpha = Math.max(0, Math.min(1, this.alpha + (this.goal > 0 ? k : -k)));
        if (this.goal <= 0 && this.alpha <= 0) return true;
        this.level += (this.goal - this.level) * (1 - Math.exp(-4 * k));
        const a = .90 + .08 * Math.sin(Math.PI * 2 * t / D.protectionBreath);
        this.draw(0, this.level * 8, a * this.alpha);
        return false;
      };
    }
    fx.goal = goal;
    if (absorbed > 0) {
      const impact = trustLayer(game, game.player, "absorb", .73, true);
      const dx = (source?.x ?? game.player.x) - game.player.x;
      const dy = (source?.y ?? game.player.y) - game.player.y;
      const side = dx < 0 ? -1 : 1;
      const vertical = Math.max(-1, Math.min(1, dy / (Math.hypot(dx, dy) || 1)));
      trustBurst(impact, D.protectionAbsorb, side, -side * 39 * vertical ** 2, 20 * vertical);
    }
  } catch (error) { onError(error); }
}

// One buildup per cast. Damage events never restart the light.
function crossEase(t, length) {
  const u = Math.max(0, Math.min(1, t / Math.max(.001, length)));
  return u * u * (3 - 2 * u);
}

function crossRise(t) {
  return crossEase(t - DURATIONS.grandCrossPillarDelay, DURATIONS.grandCrossWindup - DURATIONS.grandCrossPillarDelay);
}

function crossOpacity(t, duration, upright) {
  const fade = Math.min(duration, Math.max(.001, DURATIONS.grandCrossFade));
  const onset = upright ? crossRise(t) : .08 + .92 * crossEase(t, DURATIONS.grandCrossWindup);
  return onset * (1 - crossEase(t - (duration - fade), fade));
}

// The foot brightens from pale gold to white once, then warms as the light dies away.
// The ground layer retains its original color ramp.
function crossColor(t, duration) {
  const fade = Math.min(duration, Math.max(.001, DURATIONS.grandCrossFade));
  const intro = DURATIONS.grandCrossWindup;
  return crossEase(t - (duration - fade), fade * .58)
    - (1 - crossEase(t - intro * .33, intro * .67));
}

// Fully lit pillar poses occupy cells 3–8. Their local tips move independently.
// Traverse the strip once, anchored to cast time, without restarting at hits.
function curtainPose(t, duration) {
  const start = DURATIONS.grandCrossWindup * .6;
  const end = duration - DURATIONS.grandCrossFade * .5;
  return 3 + 5 * Math.max(0, Math.min(1, (t - start) / Math.max(.001, end - start)));
}

function paintCross(ctx, image, rise, color = 0, pose = null) {
  ctx.clearRect(0, 0, 256, 256);
  const first = pose == null ? 4 : Math.floor(pose);
  const second = pose == null ? (color < 0 ? 3 : 8) : Math.min(8, first + 1);
  const weight = pose == null ? Math.abs(color) : pose - first;
  if (weight < 1) {
    ctx.globalAlpha = 1 - weight;
    ctx.drawImage(image, (first % 4) * 256, (first >> 2) * 256, 256, 256, 0, 0, 256, 256);
  }
  if (weight > 0) {
    // Premultiplied interpolation keeps shared white pixels at constant opacity.
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = weight;
    ctx.drawImage(image, (second % 4) * 256, (second >> 2) * 256, 256, 256, 0, 0, 256, 256);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = 1;
  if (rise >= 1) return;
  const bottom = 186 * (1 - rise);
  const mask = ctx.createLinearGradient(0, bottom - 96, 0, bottom);
  mask.addColorStop(0, "rgba(255,255,255,0)");
  mask.addColorStop(1, "white");
  ctx.save();
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 256, 256);
  ctx.restore();
}


// Adaptive Grand Cross. b = one texel of the original 210-unit effect.
// Enlarge the footprint in b, never the distance above each projected edge.
const CROSS_UNIT = 210 / 96;
const CROSS_ISO = .62;
const crossCache = new Map();
function crossLayout(m) {
  const end = 96 * m * CROSS_ISO;
  const x = Math.ceil(96*m + 32), y = Math.ceil(end + 135);
  // Allocate only the projected bounding box. Limit very large texture uploads.
  const q = Math.min(1, 640 / x);
  const w = Math.ceil(x*q)*2, h = Math.ceil((y+end+18)*q);
  return { m, end, q, w, h, ox:w/2, oy:Math.ceil(y*q) };
}
function curtainFoot(x, m) {
  const a = Math.abs(x) / m;
  return CROSS_ISO * m * (a < 15 ? 96 :
    81 - Math.sqrt(Math.max(0, 66*66 - Math.max(0,81-a)**2)));
}
function crossStep(lo, hi, v) {
  const u = Math.max(0, Math.min(1,(v-lo)/(hi-lo)));
  return u*u*(3-2*u);
}
function strandProfile(x, pos, phase, front) {
  const s = Math.sin;
  const p = front ? -x+34 : x, t = front ? phase*.94+.42 : phase;
  const wave=s(.208*p+1.06*s(.114*p)+t*3.34);
  const counter=s(.397*p-.67*s(.22*p)-4.21*t);
  const fine=s(.83*p+.42*s(.24*p)+t*4.38);
  const silk=.49+.22*s(1.45*p+.6*s(p*.337)+1.83*t)+.14*s(.62*p-1.5*t)+.12*s(2.72*p+1.08*t);
  const v=6*s(.19*p+.9)+3.9*s(.379*p+1.2)+5.7*wave+3.2*counter+1.9*fine+5*silk;
  const shape=22*(1-crossStep(26,84,Math.abs(front?34-pos:pos)))-12;
  const w=.046*wave-.019*counter+.011*fine+.021*s(.31*p+1.64*t);
  const band=.54+.255*s(.196*x+.4*s(.27*x)+silk*.5)+.13*s(.418*x+.67)+.076*s(.62*x-.4)+.045*(silk-.5);
  const strand=.72*band+.28*silk;
  return { height:front ? 70+.61*(shape+v)+5*s(.124*x-2*phase) : 99+.55*(shape+v),
    white:(front?.56:.503)+w*.87+.058*(strand-.5), strand, silk };
}

// Cache the six moving poses, not every display frame. The intermediate
// poses are cross-faded in premultiplied alpha, once per display frame.
function crossCanvas(w,h) {
  const c = document.createElement('canvas');
  c.width=w; c.height=h;
  return c;
}
function curtainFrames(box, gold, density=1) {
  const id=[box.m.toFixed(6),+gold,density].join('/');
  let item=crossCache.get(id);
  if (!item) item={box,gold,density,id,poses:Array(6).fill(null)};
  crossCache.delete(id);
  crossCache.set(id,item);
  while(crossCache.size>2) crossCache.delete(crossCache.keys().next().value);
  if(item.poses.includes(null)) scheduleCurtain();
  return item;
}
function curtainPoseImage(item, n) {
  if (item.poses[n]) return item.poses[n];
  const {box, gold, density}=item, {w,h}=box;
  const surface=crossCanvas(w,h), ctx=surface.getContext('2d');
  const image=ctx.createImageData(w,h);
  drawCurtainColumns(box, gold, density, n/5, image.data);
  ctx.putImageData(image,0,0);
  return item.poses[n]=surface;
}

// Rasterize each visible column from two independent foot points. x/m locates
// the outline, x controls filament spacing. The front never stretches to fill
// the distance to the rear. End faces have separate, fixed-height gradients.
function drawCurtainColumns(box, gold, density, phase, pixels) {
  const {w,h,q,ox,oy,m,end}=box;
  const span=96*m, half=15*m;
  const {min,max,abs,sin,exp}=Math, E=crossStep;
  for(let i=0;i<w;i++) {
    const x=(i+.5-ox)/q, a=abs(x), dx=a-span, inset=a-half;
    if(dx>20) continue;
    const base=curtainFoot(x,m), u=x*density;
    const rear=strandProfile(u,x/m,phase,false), front=strandProfile(u,x/m,phase,true);
    const s=rear.silk;
    const cords=.47+.21*sin(u*1.42+.86*sin(.42*u)+.35*s)+.15*sin(2.48*u+.9)+.12*sin(.58*u+.44)+.28*(s-.5);
    const rays=cords*cords, tip=72+12*sin(.55*u+1.3)+25*s;
    const side=E(.9,-2.1,dx), rim=exp(-dx*dx*.32), fringe=exp(-dx*dx*.027);
    const lip=exp(-inset*inset*.37), inside=inset<0;
    const mask=E(-1,4,inset), blur=E(10,-1,dx);
    const sh=front.height+(inside?4:0), rh=rear.height;
    const start=max(0,Math.floor(oy-q*((abs(inset)<3.5?end:base)+156)));
    const stop=min(h,Math.ceil(oy+q*((abs(inset)<3.5?end:base)+16)));
    for(let j=start;j<stop;j++){
      const y=(j+.5-oy)/q, dr=-base-y, df=base-y;
      let back=0,bg=0,bb=0,near=0,ng=0,nb=0;
      if(inside) {
        if(dr>=-8 && dr<111){
          const f=E(-.71,.45,dr),air=E(tip,9,dr);
          const shaft=(.21+.48*rays+.09*s)*air+.28*exp(-dr*dr/225);
          const edge=.83*exp(-((dr-.5)**2)/1.28);
          back=edge+(1-edge)*min(1,f*(shaft+.23*rays*E(107,12,dr)+.32*E(8,0,dr))+.17*E(6,0,abs(dr)));
          bg=.033*E(0,14,dr);bb=.057+.164*E(0,18,dr);
        }
        if(df>=-6 && df<115){
          near=E(-2,1.1,df)*(.19+.46*front.silk*front.silk+.57*E(33,3,df))*E(sh*1.34,13,df);
          near+=.32*E(3,0,abs(df));
          near*=1-.89*E(13,-6,y);
          ng=.012;nb=.095+.16*E(2,45,df);
        }
      } else {
        if(dr>=-10 && dr<rh*1.49){
          const v=dr/rh, p=E(.585,.875,v), z=E(rear.white-.041,rear.white+.135,v);
          const veil=1-E(rear.white+.05,1.26+.15*rear.strand,v);
          back=(.951+.068*(s-.48)-.028*z)*veil*(1+E(.32,.94,v)*(rear.strand-.565)*1.45);
          back=side*min(1,back)*E(-2,1.4,dr)*E(1.48,1.02,v);
          back+=(1-back)*blur*(.19*E(.43,0,abs(v-.79))+.61*E(6,0,abs(dr)));
          bg=.003+.039*z+.176*p;bb=.012+.137*z+.085*p;
        }
        if(df>=-12 && df<sh*1.49){
          const v=df/sh,p=E(.585,.875,v),z=E(front.white-.041,front.white+.135,v);
          const veil=1-E(front.white+.05,1.26+.15*front.strand,v+.04);
          near=(.81+.068*(front.silk-.48)-.028*z)*veil*(1+E(.32,.94,v)*(front.strand-.565)*1.45);
          near=side*min(1,near+.2*E(8,0,abs(df)))*E(-1.6,1.5,df)*E(1.44,.98,v);
          near+=(1-near)*blur*(.69*E(4,0,abs(df))+.17*E(12,0,abs(df)));
          ng=.62*(.003+.039*z+.176*p);nb=.62*(.012+.137*z+.085*p);
        }
        if(mask<1) {
          const cut=1-(1-mask)*.48*E(.31*end,-.3*end,y)*E(-end,-.62*end,y);
          back*=cut;near*=cut;
        }
      }
      if (abs(inset)<3.5) {
        const r=E(-6,0,-end-y)*E(93,1,-end-y);
        const f=E(-1.5,2,end-y)*E(0,59,max(0,abs(y)-end+59))*E(104,0,end-y);
        const seam=lip*(.74*r+.56*f+.14*E(2.5,0,max(0,abs(y)-end))+.36*E(4,0,abs(abs(y)-end)));
        back+=(1-back)*min(1,seam);
      }
      if (!inside && df>0) near+=(1-near)*.47*side*E(.62,.2,df/sh);
      if(dx>-14) {
        const edge=(.66*rim+.35*fringe)*E(-1,2,df)*E(109,62,dr);
        back+=(1-back)*edge;
      }
      const far=back*(1-near);
      let alpha=near+far;
      if(alpha<.001) continue;
      const overlap=near*back;
      let g=(ng*near+bg*far)/alpha*(1-.93*E(.045,.42,overlap));
      let b=(nb*near+bb*far)/alpha*(1-.86*E(.05,.47,overlap));
      alpha+=(1-alpha)*.71*E(.02,.39,overlap);
      if(gold){
        const edge=min(1,g*2.6+b*.72), amber=1-(1-edge)*E(.38,1,alpha);
        g=.022+.226*amber+.044*edge*edge;
        b=.101+.493*amber+.066*edge;
      }
      const k=4*(j*w+i);
      pixels[k]=255;pixels[k+1]=255*(1-g);pixels[k+2]=255*(1-b);pixels[k+3]=255*alpha;
    }
  }
}
function paintAdaptive(ctx, frames, rise, pose) {
  const {w,h,oy,end,q}=frames.box;
  const n=Math.min(5,Math.max(0,pose-3)), first=Math.floor(n), frac=n-first;
  ctx.clearRect(0,0,w,h);
  ctx.save();
  ctx.globalAlpha=1-frac;
  ctx.drawImage(curtainPoseImage(frames,first),0,0);
  if(frac>0){
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=frac;
    ctx.drawImage(curtainPoseImage(frames,first+1),0,0);
  }
  if(rise<1){
    const bottom=(oy+q*2)*(1-rise),width=(96+Math.max(0,end-59.52))*q;
    const grad=ctx.createLinearGradient(0,bottom-width,0,bottom);
    grad.addColorStop(0,'transparent');grad.addColorStop(1,'white');
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=grad;ctx.globalAlpha=1;
    ctx.fillRect(0,0,w,h);
  }
  ctx.restore();
}

// Reserve at most two footprints. Bake on a worker during the native cast.
// CSP-restricted browsers can bake one pose at a time on the idle queue.
let crossBaker=null, crossBusy=false;
function storeCurtainPixels(item,n,pixels) {
  const {w,h}=item.box;
  const surface=crossCanvas(w,h), ctx=surface.getContext('2d');
  const image=ctx.createImageData(w,h);
  image.data.set(pixels);
  ctx.putImageData(image,0,0);
  return item.poses[n]=surface;
}
function scheduleCurtain() {
  if(crossBusy || typeof window==='undefined')return;
  const item=Array.from(crossCache.values()).reverse().find(o=>o.poses.includes(null));
  if(!item)return;
  const n=item.poses.indexOf(null);
  if(crossBaker===null) {
    crossBaker=false;
    if(typeof Worker==='function' && typeof Blob==='function') {
      try {
        const src='const CROSS_ISO='+CROSS_ISO+';\n'+
          [curtainFoot,crossStep,strandProfile,drawCurtainColumns].map(fn=>fn.toString()).join('\n')+
          '\nonmessage=({data:d})=>{const p=new Uint8ClampedArray(d.box.w*d.box.h*4);'+
          drawCurtainColumns.name+'(d.box,d.gold,d.density,d.n/5,p);postMessage(p,[p.buffer]);}';
        const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'}));
        try {crossBaker=new Worker(url);} finally {URL.revokeObjectURL(url);}
      } catch (_) {crossBaker=false;}
    }
  }
  const {box,gold,density,id}=item;
  const current=()=>crossCache.get(id)===item && !item.poses[n];
  const done=()=>{crossBusy=false;scheduleCurtain();};
  crossBusy=true;
  if(crossBaker) {
    const worker=crossBaker;
    const failed=()=>{
      worker.terminate();crossBaker=false;done();
    };
    worker.onerror=failed;
    worker.onmessage=event=>{
      try {if(current())storeCurtainPixels(item,n,event.data);}
      catch (err){crossCache.delete(id);onError(err);}
      done();
    };
    try {worker.postMessage({box,gold,density,n});}catch(_){failed();}
  } else {
    const run=()=>{
      try{if(current())curtainPoseImage(item,n);}
      catch(err){crossCache.delete(id);onError(err);}
      done();
    };
    if(window.requestIdleCallback)window.requestIdleCallback(run,{timeout:120});
    else window.setTimeout(run,16);
  }
}
export function prepareGrandCrossRange(game,range) {
  if (game.mochiVisualOnly || typeof window==='undefined' || !(range>210)) return;
  try { curtainFrames(crossLayout(range/210),!!game.stats?.ext?.crusaderGoldenCross,CROSS_DETAIL.strands); }
  catch(error){onError(error);}
}

// Golden Cross ornament layer. World-space ground tracery is projected once.
// Tracery and airborne lights share the upright anchor at (128, 184).
function goldenOrnaments(c, t, main, sigils = true, dust = true, box = null, amount = 1) {
  const {sin,PI,pow} = Math;
  const D = DURATIONS;
  const m=box?.m??1, q=box?.q??1;
  c.clearRect(0,0,box?.w??256,box?.h??256);
  if (t < 0 || t >= main) return;
  const fall = 1-crossEase(t-main+D.grandCrossFade,D.grandCrossFade);
  const seed = i => { const v=sin(i*971.227+42.121)*42771.17; return v-Math.floor(v); };
  function glow(x,y,r,a) {
    if (a<.01) return;
    const grad=c.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,'#fffff0');grad.addColorStop(.18,'#ffed96d0');
    grad.addColorStop(.48,'#ffad344b');grad.addColorStop(1,'#ff8e1200');
    c.globalAlpha=a;c.fillStyle=grad;c.fillRect(x-r,y-r,r*2,r*2);
  }
  function ink(width,tint,alpha) {
    c.lineWidth=width/strokeScale;c.strokeStyle=tint;c.globalAlpha=alpha;c.stroke();
  }
  function star(x,y,r,a,axis=1) {
    if(a<.012)return;
    glow(x,y,r*1.37,a*.72);
    c.save();c.translate(x,y);c.scale(1,axis);
    c.beginPath(); c.moveTo(0,-r);
    for(let k=0;k<4;k++){c.quadraticCurveTo(r*.062,-r*.062,r,0);c.rotate(PI/2);}
    c.closePath();c.fillStyle='#fffef5';c.globalAlpha=a;c.fill();
    c.restore();
  }
  let strokeScale=1;
  c.save();c.translate(box?.ox??128,box?.oy??184);c.scale(q,q);
  c.lineJoin='round';c.lineCap='round';
  const light=crossEase(t,D.goldenCrossTrace)*fall;
  if (sigils && light>0) {
    c.save();c.scale(m,m*.62);strokeScale=m;
    const radius=12+105*crossEase(t,D.goldenCrossTrace);
    if(radius<104){c.beginPath();c.arc(0,0,radius,0,PI*2);c.clip();}
    for(let arm=0;arm<4;arm++){
      const a=light*(arm===3?.46:1);
      // An inset pair of lancets, edged in softened amber and ivory.
      c.beginPath();
      c.moveTo(16,12);c.lineTo(76,12);c.quadraticCurveTo(86,12,93,0);
      c.quadraticCurveTo(86,-12,76,-12);c.lineTo(16,-12);
      c.moveTo(26,8.6);c.bezierCurveTo(46,8.6,63,9.3,74,0);
      c.bezierCurveTo(63,-9.3,46,-8.6,26,-8.6);
      c.moveTo(41,0);c.quadraticCurveTo(58,9,67,0);c.quadraticCurveTo(58,-9,41,0);
      c.moveTo(29,0);c.lineTo(51,0);
      ink(3.7,'#ffb634',a*.23);ink(1.7,'#ce7423',a*.59);ink(.72,'#fffbe2',a*.97);
      c.beginPath();
      c.moveTo(15,64);c.bezierCurveTo(14,34,34,14,64,15);
      c.moveTo(15,44);c.quadraticCurveTo(33,33,44,15);
      c.moveTo(15,20);c.bezierCurveTo(26,19,25,26,27,27);
      c.bezierCurveTo(24,26,19,27,20,15);
      ink(3.2,'#f7a23d',light*.23);ink(1.6,'#e38e23',light*.62);ink(.68,'#fffcea',light);
      c.beginPath();c.moveTo(70,0);c.lineTo(80,-8.2);c.lineTo(90,0);c.lineTo(80,8.2);c.closePath();
      c.globalAlpha=.77*a;c.fillStyle='#e99221';c.fill();
      ink(1.2,'#fff7c6',a);
      c.beginPath();c.moveTo(74,0);c.lineTo(80,-4.5);c.lineTo(86,0);c.lineTo(80,4.5);c.closePath();
      c.globalAlpha=a;c.fillStyle='#fff8bd';c.fill();
      star(80,0,4.4/m,a,1.54);
      c.rotate(PI/2);
    }
    c.restore();
  }
  strokeScale=1;
  const spread=crossEase(t-D.goldenCrossTrace,D.grandCrossWindup-D.goldenCrossTrace);
  const open=spread*fall;
  if(dust) {
    for(let i=0;i<Math.round(73*amount*(1+.5*(m-1)));i++){
      const n=8*i+3,sign=i%2?1:-1;
      const age=(t/D.goldenCrossMoteLife*(.79+.45*seed(n))+seed(n+1))%1;
      const veil=sin(PI*age);
      const px=22+87*seed(n+2), offset=(i%4<2?-1:1)*curtainFoot(px,1)*(m-1);
      const x=sign*(px*m+4*sin(3*age+n)), y=offset+28*seed(n+3)-age*(122+51*seed(n+4));
      const a=veil*light;
      const r=1.1+.59*seed(n+5);
      if(y-offset < -168 || a<.015)continue;
      glow(x,y,3.45*r,a*.72);
      if(i%6===0){
        c.beginPath();c.moveTo(x,y);c.lineTo(x-.68*sign,y+8*r);ink(.65,'#ffe18c',a*.89);
      }
      c.fillStyle='#fffef0';c.globalAlpha=a;c.beginPath();c.arc(x,y,r,0,2*PI);c.fill();
    }
    for(let i=0;i<Math.round(15*amount*(1+.5*(m-1)));i++){
      const sign=i%2?1:-1;
      const age=(t/D.goldenCrossSparkLife+seed(212+i))%1;
      const v=pow(sin(PI*age),5);
      const px=30+79*seed(i+49);
      star(sign*px*m, -7-121*seed(i+62)-age*17-curtainFoot(px,1)*(m-1), (3.6+3*seed(i+96))*(.54+.46*v),v*open,1.42);
    }
  }
  c.restore();
}

let crossSheets;
function prepareCrossSheets() {
  if (crossSheets || typeof Image !== "function") return;
  crossSheets = [grandCrossAtlas, grandCrossPillarAtlas, goldenCrossAtlas, goldenCrossPillarAtlas].map(atlas => {
    const image = new Image();
    image.src = new URL("../../" + atlas.texture, import.meta.url).href;
    return image;
  });
}

function smoothGrandCross(game, x, y, scale, atlases, durations, isGolden) {
  const Sprite = visualNative?.Sprite ?? visualNative?.PIXI?.Sprite;
  const Container = visualNative?.Container ?? visualNative?.PIXI?.Container;
  if (!Container || !Sprite?.from || !game.addFx || typeof document === "undefined") return false;
  prepareCrossSheets();
  const pair = isGolden ? crossSheets?.slice(2) : crossSheets?.slice(0, 2);
  const ready=pair?.every(img => img.complete && img.naturalWidth === 1024 && img.naturalHeight === 768);
  if (!ready && scale<=CROSS_UNIT) return false;

  const box=scale>CROSS_UNIT || (scale===CROSS_UNIT && CROSS_DETAIL.strands!==1) ? crossLayout(scale/CROSS_UNIT) : null;
  const frames=box ? curtainFrames(box,isGolden,CROSS_DETAIL.strands) : null;
  const layers = [];
  try {
    const main = Math.max(...durations);
    if (isGolden) {
      atlases = [...atlases, goldenGloryAtlas];
      durations = [...durations, main];
    }
    for (const [index, atlas] of atlases.entries()) {
      if (!ready && !index) continue;
      const ornament = atlas === goldenGloryAtlas;
      const upright = index !== 0;
      const image = pair?.[index];
      const total = durations[index] * 1000;
      const surface = document.createElement("canvas");
      const adaptive=upright && box;
      surface.width=adaptive?box.w:256;
      surface.height=adaptive?box.h:256;
      const ctx = surface.getContext("2d");
      if (!ctx) throw new Error("Grand Cross needs Canvas 2D");
      if (!ornament && !adaptive) paintCross(ctx, image, 1);
      const sprite = Sprite.from(surface);
      const texture = sprite.texture;
      const source = texture.source ?? texture.baseTexture;
      const dynamic = typeof source?.update === "function" && (upright || !isGolden);
      let lastRise = 1, lastColor = 0, lastPose = null;
      function refresh(t) {
        if (!dynamic) return;
        if (ornament) {
          goldenOrnaments(ctx, t, main, true, true, box,CROSS_DETAIL.particles);
          source.update();
          return;
        }
        const rise = upright ? crossRise(t) : 1;
        const color = isGolden || upright ? 0 : crossColor(t, durations[index]);
        const pose = upright ? curtainPose(t, durations[index]) : null;
        if (rise === lastRise && color === lastColor && pose === lastPose) return;
        if(adaptive) {
          if(rise<=0)return;
          paintAdaptive(ctx,frames,rise,pose);
        } else paintCross(ctx, image, rise, color, pose);
        lastPose = pose;
        source.update();
        lastRise = rise;
        lastColor = color;
      }
      if (!ornament) refresh(0);
      sprite.alpha = ornament ? 1 : crossOpacity(0, durations[index], upright);
      const view = new Container();
      let elapsed = 0, disposed = false;
      function release() {
        if (disposed) return;
        disposed = true;
        if (!texture.destroyed) texture.destroy(true);
      }
      const effect = {
        view, anchor: { x, y }, upright, lift: 0, __mochiNinjaFx: true, sharedFx: true,
        update(deltaMs) {
          if (disposed || game.state === "over" || view.destroyed) return true;
          elapsed += Math.max(0, Number(deltaMs) || 0);
          const t = elapsed / 1000;
          if (!ornament) sprite.alpha = crossOpacity(t, durations[index], upright);
          if (elapsed < total) {
            try { refresh(t); }
            catch (error) { onError(error); view.visible = false; return true; }
          }
          if (elapsed >= total) { view.visible = false; return true; }
          return false;
        },
        destroy() {
          if (!view.destroyed) view.destroy({ children: true });
          release();
        }
      };
      layers.push(effect);
      if ((ornament || adaptive) && !dynamic) throw new Error("Grand Cross requires a dynamic texture");
      if (!view.once) throw new Error("Missing texture cleanup hook");
      if(adaptive) {
        sprite.anchor.set(box.ox/box.w,box.oy/box.h);
        sprite.scale.set(CROSS_UNIT/box.q,CROSS_UNIT/box.q);
      } else {
        sprite.anchor.set(atlas.originX / 256, atlas.originY / 256);
        sprite.scale.set(scale, scale);
      }
      view.addChild(sprite);
      // The engine may destroy the view directly when update() returns true.
      view.once("destroyed", release);
    }
    if (!ready) playAtlas(game, atlases[0], {
      anchor:{x,y}, lift:0, scale, fps:atlases[0].frameCount/durations[0]
    }, e=>{e.upright=false;},true);
    for (const layer of layers) game.addFx(layer);
    return true;
  } catch (err) {
    for (const layer of layers) layer.destroy();
    onError(err);
    return false;
  }
}

// Grand Cross（基礎：淡金起手、白光核心與暖色光絲；點出黃金十字架天賦時切換為帝王金光）
export function showGrandCrossCast(game, { x, y, range }) {
  const isGolden = Boolean(game?.stats?.ext?.crusaderGoldenCross);
  if (game.mochiVisualOnly) return;
  const groundAtlas = isGolden ? goldenCrossAtlas : grandCrossAtlas;
  const pillarAtlas = isGolden ? goldenCrossPillarAtlas : grandCrossPillarAtlas;
  const durations = isGolden
    ? [DURATIONS.goldenCrossGround, DURATIONS.goldenCrossPillar]
    : [DURATIONS.grandCrossGround, DURATIONS.grandCrossPillar];
  const scale = Math.max(1, range / 96);
  try {
    if (smoothGrandCross(game, x, y, scale, [groundAtlas, pillarAtlas], durations, isGolden)) return;
  } catch (error) { onError(error); }

  // Grid fallback builds up in 0–2, holds in 3–8 and fades in 9–11.

  // 1. 貼地十字與四角弧面
  const groundOk = playAtlas(game, groundAtlas, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: groundAtlas.frameCount / durations[0]
  }, e => { e.upright = false; }, true);

  if (!groundOk) {
    ring(game, { x, y, radius: range }, isGolden ? 0xffc83d : 0xffffff);
  }

  // 2. 垂直聖光幕，基準線與地面投影中心重合。
  playAtlas(game, pillarAtlas, {
    anchor: { x, y },
    lift: 0,
    scale,
    fps: pillarAtlas.frameCount / durations[1]
  }, e => { e.upright = true; }, true);

  // 3. 聖紋已依 0.62 投影，與光塵共用直立圖集。
  if (isGolden) playAtlas(game, goldenGloryAtlas, {
    anchor: { x, y }, lift: 0, scale,
    fps: goldenGloryAtlas.frameCount / Math.max(...durations)
  }, e => { e.upright = true; }, true);
}

// World distances are independent of range. Only the footprint and shockwave
// radius use the area bonus. Ground projection is applied by the engine once.
const holyPalette = [
  ['#ffffff','#fafcff','#d8e7ff','#9ab6ef','#485481'],
  ['#fffefa','#fff6cb','#ffda80','#ff992a','#a7490e']
];
const lightSeed = n => {const k=Math.sin(n*971.71+.93)*39312.23;return k-Math.floor(k)};
function lightHaze(c,x,y,r,color,a) {
  if(a<=.001 || r<.1)return;
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(.28,color+'b8');g.addColorStop(.63,color+'38');g.addColorStop(1,color+'00');
  c.globalAlpha=Math.min(1,a);c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function lightLine(c,w,color,a) {
  c.lineWidth=w;c.strokeStyle=color;c.globalAlpha=Math.max(0,Math.min(1,a));c.stroke();
}
function lightStar(c,x,y,rx,ry,p,a) {
  if(a<.003)return;
  lightHaze(c,x,y,rx*.9+3,p[2],a*.56);
  c.save();c.translate(x,y);c.scale(rx,ry);c.beginPath();c.moveTo(0,-1);
  const k=rx>20?.026:.079;
  c.bezierCurveTo(k,-.09,.09,-k,1,0);c.bezierCurveTo(.09,k,k,.09,0,1);
  c.bezierCurveTo(-k,.09,-.09,k,-1,0);c.bezierCurveTo(-.09,-k,-k,-.09,0,-1);
  const fade=c.createRadialGradient(0,0,0,0,0,1);
  fade.addColorStop(0,p[0]);fade.addColorStop(.25,p[0]);fade.addColorStop(.72,p[1]+'ae');fade.addColorStop(1,p[1]+'00');
  c.fillStyle=fade;c.globalAlpha=a;c.fill();c.restore();
}
function lightDot(c,x,y,r,p,a) {
  if(a<=.01)return;
  lightHaze(c,x,y,r*4.8,p[2],a*.7);
  c.fillStyle=p[0];c.globalAlpha=a;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
function sanctuaryPath(c,r,inset) {
  // Same four concave 66-unit quadrants and flat ends as Grand Cross.
  const a=r*15/96-inset,b=r*81/96,h=r-inset;
  const quarter=Math.PI/2;
  c.beginPath();c.moveTo(h,-a);c.lineTo(h,a);c.lineTo(b,a);
  c.arc(b,b,b-a,-quarter,-Math.PI,true);
  c.lineTo(a,h);c.lineTo(-a,h);c.lineTo(-a,b);
  c.arc(-b,b,b-a,0,-quarter,true);
  c.lineTo(-h,a);c.lineTo(-h,-a);c.lineTo(-b,-a);
  c.arc(-b,-b,b-a,quarter,0,true);
  c.lineTo(-a,-h);c.lineTo(a,-h);c.lineTo(a,-b);
  c.arc(b,-b,b-a,Math.PI,quarter,true);
  c.closePath();
}
function traceSilver(c,w,opacity) {
  lightLine(c,w+11,'#8aaef6',.10*opacity);
  lightLine(c,w+5,'#a7cbff',.19*opacity);
  lightLine(c,w+1.8,'#c1d8ff',.49*opacity);
  lightLine(c,w,'#fcfeff',opacity);
}
function sanctuaryBase(c,r) {
  c.save();c.lineJoin='round';c.lineCap='round';
  sanctuaryPath(c,r,0);
  const g=c.createRadialGradient(0,0,r*.08,0,0,r);
  g.addColorStop(0,'#bfd6ff0b');g.addColorStop(.54,'#bddeff24');g.addColorStop(1,'#cbdfff40');
  c.fillStyle=g;c.fill();
  lightLine(c,13,'#273555',.13);lightLine(c,5.5,'#48577c',.26);
  traceSilver(c,1.85,.97);
  sanctuaryPath(c,r,5);traceSilver(c,.88,.67);
  const w=r*15/96;
  for(let j=0;j<4;j++){
    // Lancets point inwards. The outline thickness and paired inset stay constant.
    for(const sign of [-1,1]){
      c.save();c.scale(1,sign);
      c.beginPath();c.moveTo(r-5,0);
      c.bezierCurveTo(.89*r,.26*w,.92*r,1.02*w,.67*r,.66*w);
      c.bezierCurveTo(.51*r,.42*w,.48*r,.08*w,.25*r,0);
      traceSilver(c,1,.86);
      c.beginPath();c.moveTo(.982*r,0);
      c.bezierCurveTo(.92*r,.028*w,.944*r,.22*w,.918*r,.34*w);
      c.quadraticCurveTo(.888*r,.014*w,.78*r,0);
      traceSilver(c,1.27,.89);
      c.beginPath();c.moveTo(.47*r,0);
      c.bezierCurveTo(.61*r,.20*w,.72*r,.91*w,.88*r,.45*w);
      lightLine(c,2.3,'#bfd3ff',.20);lightLine(c,.8,'#f4faff',.44);
      c.restore();
    }
    c.beginPath();c.moveTo(.26*r,0);c.lineTo(.94*r,0);traceSilver(c,.86,.82);
    lightStar(c,.799*r,0,10.2,15.4,holyPalette[0],.99);
    lightDot(c,.732*r,0,1.6,holyPalette[0],1);
    c.rotate(Math.PI/2);
  }
  c.restore();
}
function sanctuaryFlow(c,r,t,beat,p) {
  const {PI,sin,cos}=Math;
  const phase=(t/beat)%1, pulse=sin(PI*phase)**2, travel=t/DURATIONS.groundFlow;
  c.save();c.lineCap='round';
  // A moving highlight crosses the engraving on each tick without flashing the field.
  sanctuaryPath(c,r,2.6);
  const g=c.createRadialGradient(0,0,0,0,0,r*1.22);
  const stop=.23+.62*phase;
  g.addColorStop(0,p[2]+'00');g.addColorStop(stop-.18,p[2]+'00');
  g.addColorStop(stop,p[1]);g.addColorStop(stop+.15,p[2]+'00');g.addColorStop(1,p[2]+'00');
  lightLine(c,9,g,pulse*.53);lightLine(c,2.8,g,pulse*.9);
  for(let j=0;j<4;j++){
    const x=r*(.28+.62*phase);
    lightHaze(c,x,0,22,p[1],.44*pulse);
    lightStar(c,x,0,6.5,10,p,pulse*.92);
    for(let k=0;k<3;k++){
      const y=sin(travel*PI*2+j*1.3+k)*r*.052;
      c.beginPath();c.moveTo(.28*r,0);
      c.bezierCurveTo(.49*r,y,.63*r,-1.2*y,.81*r,0);
      lightLine(c,5,p[2],.065);lightLine(c,.82,p[0],.26);
    }
    for(let i=0;i<Math.ceil(r/24);i++){
      const n=151*j+i*6,age=(travel*(.6+lightSeed(n)*.44)+lightSeed(n+2))%1;
      const px=r*(.22+.73*lightSeed(n+1)),py=(lightSeed(n+3)-.5)*r*.34+6*cos(PI*age);
      const a=sin(PI*age)**3;
      if(i%5===0)lightStar(c,px,py,3.6,7.3,p,a);
      else lightDot(c,px,py,1.1+.73*lightSeed(n+4),p,a*.97);
    }
    c.rotate(PI/2);
  }
  c.restore();
}
function sanctuaryOpacity(t,active) {
  return crossEase(t,DURATIONS.groundRise)*(1-crossEase(t-active,DURATIONS.groundRelease));
}

export function convergenceTiming(gold,ground,pillar){
  const D=DURATIONS;
  const hits=[0,1,2].map(i=>D.grandCrossWindup+i*D.orbStep);
  const end=Math.max(ground??(gold?D.goldenCrossGround:D.grandCrossGround),
    pillar??(gold?D.goldenCrossPillar:D.grandCrossPillar));
  const burst=Math.max(hits[2],end)+D.orbAfterFade;
  return {hits,end,burst};
}

// The wave reveals four persistent seals. All light widths and spark sizes are
// in world units. The grey-silver engraving beneath the inlay stays visible.
function sanctuaryBlessing(c,r,t,p){
  if(t<0)return;
  const D=DURATIONS, f=crossEase(t,D.convergenceExpand);
  const on=crossEase(f-.14,.39);
  if(on<=0)return;
  const u=t/D.groundBlessing, sweep=u%1;
  const breathe=.93+.07*Math.sin(Math.PI*2*u);
  const end=crossEase(f-.71,.29);
  const a=on*breathe;
  c.save();c.lineJoin='round';c.lineCap='round';
  function traceInlay(alpha,width){
    lightLine(c,width+13,p[3],alpha*.13);
    lightLine(c,width+6,p[2],alpha*.26);
    lightLine(c,width+2,p[2],alpha*.74);
    lightLine(c,width,p[1],alpha);
  }
  function diamond(x,w,h){
    c.beginPath();c.moveTo(x-w,0);c.lineTo(x,-h);c.lineTo(x+w,0);c.lineTo(x,h);c.closePath();
  }
  // A second glowing contour and a translucent core, swept outwards.
  sanctuaryPath(c,r,1.3);
  const g=c.createRadialGradient(0,0,0,0,0,r);
  g.addColorStop(0,p[3]+'00');g.addColorStop(.25,p[3]+'16');
  g.addColorStop(.68,p[2]+'42');g.addColorStop(1,p[3]+'59');
  c.fillStyle=g;c.globalAlpha=a;c.fill();
  const reveal=c.createRadialGradient(0,0,0,0,0,r*1.16);
  const stop=Math.max(.01,Math.min(1,f*1.08));
  reveal.addColorStop(0,p[2]);reveal.addColorStop(Math.max(0,stop-.115),p[2]);
  reveal.addColorStop(stop,p[2]+'00');reveal.addColorStop(1,p[2]+'00');
  lightLine(c,20,reveal,.17*a);lightLine(c,8,reveal,.42*a);lightLine(c,3.1,reveal,.94*a);
  sanctuaryPath(c,r,8);traceInlay(end*.84,1.1);
  for(let j=0;j<4;j++){
    // The pointed rays join the four end seals while keeping the centre clear.
    const centre=.795*r;
    const w=Math.min(.143*r,37), h=Math.min(.105*r,27);
    const strength=end*breathe;
    c.beginPath();c.moveTo(.175*r,0);
    c.quadraticCurveTo(.41*r,-3,centre-w*.66,-7);
    c.lineTo(centre,0);c.lineTo(centre-w*.66,7);
    c.quadraticCurveTo(.41*r,3,.175*r,0);
    const ray=c.createLinearGradient(.175*r,0,centre,0);
    ray.addColorStop(0,p[1]+'00');ray.addColorStop(.34,p[1]+'ad');ray.addColorStop(1,p[2]+'45');
    c.fillStyle=ray;c.globalAlpha=a;c.fill();
    c.beginPath();c.moveTo(.22*r,0);c.lineTo(centre,0);traceInlay(a*.88,1.65);
    c.beginPath();c.moveTo(.26*r,-.125*r);
    c.quadraticCurveTo(.34*r,-.16*r,.62*r,-.066*r);
    c.moveTo(.26*r,.125*r);c.quadraticCurveTo(.34*r,.16*r,.62*r,.066*r);
    traceInlay(a*.8,1.05);
    if(end>0){
      diamond(centre,w,h);c.fillStyle='#405377';c.globalAlpha=.69*strength;c.fill();
      traceInlay(strength,1.65);
      diamond(centre,w*.72,h*.72);lightLine(c,1.18,p[2],strength);
      lightHaze(c,centre,0,26,p[2],.78*strength);
      lightStar(c,centre,0,17,22,p,end);
      lightStar(c,r-3,0,7.5,12,p,.91*strength);
      for(const s of [-1,1])lightDot(c,centre,s*h,1.6,p,end);
    }
    // Fine flying glints, independent of the damage ticks.
    const count=Math.max(3,Math.round(r/80));
    for(let k=0;k<count;k++){
      const v=(sweep+k/count)%1, x=r*(.23+.46*v);
      const y=(k%2?1:-1)*Math.sin(v*Math.PI)*.055*r;
      const alpha=Math.sin(Math.PI*v)*a;
      if(k===0)lightStar(c,x,y,5,10,p,alpha);
      else lightDot(c,x,y,1.45,p,alpha);
    }
    // Small floating lozenges occupy the four recesses of the cross.
    c.save();c.rotate(Math.PI/4);
    const b=.324*r;
    diamond(b,14,7);traceInlay(a,1.1);
    lightStar(c,b,0,8,6,p,a);c.restore();
    c.rotate(Math.PI/2);
  }
  c.restore();
}

// The expanding wave and its residue share the same world radius. The wave
// paints the rim first, then hands it off to the field as its own light fades.
function sanctuaryRim(c,r,t,p) {
  const D=DURATIONS;
  if(t<D.convergenceExpand)return;
  const u=t/D.convergenceRing;
  const a=crossEase(u-.38,.62)*crossEase(t-D.convergenceExpand,D.groundSettle);
  if(a<=0)return;
  c.save();c.lineCap='round';
  c.beginPath();c.arc(0,0,r,0,2*Math.PI);
  lightLine(c,17,p[3],.105*a);
  lightLine(c,8,p[2],.24*a);
  lightLine(c,3.7,p[2],.55*a);
  lightLine(c,1.65,p[0],.96*a);
  // Inside glints skim the same circumference, without another outward pulse.
  for(let i=0;i<4;i++){
    const theta=i*Math.PI/2;
    c.beginPath();c.arc(0,0,r-5,theta+.24,theta+Math.PI/2-.24);
    lightLine(c,2.6,p[2],.19*a);lightLine(c,.85,p[1],.70*a);
    const tip=theta+Math.PI/2*(t/D.groundOrbit);
    for(let k=0;k<6;k++){
      const end=tip-.052*k;
      c.beginPath();c.arc(0,0,r,end-.053,end+.002);
      lightLine(c,7,p[1],.34*a*(1-k/6));
    }
    lightStar(c,r*Math.cos(tip),r*Math.sin(tip),8,14,p,a);
    const q=theta+Math.PI/4;
    lightDot(c,r*Math.cos(q),r*Math.sin(q),1.6,p,a);
  }
  c.restore();
}
// Stationary silver glints. No scrolling, orbit or traveling wave until release.
function sanctuaryTwinkle(c,r,t,amount) {
  if(amount<=0)return;
  const D=DURATIONS,p=holyPalette[0],tau=Math.PI*2;
  c.save();
  for(let j=0;j<4;j++){
    // Offset the four tips so they never blink as one.
    const phase=t/D.groundTwinkle+[.1,.62,.38,.84][j];
    const v=.5+.5*Math.cos(tau*phase);
    const x=.799*r;
    lightHaze(c,x,0,20+9*v,p[2],amount*(.09+.36*v));
    lightStar(c,x,0,6+9*v,10+12*v,p,amount*(.28+.69*v));
    for(let k=0;k<4;k++){
      const n=37+j*67+k*11;
      const px=(.30+.40*lightSeed(n+1))*r;
      const side=(k%2?1:-1),py=side*(.018+.056*lightSeed(n+2))*r;
      const cycle=t/D.groundGlimmer*(.8+.4*lightSeed(n+3))+lightSeed(n+4);
      const a=amount*(.5+.5*Math.cos(tau*cycle))**3;
      lightDot(c,px,py,1.1+.65*lightSeed(n),p,.78*a);
      if(k===1)lightStar(c,px,py,5,9,p,.76*a);
    }
    c.rotate(Math.PI/2);
  }
  c.restore();
}
function sanctuaryLayers(c,base,size,r,t,beat,after,ringRadius) {
  const D=DURATIONS;
  // Keep the underlying outline visible throughout the transition.
  const idle=.59+.053*Math.sin(2*Math.PI*t/D.groundBreath);
  c.save();c.globalAlpha=idle;
  c.drawImage(base,-size/2,-size/2,size,size);c.restore();
  sanctuaryTwinkle(c,r,t,1-crossEase(after,D.convergenceExpand));
  if(after>=0)sanctuaryInlay(c,r,after,beat,ringRadius);
}
function sanctuaryInlay(c,r,after,beat,ringRadius){
  const p=['#ffffff','#f9fcff','#e0edff','#b0cafa'];
  sanctuaryBlessing(c,r,after,p);
  if(after>=DURATIONS.convergenceExpand){
    sanctuaryFlow(c,r,after-DURATIONS.convergenceExpand,beat,p);
    sanctuaryRim(c,ringRadius,after,p);
  }
}

// Arrival times follow the three hits. Each point travels on the same arc as its tail.
const orbMotes=Array.from({length:78},(_,i)=>{
  const n=17*i+29;
  return {
    group:i<11?0:i<25?1:i<42?2:3,
    angle:i*2.39996+lightSeed(n)*.32,
    length:72+31*lightSeed(n+1),
    bend:(i%5===1?-1:1)*(.34+.71*lightSeed(n+2)),
    size:1.18+.96*lightSeed(n+3), phase:lightSeed(n+4),
    life:.77+.40*lightSeed(n+5), bright:i%6===0
  };
});
function drawOrbMotes(c,t,timing,p,lock){
  const D=DURATIONS,{hits}=timing;
  if(t>=lock)return;
  c.save();c.lineCap='round';
  for(const m of orbMotes){
    const final=m.group===3;
    const end=final?lock-(1-m.phase)**2*(lock-hits[2])*.84:
      hits[m.group]+(m.phase-.63)*D.orbStep*.78;
    const life=Math.min(end+D.orbAppear*.5,D.orbFlow*m.life*(final?.86:1));
    if(t<=end-life || t>=end)continue;
    const u=1-(end-t)/life;
    const alpha=crossEase(u,.25)*(1-crossEase(u-.92,.08));
    const at=v=>{
      const q=v*(.23+.77*v), angle=m.angle+m.bend*q;
      const r=m.length*(1-q);
      const y=Math.sin(angle);
      return [r*Math.cos(angle),r*y*(y>0?.53:.89)];
    };
    const [x,y]=at(u), past=Math.max(0,u-(final?.16:.125));
    const [x0,y0]=at(past),[x1,y1]=at((past+u)/2);
    const g=c.createLinearGradient(x0,y0,x,y);
    g.addColorStop(0,p[2]+'00');g.addColorStop(.64,p[2]+'87');g.addColorStop(1,p[0]);
    c.beginPath();c.moveTo(x0,y0);
    c.quadraticCurveTo(2*x1-(x0+x)/2,2*y1-(y0+y)/2,x,y);
    lightLine(c,3.2,g,.18*alpha);lightLine(c,1.05,g,.89*alpha);
    lightDot(c,x,y,m.size,p,.97*alpha);
    if(m.bright)lightStar(c,x,y,3.8,6.4,p,alpha*.84);
  }
  c.restore();
}
function judgmentOrb(c,t,timing,gold){
  const {hits,burst}=timing,D=DURATIONS,p=holyPalette[+gold];
  if(t<0 || t>=burst+D.orbStar)return 0;
  const seed=crossEase(t-hits[0],D.orbTransition);
  const swirl=crossEase(t-hits[1],D.orbTransition);
  const peak=crossEase(t-hits[2],D.orbTransition);
  const lock=burst-D.orbSettle;
  const pull=crossEase(t-lock+D.orbCompress,D.orbCompress);
  const dt=Math.max(0,t-burst);
  const kick=1-(1-Math.min(1,dt/D.orbStar))**3;
  const envelope=1-crossEase(dt,D.orbStar);
  // Draw the travelling points in world units. Only the core and satellites contract.
  drawOrbMotes(c,t,timing,p,lock);
  const pinch=pull*pull*(1-kick);
  const scale=(.32+.68*crossEase(t,hits[0]+D.orbTransition))*(1-.75*pinch+.13*kick);
  c.save();c.scale(scale,scale*(1-.115*kick));
  convergenceOrb(c,t,seed,swirl,peak,gold);
  c.restore();
  if(pull>0){
    // Concentrate the remaining light in a small hot core, then let it expand.
    lightHaze(c,0,0,23+22*kick,p[2],pull*.84);
    lightHaze(c,0,0,11+15*kick,'#ffffff',pull);
    lightStar(c,0,0,12+35*kick,14+31*kick,p,pull);
  }
  return crossEase(t,D.orbAppear)*envelope;
}

// Render in local coordinates at the orb centre. No area multiplier enters this routine.
function convergenceOrb(c,t,seed,swirl,peak,gold) {
  const {PI,sin,cos,min}=Math, p=holyPalette[+gold];
  const D=DURATIONS,phase=t/D.orbSwirl,theta=2*PI*phase;
  const stage=.31*seed+.36*swirl+.33*peak, glow=swirl*(1-peak*.88);
  const intensity=stage, star=peak>0;
  c.save();c.lineCap='round';
  // Shallow local contrast helps the source read on a lit curtain.
  lightHaze(c,0,0,46+intensity*17,gold?'#632b09':'#252635',.39);
  lightHaze(c,0,0,34+15*intensity,gold?'#a74c0c':'#474959',.25);
  lightHaze(c,0,0,28+13*intensity,gold?'#ffa62f':'#fafaff',.39);
  if(glow>0){
    for(let i=0;i<8;i++){
      const a=theta+i*.39, wide=19+8*sin(i*1.55+theta), y=-56+7*cos(a);
      // Tapered wisps around the white centre.
      c.beginPath();c.moveTo(9+6*sin(i)+6*sin(theta),y);
      c.bezierCurveTo(28+9*sin(a),-29,-wide*1.9*cos(a)-11,-20,0,0);
      c.bezierCurveTo(wide*1.60*cos(a)+12,15,-26+7*sin(a+1.2),22,-4+5*sin(theta+i),34);
      const ribbon=c.createLinearGradient(0,-60,0,36);
      ribbon.addColorStop(0,p[2]+'00');ribbon.addColorStop(.36,p[2]+'97');
      ribbon.addColorStop(.56,p[0]);ribbon.addColorStop(.82,p[1]+'88');ribbon.addColorStop(1,p[2]+'00');
      lightLine(c,5.1,ribbon,.19*glow);lightLine(c,.85,ribbon,.79*glow);
    }
  }
  for(let i=0;i<12;i++){
    const alpha=i<3?seed:i<8?swirl:peak; if(!alpha)continue;
    const a=theta*.18+2*PI*i/12;
    const r=(1-peak)*(19+lightSeed(i+9)*14)+peak*(37+1.5*sin(theta));
    const x=r*cos(a),y=r*sin(a)*(.84+.16*peak);
    lightDot(c,x,y,1.1+.39*lightSeed(i),p,alpha*(.72+.25*sin(theta+i)));
  }
  const r=4+stage*2.1;
  lightHaze(c,0,0,3.6*r,p[2],.98);lightHaze(c,0,0,2.1*r,p[1],1);
  lightHaze(c,0,0,r*1.45,'#ffffff',1);
  if(star)lightHaze(c,0,0,19,p[0],peak);
  const spread=5+10*seed+7*swirl+peak*(27+1.5*sin(theta));
  if(star) {
    for(const vertical of [false,true]){
      c.save();if(vertical)c.rotate(Math.PI/2);
      const h=vertical?59:52;
      const g=c.createLinearGradient(-h,0,h,0);
      g.addColorStop(0,p[2]+'00');g.addColorStop(.48,p[1]);g.addColorStop(1,p[2]+'00');
      c.beginPath();c.moveTo(-h,0);c.lineTo(h,0);
      lightLine(c,5,g,.29*peak);lightLine(c,1.1,g,.89*peak);c.restore();
    }
  }
  lightStar(c,0,0,spread,spread*1.19,p,.81+.19*peak);
  c.restore();
}
// Expanding ground ring. Thickness, curling filaments and spark sizes stay
// in world units even when the programmed damage radius is quadrupled.
function convergenceWave(c,t,r,gold) {
  const {PI,cos,sin}=Math, p=holyPalette[+gold],D=DURATIONS;
  const u=t/D.convergenceRing, f=crossEase(t,D.convergenceExpand);
  const R=r*(.045+.955*f);
  const a=crossEase(u,.083)*(1-crossEase(u-.38,.62));
  if(a<=0)return;
  c.save();c.lineCap='round';
  const grad=c.createRadialGradient(0,0,0,0,0,R);
  grad.addColorStop(0,p[2]+'00');grad.addColorStop(.82,p[2]+'14');grad.addColorStop(1,p[1]+'96');
  c.beginPath();c.arc(0,0,R,0,PI*2);c.fillStyle=grad;c.globalAlpha=a*.52;c.fill();
  lightLine(c,21,p[3],a*.13);lightLine(c,10,p[2],a*.39);lightLine(c,4,p[1],a*.59);lightLine(c,1.7,p[0],a);
  const count=Math.max(10,Math.round(r/10));
  for(let i=0;i<count;i++){
    const n=i*13, angle=2*PI*i/count+u*.28;
    c.save();c.rotate(angle);
    const s=(.48+.46*lightSeed(n))*a;
    const len=(20+37*lightSeed(n+1))*f, h=(sin(7.4*u+n)*8+12)*f;
    c.beginPath();c.moveTo(R,-len*.6);
    c.bezierCurveTo(R-h*.58,-len*.22,R+h*1.33,len*.14,R-3,len*.74);
    c.bezierCurveTo(R+h*.65,len*.18,R-h*.89,-len*.15,R,-len*.6);
    c.fillStyle=p[1];c.globalAlpha=s*.71;c.fill();
    lightLine(c,3.6,p[2],s*.22);lightLine(c,.85,p[0],s*.88);
    const x=R+(lightSeed(n+2)-.5)*32*f;
    c.restore();
    if(i%3===0)lightStar(c,x*cos(angle),x*sin(angle),6,12,p,s);
    else lightDot(c,x*cos(angle),x*sin(angle),1.37,p,s);
  }
  // Short streaks striking the rim, with a fixed length.
  for(let i=0;i<Math.round(r*.25);i++){
    const theta=lightSeed(i+212)*PI*2,dx=cos(theta),dy=sin(theta);
    const l=Math.max(0,R-20-45*lightSeed(i+43));
    if(R>l){
      const streak=c.createLinearGradient(l*dx,l*dy,R*dx,R*dy);
      streak.addColorStop(0,p[1]+'00');streak.addColorStop(1,p[0]);
      c.beginPath();c.moveTo(l*dx,l*dy);c.lineTo(R*dx,R*dy);
      lightLine(c,1.25,streak,.71*a*(1-u));
    }
  }
  c.restore();
}
// The vertical shaft and the starburst at the impact are fixed size.
function convergenceFlash(c,t,gold) {
  const {PI,cos,sin}=Math, p=holyPalette[+gold];
  const u=t/DURATIONS.convergenceCore,a=(1-crossEase(u-.24,.76))*crossEase(u,.1);
  if(a<=0)return;
  c.save();c.lineCap='round';
  const beam=c.createLinearGradient(0,-167,0,3);
  beam.addColorStop(0,p[2]+'00');beam.addColorStop(.25,p[1]+'af');beam.addColorStop(1,p[0]);
  c.beginPath();c.moveTo(0,-166);c.lineTo(0,0);
  lightLine(c,19,beam,.18*a);lightLine(c,7,beam,.4*a);lightLine(c,1.8,beam,a);
  lightHaze(c,0,0,52,p[2],a*.86);
  for(let i=0;i<39;i++){
    const theta=lightSeed(i)*PI*2,x=cos(theta),y=.62*sin(theta);
    const d=(33+lightSeed(i+57)*81)*(.35+.65*crossEase(u,.65));
    const beam=c.createLinearGradient(0,0,d*x,d*y);
    beam.addColorStop(0,p[0]);beam.addColorStop(.66,p[1]+'af');beam.addColorStop(1,p[2]+'00');
    c.beginPath();c.moveTo(0,0);c.lineTo(d*x,d*y);lightLine(c,.62+1.2*lightSeed(i+9),beam,a);
    const h=-156*lightSeed(i+61)*(1-u*.58);
    if(i%3===1)lightDot(c,36*x,h,1.57,p,a);
  }
  lightStar(c,0,0,55,31,p,a);c.restore();
}


// Ground decals use the engine's projection. The only upright layers are
// the small core and overhead emitter, both drawn at a constant scale.
function holyLayer(game,{anchor, upright=false, lift=0, size, paint, finished, close, interval=0}) {
  const Sprite=visualNative?.Sprite??visualNative?.PIXI?.Sprite;
  const Container=visualNative?.Container??visualNative?.PIXI?.Container;
  if (!Sprite?.from || !Container || !game.addFx || typeof document==='undefined')return false;
  const stage=game.stageId;
  let texture,view,disposed=false;
  function release(){
    if(disposed)return;
    disposed=true;
    close?.();
    if(texture&&!texture.destroyed)texture.destroy(true);
  }
  try {
    const res=Math.min(1536,Math.max(128,Math.ceil(size)));
    const surface=crossCanvas(res,res),ctx=surface.getContext('2d');
    if(!ctx)return false;
    const sprite=Sprite.from(surface);
    texture=sprite.texture;
    const source=texture.source??texture.baseTexture;
    view=new Container();view.addChild(sprite);
    if(!source?.update||!view.once){view.destroy({children:true});release();return false;}
    view.once("destroyed",release);
    sprite.anchor.set(.5,.5);sprite.scale.set(size/res,size/res);
    let age=0,previous=-1;
    const refresh=()=>{
      ctx.clearRect(0,0,res,res);ctx.save();
      ctx.translate(res*.5,res*.5);ctx.scale(res/size,res/size);
      sprite.alpha=paint(ctx,age)??1;
      ctx.restore();source.update();previous=age;
    };
    refresh();
    const fx={
      view,anchor,upright,lift,__mochiNinjaFx:true,sharedFx:true,
      update(ms){
        if(disposed||view.destroyed||game.state==='over'||game.stageId!==stage||game.player?.dead){
          release();return true;
        }
        age+=Math.max(0,+ms||0)/1000;
        try {
          if(finished(age)){view.visible=false;release();return true;}
          if(age-previous+1e-7>=interval)refresh();
        } catch(error){view.visible=false;release();onError(error);return true;}
        return false;
      },
      destroy(){if(!view.destroyed)view.destroy({children:true});release();}
    };
    game.addFx(fx);
    return true;
  } catch(error){
    if(view&&!view.destroyed)view.destroy({children:true});
    release();onError(error);return false;
  }
}
function holyGrid(game,atlas,anchor,scale,duration,upright,lift=0) {
  return playAtlas(game,atlas,{anchor,scale,lift,fps:12/duration},e=>{e.upright=upright;},true);
}
export function showConsecratedGround(game,{x,y,radius,active=DURATIONS.consecratedGround,beat=DURATIONS.groundBeat,cast=null}) {
  if(game.mochiVisualOnly || !game.player || cast?.gold)return;
  const D=DURATIONS,anchor={x,y};
  const ringRadius=cast?.radius ?? radius;
  const size=(Math.max(radius,ringRadius)+22)*2;
  let base, litAt=null;
  const ok=holyLayer(game,{anchor,size,interval:D.sacredRedraw,
    finished:t=>t>=active+D.groundRelease,
    paint(c,t){
      if(!base){
        const n=c.canvas.width;
        base=crossCanvas(n,n);
        const b=base.getContext('2d');b.translate(n/2,n/2);b.scale(n/size,n/size);
        sanctuaryBase(b,radius);
      }
      if(cast?.released && litAt===null)litAt=t;
      sanctuaryLayers(c,base,size,radius,t,beat,litAt===null?-1:t-litAt,ringRadius);
      return sanctuaryOpacity(t,active);
    }
  });
  if(!ok){
    holyGrid(game,holySheets.field,anchor,radius/96,active+D.groundRelease,false);
    if(cast)cast.gridField={anchor, radius, remaining:active+D.groundRelease+D.grandCrossWindup-cast.timing.burst};
  }
}
export function showConvergingLight(game,{x,y,gold,valid,timing}) {
  if(game.mochiVisualOnly || !game.player)return;
  const D=DURATIONS,theme=gold?'gold':'silver';
  const follow={get x(){return game.player?.x??x},get y(){return game.player?.y??y}};
  if(holyLayer(game,{anchor:follow,upright:true,lift:HOLY_LIGHT.orbLift,size:224,
    finished:t=>!valid()||t>=timing.burst+D.orbStar,
    paint:(c,t)=>judgmentOrb(c,t,timing,gold)
  }))return;
  // Static atlas fallback follows the same three strike times.
  holyGrid(game,holySheets[theme+'gather'],follow,1,timing.hits[0],true,HOLY_LIGHT.orbLift);
  const stages=['seed','swirl','star','release'];
  [...timing.hits,timing.burst].forEach((at,i)=>game.schedule(at,()=>{
    if(valid())holyGrid(game,holySheets[theme+stages[i]],follow,1,
      i===3?D.orbStar:(timing.hits[i+1]??timing.burst)-at,true,HOLY_LIGHT.orbLift);
  }));
}
export function showConvergingBurst(game,{x,y,radius,gold,gridField}) {
  if(game.mochiVisualOnly||!game.player)return;
  const D=DURATIONS,theme=gold?'gold':'silver';
  const anchor={x,y};
  if(!gold && gridField?.remaining>0){
    holyGrid(game,holySheets.silverblessing,gridField.anchor,gridField.radius/96,
      gridField.remaining,false);
  }
  if(!holyLayer(game,{anchor,size:2*(radius+40),finished:t=>t>=D.convergenceRing,
    paint:(c,t)=>convergenceWave(c,t,radius,gold)}))
    holyGrid(game,holySheets[theme+'wave'],anchor,radius/96,D.convergenceRing,false);
  if(!holyLayer(game,{anchor,upright:true,size:360,finished:t=>t>=D.convergenceCore,
    paint:(c,t)=>convergenceFlash(c,t,gold)}))
    holyGrid(game,holySheets[theme+'flash'],anchor,1,D.convergenceCore,true);
}

// Auto Guard. Snapshot the actor's idle height so attacks cannot stretch the art.
const guardHits = new WeakMap();
function guardHeight(game) {
  return game.playerIdleHeight || game.player?.sprite?.height || 96;
}
function guardActive(game) {
  return !!game.loadout?.shield && game.buffValue("crusaderAutoGuard") > 0;
}

function lightShieldOn(game) {
  return !!game.stats?.ext?.crusaderShieldOfLight;
}

// Two overlapping ribbons at most. Never throttle or schedule the heal itself.
function showLightRecovery(game, height) {
  const player = game.player, D = DURATIONS;
  const fx = trustLayer(game, player, "lightHeal", height / 143, true);
  if (!fx) return;
  if (!fx.paint) {
    fx.starts = [-Infinity, -Infinity];
    fx.paint = function(t) {
      if (game.player !== player) return true;
      const latest = Math.max(...this.starts);
      if (t - latest >= D.lightHeal) return true;
      for (let n = 0; n < 2; ++n) {
        const p = (t - this.starts[n]) / D.lightHeal;
        this.draw(n, Math.min(1, p) * 11, p < 1 ? 1 : 0, 0, this.scale * 65 - height * .52);
      }
      return false;
    };
  }
  if (fx.age - Math.max(...fx.starts) < D.lightHealGap) return;
  const first = fx.starts[0] <= fx.starts[1] ? 0 : 1;
  if (fx.age - fx.starts[first] < .78 * D.lightHeal) return;
  fx.starts[first] = fx.age;
  fx.paint(fx.age);
}

// Light Shield + Divine Grace. Use the actual count reported by autoGuardHurt.
// This is one small strip below the HP bar, never five independent emitters.
function showGraceStacks(game, height, count) {
  const player = game.player, D = DURATIONS;
  const fx = trustLayer(game, player, "graceStacks", height / 234, true);
  if (!fx) return;
  if (fx.goal !== count) {
    fx.from = count > (fx.level || 0) ? (fx.level || 0) : 0;
    fx.changed = fx.age;
    fx.goal = count;
  }
  fx.release = 0;
  if (fx.paint) return;
  fx.paint = function(t, dt) {
    if (game.player !== player) return true;
    if (!guardActive(game) || !lightShieldOn(game) || game.buffValue("crusaderDivineGrace") <= 0)
      this.release += dt;
    if (this.release >= D.graceEdgeOut) return true;
    const age = t - this.changed;
    this.level = this.from + (this.goal - this.from) * crossEase(age, D.graceStep);
    const shine = Math.max(0, age - D.graceStep) * Math.PI * 2 / D.graceShine;
    const frame = this.level >= 5 ? 5 + 1.5 * (1 - Math.cos(shine)) : this.level;
    const alpha = crossEase(t, D.graceEdgeIn) * (1 - crossEase(this.release, D.graceEdgeOut));
    this.draw(0, frame, alpha, 0, Math.max(23, height * .221));
    return false;
  };
}

function guardOrbitLayer(game, height, name) {
  const player = game.player, D = DURATIONS;
  const fx = trustLayer(game, player, name, 1, true);
  if (!fx) return;
  fx.altSheet = guardArt(game, name === "guardTrail" ? "Trail" : "Crest");
  fx.release = 0;
  if (fx.paint) return; // keep the same orbit through a refresh
  fx.pulse = -Infinity;
  fx.gilding = 0;
  fx.paint = function(t, dt) {
    if (game.player !== player) return true;
    if (game.buffValue("crusaderAutoGuard") <= 0) this.release += dt;
    else this.release = 0;
    this.view.alpha = game.loadout?.shield ? 1 : 0;
    if (this.release >= D.guardRelease) return true;
    const enter = crossEase(t - D.guardCast * .6, D.guardEnter);
    const alpha = enter * (1 - crossEase(this.release, D.guardRelease));
    if (alpha <= 0) return false;
    const theta = 2 * Math.PI * Math.max(0, t - D.guardCast * .86) / D.guardOrbit;
    const glint = Math.cos(2 * Math.PI * t / D.guardGleam);
    const y = -.47 * height;
    if (name === "guardTrail") {
      this.scale = height / 130;
      this.draw(0, 4 + 4 * glint, .84 * alpha, 0, y);
      return false;
    }
    const active = game.buffValue("crusaderDivineGrace") > 0;
    this.gilding = active ? Math.min(1, this.gilding + dt / D.graceEdgeIn)
      : Math.max(0, this.gilding - dt / D.graceEdgeOut);
    const pulse = 1 - crossEase(t - this.pulse, D.guardPulse);
    for (let i = 0; i < 2; ++i) {
      const sign = i ? -1 : 1;
      const depth = sign * Math.sin(theta);
      const x = sign * Math.cos(theta);
      // Hide the rear crest behind the torso. Keep the face and HP bar clear.
      const visibility = depth < 0 ? crossEase(Math.abs(x) - .13, .45) : 1;
      this.scale = height / 310 * (.84 + .16 * enter) * (1 + .08 * depth + .095 * pulse);
      const shine = .94 + .06 * glint * sign;
      const frame = 4 + 4 * glint * sign;
      const opacity = alpha * visibility * shine * (1 - .25 * Math.max(0, depth) ** 4);
      const tx = x * height * .708, ty = y + depth * height * .185 + this.scale * 65;
      this.draw(i, frame, opacity, tx, ty);
      if (this.gilding || this.sprites.length > 4) {
        const gold = crossEase(this.gilding, 1) * opacity;
        this.draw(2 + i, frame, gold, tx, ty, 1, "graceTrim");
      }
    }
    return false;
  };
}

export function showAutoGuardCast(game) {
  try {
    const h = guardHeight(game), D = DURATIONS;
    // Only the initial cast gets the overhead light. A refresh uses the impact.
    if (game.buffValue("crusaderDivineGrace") > 0) {
      const light = trustLayer(game, game.player, "graceLight", h / 93, true);
      if (light) {
        light.age = 0;
        light.paint = function(t) {
          if (game.player !== this.anchor || !guardActive(game) ||
              game.buffValue("crusaderDivineGrace") <= 0 || t >= D.graceLight) return true;
          this.draw(0, 11 * t / D.graceLight, 1);
          return false;
        };
        light.paint(0);
      }
    }
    const cast = trustLayer(game, game.player, "guardCast", h / 138, true);
    if (cast) {
      cast.altSheet = guardArt(game, "Cast");
      cast.age = 0;
      cast.paint = function(t) {
        if (game.player !== this.anchor || !guardActive(game) || t >= D.guardCast) return true;
        const p = t / D.guardCast;
        this.scale = h / 138 * (.93 + .07 * crossEase(p, .35));
        this.draw(0, p * 11, 1, 0, this.scale * 65 - h * .585);
        return false;
      };
      cast.paint(0);
    }
    guardOrbitLayer(game, h, "guardTrail");
    guardOrbitLayer(game, h, "guardCrest");
    if (lightShieldOn(game) && game.buffValue("crusaderDivineGrace") > 0)
      showGraceStacks(game, h, 0);
  } catch (error) { onError(error); }
}

export function showAutoGuardBlock(game, attacker, grace = false, stacks = 0) {
  try {
    const player = game.player, D = DURATIONS;
    if (!player || game.mochiVisualOnly) return;
    const light = lightShieldOn(game);
    const orbit = trustObjects.get(player)?.guardCrest;
    if (orbit) orbit.pulse = orbit.age;
    let dx = attacker?.x - player.x, dy = attacker?.y - player.y;
    if (!(Math.hypot(dx, dy) > .001)) {
      dx = player.facingX || 0; dy = player.facingY || 0;
      if (!dx && !dy) dx = 1;
    }
    let angle = Math.atan2(dy * .62, dx);
    if (typeof game.screenPos === "function") {
      const {x,y} = player;
      const a = game.screenPos(x, y, 0), ax = a.x, ay = a.y;
      const b = game.screenPos(x + dx, y + dy, 0);
      if (Math.hypot(b.x - ax, b.y - ay) > .001) angle = Math.atan2(b.y - ay, b.x - ax);
    }
    // Four simultaneous directions at most, even inside a dense crowd.
    let pool = guardHits.get(player);
    if (!pool) guardHits.set(player, pool = { owners: [{}, {}, {}, {}], cursor: 0 });
    const key = pool.owners[pool.cursor++ % pool.owners.length];
    const h = guardHeight(game);
    const hit = trustLayer(game, key, "guardBlock", h / 158, true);
    if (!hit) return;

    const reflect = !!game.stats?.ext?.crusaderReflectShield;
    hit.altSheet = grace ? trustImages.get(reflect ? "reflectCore" : light ? "lightGold" : "guardGold") : guardArt(game, "Block");
    hit.anchor = player;
    hit.age = 0;
    const ux = Math.cos(angle), uy = Math.sin(angle);
    const distance = .29 * h * Math.hypot(dx, dy * .62) / Math.max(.001, Math.hypot(dx, dy));
    hit.paint = function(t) {
      if (game.player !== player || t >= D.guardBlock) return true;
      const x = ux * distance, y = uy * distance - h * (reflect && grace ? .32 : .48);
      this.draw(0, 11 * t / D.guardBlock, 1, x, y);
      const glow = grace || light || reflect ? .15 : .028;
      this.draw(1, 11 * t / D.guardBlock, glow, x, y);
      for (const s of this.sprites) if (s) {
        s.blendMode = s === this.sprites[2] || s === this.sprites[3] ? "add" : "normal";
        // Rotate around the contact point, not the atlas baseline.
        s.pivot.set(0, -65);
        s.rotation = angle;
      }
      return false;
    };
    hit.paint(0);
    if (light) {
      showLightRecovery(game, h);
      if (grace) showGraceStacks(game, h, stacks);
    }
  } catch (error) { onError(error); }
}

// The two talents use the same casting, orbit and blocking poses.
function guardArt(game, part) {
  if (game.stats?.ext?.crusaderReflectShield) return trustImages.get("reflect" + part);
  return lightShieldOn(game) ? trustImages.get("light" + part) : null;
}

// Keep the visual cost bounded even when many enemies trigger a block together.
// The combat loop still handles every target independently of this pool.
const reflectionSlots = new WeakMap();
function reflectionLayer(game, name, limit, priority) {
  if (!game.player || game.mochiVisualOnly) return;
  let pools = reflectionSlots.get(game.player);
  if (!pools) reflectionSlots.set(game.player, pools = {});
  const pool = pools[name] ??= { keys: Array.from({ length: limit }, () => ({})), next: 0 };
  const key = pool.keys[pool.next++ % limit];
  return trustLayer(game, key, name, 1, priority);
}

export function showReflectImpact(game, target, area = false) {
  try {
    if (!target) return;
    const hit = reflectionLayer(game, "reflectHit", 20, !area || target.def?.boss);
    if (!hit) return;
    const h = target.sprite?.height || target.view?.height || 62 * (target.def?.scale || 1);
    // Snapshot the hit location before damage can kill or despawn the enemy.
    hit.anchor = { x: target.x, y: target.y };
    hit.age = 0;
    hit.altSheet = area ? null : trustImages.get("reflectSingle");
    hit.scale = Math.max(.36, Math.min(.78, h / 138)) * (area ? .92 : 1.24);
    const dy = 65 * hit.scale - Math.max(11, Math.min(110, h * .48));
    hit.paint = function(t) {
      
      const age = area ? t : t - DURATIONS.counterLead;
      const span = area ? DURATIONS.reflectHit : DURATIONS.counterHit;
      if (age >= span) return true;
      this.draw(0, 11 * age / span, age < 0 ? 0 : 1, 0, dy);
      this.draw(1, 11 * age / span, age < 0 ? 0 : .34, 0, dy);
      for (let i = 2; i < 4; ++i) if (this.sprites[i]) this.sprites[i].blendMode = "add";
      return false;
    };
    hit.paint(0);
  } catch (error) { onError(error); }
}

// Reuse one cropped, ground-projected surface per wave slot. The 12-frame
// atlas covers renderers that cannot refresh a CanvasSource texture.
function waveSurface(wave, radius, half) {
  if (!wave.view.once || !visualNative.Sprite?.from) return null;
  const pad = 20 + .09 * radius, width = radius + 2 * pad;
  const height = 2 * (radius * Math.sin(half) + pad);
  const density = Math.min(2, 1024 / Math.max(width, height));
  const w = Math.ceil(width * density), h = Math.ceil(height * density);
  let surface = wave.surface;
  if (surface && (surface.canvas.width !== w || surface.canvas.height !== h)) {
    surface.sprite.visible = false;
    surface.release();
    surface.sprite.destroy({ texture: false, textureSource: false });
    wave.surface = surface = null;
  }
  if (!surface) {
    const canvas = crossCanvas(w, h), ctx = canvas.getContext("2d");
    if (!ctx) return null;
    const sprite = visualNative.Sprite.from(canvas);
    const texture = sprite.texture, source = texture.source ?? texture.baseTexture;
    if (!source?.update) {
      sprite.destroy({ texture: true, textureSource: true });
      return null;
    }
    const release = () => { if (!texture.destroyed) texture.destroy(true); };
    wave.view.addChild(sprite);
    if (!wave.hasCleanup) {
      wave.view.once("destroyed", () => wave.surface?.release());
      wave.hasCleanup = true;
    }
    wave.surface = surface = { canvas, ctx, sprite, source, release };
  }
  surface.sprite.anchor.set(pad * density / w, .5);
  surface.sprite.scale.set(1 / density, 1 / density);
  surface.sprite.visible = true;
  for (const s of wave.sprites) if (s) s.visible = false;
  surface.redraw = age => {
    const ctx = surface.ctx;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.translate(pad * density, h / 2);
    ctx.scale(density, density);
    runeFan(ctx, radius, half, age, DURATIONS);
    ctx.restore();
    surface.source.update();
  };
  return surface;
}

export function showReflectWave(game, { x, y, direction, radius, halfAngle }) {
  try {
    if (!(radius > 0)) return;
    const wave = reflectionLayer(game, "reflectWave", 4, true);
    if (!wave) return;
    wave.anchor = { x, y };
    wave.age = 0;
    wave.upright = false;
    wave.lift = guardHeight(game) * .22;
    let surface;
    try { surface = waveSurface(wave, radius, halfAngle); }
    catch (error) { onError(error); }
    let last = -Infinity;
    const duration = DURATIONS.reflectWave;
    const opening = Math.tan(halfAngle) / Math.tan(22.5 * Math.PI / 180);
    wave.paint = function(t) {
      if (t >= duration) return true;
      // The engine squashes the parent. Rotate its child in the ground plane.
      let heading = Math.atan2(direction.y, direction.x);
      if (typeof game.screenPos === "function") {
        const a = game.screenPos(x, y, 0), ax = a.x, ay = a.y;
        const b = game.screenPos(x + direction.x * 10, y + direction.y * 10, 0);
        const squash = game.world3d?.groundSquashAt?.(x, y) || .62;
        if (Math.hypot(b.x - ax, b.y - ay) > .001)
          heading = Math.atan2((b.y - ay) / squash, b.x - ax);
      }
      if (surface) {
        surface.sprite.rotation = heading;
        if (t - last + 1e-7 >= DURATIONS.waveRefresh) {
          surface.redraw(t);
          last = t;
        }
        return false;
      }
      this.scale = radius / 102;
      this.draw(0, t / duration * 11, 1);
      for (const sprite of this.sprites) if (sprite) {
        sprite.rotation = heading;
        sprite.scale.set(this.scale, this.scale * opening);
      }
      return false;
    };
    wave.paint(0);
  } catch (error) { onError(error); }
}


// Vector strokes are local to a unit square, +x tangent, -y outward.
const runePaths=[
 [0,0,0,4,3,2,0,0, -1, 3,2,4,5],
 [0,0,4,4,-1,0,5,4,0,-1,2,1,2,4],
 [0,0,3,0,3,5,1,5,-1,1,2,4,2],
 [0,1,2,0,2,5,-1,0,4,4,2],
 [0,4,2,0,4,4,1,3,-1,2,3,2,5],
 [0,0,0,4,4,4,4,2,-1,2,1,2,5],
 [0,1,2,3,4,1,-1,2,0,2,5],
 [0,3,2,0,4,3,2,5,0,3,-1,2,2,2,3],
 [0,0,2,2,0,5,-1,4,0,4,5,-1,2,2,4,2],
 [0,0,4,0,2,3,4,5,-1,0,2,2,3],
 [1,0,1,5,4,3,1,1,-1,0,3,2,3],
 [0,3,2,4,4,3,4,1,2,0,0,1,1,2],
 [0,1,4,1,1,4,4,4,-1,2,0,2,5],
 [0,0,4,3,3,4,-1,4,0,0,3,1,5],
 [0,1,2,0,4,1,-1,2,0,2,5,-1,1,4,4,4],
 [0,0,0,3,3,3,3,5,-1,2,1,4,1],
 [0,1,2,2,4,1,-1,2,2,3,5,-1,0,4,4,4],
 [0,3,1,1,4,0,2,5,-1,1,3,3,3]
];
function runeFan(ctx,R,half,t,D,contact=0) {
 const {min,max,cos,sin,PI,abs,pow}=Math;
 const ease=x=>{x=min(1,max(0,x));return x*x*(3-2*x)};
 const seed=i=>{const x=sin(113.01*i+7.284)*3194.54;return x-Math.floor(x)};
 const life=t/D.reflectWave;
 const fade=1-ease((life-.54)/.46), wind=1-ease((life-.4)/.48);
 const travel=min(1,max(0,t/D.reflectTravel));
 const progress=1-(1-travel)**2.2;
 const r=R*(.14+.86*progress), rise=ease(t/D.reflectOpen);
 const h=half;
 if(life>=1||rise<=0)return;
 const stroke=(color,width,alpha)=>{
  if(alpha<=0)return;
  ctx.globalAlpha=min(1,alpha*rise);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
 };
 const fill=(color,alpha)=>{
  if(alpha<=0)return;
  ctx.globalAlpha=min(1,alpha*rise);ctx.fillStyle=color;ctx.fill()
 };
 const grad=(stops)=>{
  const g=ctx.createRadialGradient(0,0,0,0,0,r)
  for(const [k,v] of stops)g.addColorStop(k,v)
  return g
 };
 const unit=min(1.2,max(.72,R/260));
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 const sector=rad=>{ctx.beginPath();ctx.moveTo(min(contact,rad*.68),0);ctx.arc(0,0,rad,-h,h);ctx.closePath()};
 sector(r)
 fill(grad([[0,'#fff8cd99'],[.16,'#95dcff4c'],[.32,'#52beff42'],[.39,'#9beeff33'],[.58,'#54bfff21'],[.76,'#329cff2b'],[.86,'#62cff654'],[.95,'#75dcf536'],[1,'#ffe7933d']]),wind)
 const air=(rad,w,lo,hi,phase,alpha,ink,flutter=0)=>{
  if(hi<=lo||alpha<=0)return
  const n=96
  ctx.beginPath()
  for(let side of [1,-1])for(let i=0;i<=n;i++){
    const p=side===1?i/n:1-i/n,b=lo+(hi-lo)*p
    const q=sin(p*PI)**.62
    const off=flutter*(sin(13*b+phase)+.55*sin(29*b-phase*.8)+.28*cos(44*b+phase))
    const d=rad+off+side*q*w*(.86+.16*cos(b*15+phase))
    ctx.lineTo(d*cos(b),d*sin(b))
  }
  ctx.closePath();fill(ink,alpha)
 };
 ctx.save();sector(r);ctx.clip()
 const z=life*6
 for(const a of [-1,1]){
  const start=a<0?-h:-.12*h,end=a<0?.27*h:h
  const d=r*(.842+.018*sin(z+a))
  air(d,.092*r,start,end,z,.073*wind,'#4da6ff',r*.006)
  air(d,.044*r,start,end,z,.15*wind,'#6bdaff',r*.006)
  air(d,.033*r,start,end,z,.18*wind,'#7cefff',r*.006)
  air(d,.017*r,start,end,z,.42*wind,'#abffff',r*.006)
  air(d-r*.028,.006*r,start,end,z,.35*wind,'#d3ffff',r*.006)
  air(r*(.71+life*.085),.009*r,start,end,z,.4*wind,'#68b9ff',r*.004)
  air(r*(.49+life*.1),.031*r,a<0?-h:.11*h,a<0?-.14*h:h,z,.13*wind,'#a5f3ff',r*.006)
  air(r*(.49+life*.1),.012*r,a<0?-h:.11*h,a<0?-.14*h:h,z,.31*wind,'#b5faff',r*.006)
 }
 const inner=r*(.345+.022*life)
 const wash=ctx.createRadialGradient(0,0,0,0,0,inner)
 wash.addColorStop(0,'#ffffff08');wash.addColorStop(.6,'#47b5ff20');wash.addColorStop(.89,'#75dfff62');wash.addColorStop(1,'#bbf8ffa8')
 sector(inner);fill(wash,wind)
 ctx.beginPath();ctx.arc(0,0,inner,-h,h);
 stroke('#4da6ff',10*unit,.2*wind);stroke('#c2ffff',2.2*unit,.83*wind)
 // Some spear-like white streaks run along the radius, inside the fan.
 function speed(b,d,len,w,blue) {
   const x=d*cos(b),y=d*sin(b)
   ctx.save();ctx.translate(x,y);ctx.rotate(b)
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-.1*len,w);ctx.lineTo(-len,0);ctx.lineTo(-.1*len,-w);ctx.closePath()
   const gr=ctx.createLinearGradient(0,0,-len,0)
   gr.addColorStop(0,'#fffef9');gr.addColorStop(.36,blue?'#bcf5ff':'#fff0ae');gr.addColorStop(1,blue?'#90ddff00':'#ffe16b00')
   fill(gr,wind);ctx.restore()
 }
 for(const [j,b] of [-.94,-.79,-.46,.04,.28,.58,.89].entries()){
   const d=r*(.8+.15*seed(j)+.07*life)
   speed(b*h,d,r*(.12+.2*seed(j+5)),unit*(.8+seed(j+3)),j%3!==0)
 }
 ctx.restore()
 // Ivory script, glowing lightly above both rims; add glyphs rather than stretching.
 const glyphSize=min(8.5*unit,R*.048)
 function script(distance,which){
   const n=max(3,Math.floor(2*R*(which?.953:.4)*half/(glyphSize*1.57)))
   const power=ease((progress-.46)/.43)*fade
   if(power<=0)return
   const sz=min(glyphSize,2*h*distance/n*.68)
   ctx.beginPath()
   for(let j=0;j<n;j++){
    const inset=Math.asin(Math.min(.8,contact*sin(h)/distance));
    const b=(h-inset*.96)*(2*(j+.5)/n-1)*.965
    const list=runePaths[(j*7+which*5+Math.floor(j/6))%runePaths.length]
    const X=cos(b),Y=sin(b),u=sz/5
    let pen=false
    for(let i=0;i<list.length;){
     const a=list[i++]
     if(a<0){pen=false;continue}
     const y=distance-(list[i++]-2.5)*u,x=(a-2)*u
     if(pen)ctx.lineTo(X*y-Y*x,Y*y+X*x)
     else ctx.moveTo(X*y-Y*x,Y*y+X*x)
     pen=true
    }
   }
   stroke('#ffab1d',sz*.61,.17*power);stroke('#ffdf6d',sz*.29,.39*power)
   stroke('#fff9c6',sz*.121,.96*power)
 }
 script(r-1.58*glyphSize,1);script(inner+1.35*glyphSize,0)
 for(const edge of [-h,h]){
   ctx.beginPath();ctx.moveTo(min(contact,r*.68),0);ctx.lineTo(r*cos(edge),r*sin(edge))
   stroke('#61cfff',9*unit,.18*wind);stroke('#8feaff',4*unit,.36*wind)
   stroke(grad([[0,'#fffce0'],[.45,'#90eeff'],[.86,'#c9fcff'],[1,'#fff3b2']]),1.85*unit,.96*fade)
 }
 ctx.beginPath();ctx.arc(0,0,r,-h,h)
 for(const [w,col,k] of [[38,'#ffcd62',.035],[27,'#ffc340',.07],[16,'#ffbf29',.13],[9,'#ffcd36',.24],[5.6,'#ffd559',.56],[3.1,'#ffec88',1],[1.8,'#fffccd',1]])stroke(col,w*unit,k*fade)
 for(let j=0;j<5;j++){
   const center=(j/2-1)*h*.975
   air(r-1.3*unit,1.65*unit,max(-h,center-.145),min(h,center+.145),0,.84*fade,'#fffdd4')
 }
 // Occasional thin highlights projecting from the rim.
 for(const [j,b] of [-.69,-.31,.17,.72].entries()){
  ctx.save();ctx.rotate(b*h);
  const L=(.07+.05*seed(9+j))*r
  const a=(.65+.32*sin(6*z+.95*j))*wind
  ctx.beginPath();ctx.moveTo(r+L*.64,0);ctx.lineTo(r,1.4*unit);ctx.lineTo(r-L*1.7,0);ctx.lineTo(r,-1.4*unit);ctx.closePath()
  fill(j===1?'#adf3ff':'#ffe699',a);ctx.restore()
 }
 ctx.restore()
}

// Shield Charge & Boomerang
export function showShieldCharge(game, swing) {
  const fps = shieldChargeAtlas.frameCount / Math.max(0.15, DURATIONS.shieldCharge);
  if (!playAtlas(game, shieldChargeAtlas, { anchor: { x: swing.x, y: swing.y }, lift: 20, direction: swing.direction, scale: swing.radius / 130, fps })) {
    cone(game, swing);
  }
}

export function showShieldBoomerangStep(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xfff3b0);
}

// Spear Quicken：金色染色＋殘影特效
export function showSpearQuickenCast(game, opts) {
  try {
    showSpearGold(game);
  } catch (error) {
    onError(error);
    ring(game, { x: opts.x, y: opts.y, radius: 64 }, 0xfff0a6);
  }
}

// Linear Thrust / Flurry Sweep / Flurry Spin / Peco Wing / Cyclone
export function showSpearLineThrust(game, { x, y, direction, length, halfWidth }) {
  if (!drawGroundRect(game, { x, y, direction, length, halfWidth, duration: DURATIONS.spearLineThrust })) {
    const halfAngle = Math.atan2(halfWidth, Math.max(1, length));
    cone(game, { x, y, direction, radius: length, halfAngle });
  }
}

export function showFlurrySweep(game, { x, y, direction, radius, halfAngle }) {
  cone(game, { x, y, direction, radius, halfAngle });
}

export function showFlurrySpin(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xffe47a);
  ring(game, { x, y, radius: radius * 0.72 }, 0xfff6cc);
}

export function showPecoWing(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xffe885);
}

export function showCyclone(game, { x, y, radius }) {
  ring(game, { x, y, radius }, 0xfff2a8);
}

// Holy Cross
export function showHolyCrossHit(game, { x, y, index, finisher = false }) {
  const dur = finisher ? DURATIONS.holyCrossFinisher : DURATIONS.holyCrossHit;
  const fps = holyCrossAtlas.frameCount / Math.max(0.15, dur);
  if (!playAtlas(game, holyCrossAtlas, { anchor: { x, y }, lift: 24, scale: finisher ? 1.1 : 0.78, fps })) {
    ring(game, { x, y, radius: finisher ? 92 : 42 + index * 10 }, 0xffe47a);
  }
}
