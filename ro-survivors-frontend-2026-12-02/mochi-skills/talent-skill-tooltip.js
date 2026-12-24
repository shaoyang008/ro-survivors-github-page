import { g as skills, dk as Deity, dw as unitsPerMeter, e as settings, cP as ProjectileSkill } from "../build/soul_linker-JI7_ZzFw.js";
import { flamingWeaponConfig, swordMasteryConfig } from "./swordsman/mechanics/config.js";

const translations = {
  es: {
    level: "Valores base al aprender; deidad de rango 1. Las estadísticas y mejoras pueden modificarlos.",
    type: "Tipo de daño", damage: "Daño base / multiplicador", cooldown: "Enfriamiento", range: "Alcance",
    deity: "Deidad", none: "No aplica", unknown: "Depende de la habilidad y del combate",
    self: "Sobre uno mismo", weapon: "Alcance del arma", radius: "radio", targeting: "alcance de selección",
    physical: "Físico", magic: "Mágico", hybrid: "Híbrido", other: "Según el efecto",
    neutral: "neutro", fire: "fuego", water: "agua", wind: "viento", earth: "tierra", holy: "sagrado", ghost: "fantasma",
    weaponElement: "elemento del arma", basicHit: "del ataque básico por golpe", base: "base de habilidad",
  },
  en: {
    level: "Base values when learned; deity at rank 1. Stats and upgrades can change them.",
    type: "Damage type", damage: "Base damage / multiplier", cooldown: "Cooldown", range: "Range",
    deity: "Deity", none: "Not applicable", unknown: "Depends on the skill and combat",
    self: "Self", weapon: "Weapon reach", radius: "radius", targeting: "targeting range",
    physical: "Physical", magic: "Magic", hybrid: "Hybrid", other: "Depends on the effect",
    neutral: "neutral", fire: "fire", water: "water", wind: "wind", earth: "earth", holy: "holy", ghost: "ghost",
    weaponElement: "weapon element", basicHit: "of basic attack damage per hit", base: "skill base",
  },
  "zh-TW": {
    level: "習得時的基礎數值，神祇為 1 階；素質與強化可能改變結果。",
    type: "傷害類型", damage: "基礎傷害／倍率", cooldown: "冷卻", range: "距離",
    deity: "神祇", none: "不適用", unknown: "依技能及實際戰鬥而定",
    self: "自身", weapon: "依武器攻擊距離", radius: "半徑", targeting: "選敵距離",
    physical: "物理", magic: "魔法", hybrid: "混合", other: "依效果而定",
    neutral: "無屬性", fire: "火屬性", water: "水屬性", wind: "風屬性", earth: "地屬性", holy: "聖屬性", ghost: "念屬性",
    weaponElement: "武器屬性", basicHit: "普攻傷害／每下", base: "技能基礎",
  },
  "pt-BR": {
    level: "Valores base ao aprender; divindade de grau 1. Atributos e melhorias podem alterá-los.",
    type: "Tipo de dano", damage: "Dano base / multiplicador", cooldown: "Recarga", range: "Alcance",
    deity: "Divindade", none: "Não se aplica", unknown: "Depende da habilidade e do combate",
    self: "Em si", weapon: "Alcance da arma", radius: "raio", targeting: "alcance de seleção",
    physical: "Físico", magic: "Mágico", hybrid: "Híbrido", other: "Depende do efeito",
    neutral: "neutro", fire: "fogo", water: "água", wind: "vento", earth: "terra", holy: "sagrado", ghost: "fantasma",
    weaponElement: "elemento da arma", basicHit: "do ataque básico por golpe", base: "base da habilidade",
  },
  ja: {
    level: "習得時の基本値、神格はランク1。ステータスや強化により変化します。",
    type: "ダメージ種類", damage: "基本ダメージ／倍率", cooldown: "クールタイム", range: "射程",
    deity: "神格", none: "該当なし", unknown: "スキルと戦闘状況による",
    self: "自身", weapon: "武器の攻撃射程", radius: "半径", targeting: "対象選択射程",
    physical: "物理", magic: "魔法", hybrid: "複合", other: "効果による",
    neutral: "無属性", fire: "火属性", water: "水属性", wind: "風属性", earth: "地属性", holy: "聖属性", ghost: "念属性",
    weaponElement: "武器の属性", basicHit: "通常攻撃ダメージ／1ヒット", base: "スキル基本値",
  },
};

const customDeities = {
  sword_mastery: {
    es: "Al terminar el combo, realiza un golpe final; si el objetivo muere antes, envía los golpes restantes como una onda de espada.",
    en: "Finish the combo with a final strike, or send unused strikes forward as a sword wave if the target dies early.",
    "zh-TW": "連擊完成時發動終結斬擊；若目標提前死亡，將剩餘攻擊化為向前飛行的劍氣。",
    "pt-BR": "Termine o combo com um golpe final; se o alvo morrer antes, envie os golpes restantes como uma onda de espada.",
    ja: "連撃完了時にとどめの一撃を放つ。途中で対象が倒れた場合、残りの攻撃を前方への剣波に変える。",
  },
  auto_berserk: {
    es: "Durante la furia, el movimiento libera ondas de choque físicas.",
    "pt-BR": "Mover-se durante o frenesi libera ondas de choque físicas.",
    ja: "狂暴中に移動すると物理衝撃波が発生する。",
  },
  bash: {
    es: "Lanza enemigos contra otros o inflige daño adicional a objetivos inamovibles.",
    en: "Launch enemies into others, or deal extra damage to immovable targets.",
    "zh-TW": "擊飛敵人並撞擊其他敵人；無法擊飛的目標受到額外傷害。",
    "pt-BR": "Arremessa inimigos contra outros ou causa dano extra a alvos imóveis.",
    ja: "敵を吹き飛ばして他の敵に衝突させ、吹き飛ばせない対象には追加ダメージを与える。",
  },
  magnum: {
    es: `Tras usar Magnum Break, los impactos infligen daño instantáneo de fuego adicional durante ${flamingWeaponConfig.duration} s.`,
    en: `After Magnum Break, hits deal additional instant fire damage for ${flamingWeaponConfig.duration} s.`,
    "zh-TW": `施放怒爆後，命中會在 ${flamingWeaponConfig.duration} 秒內造成額外瞬間火屬性傷害。`,
    "pt-BR": `Após Impacto Explosivo, acertos causam dano instantâneo de fogo adicional por ${flamingWeaponConfig.duration} s.`,
    ja: `マグナムブレイク後、${flamingWeaponConfig.duration}秒間ヒット時に追加の瞬間火属性ダメージを与える。`,
  },
  hp_recovery: {
    es: "Ataca para recuperar parte de la vida perdida durante Recuperación de HP.",
    en: "Attack to recover part of the HP lost during HP Recovery.",
    "zh-TW": "快速回復期間記錄部分受到的傷害，攻擊時可追回部分生命。",
    "pt-BR": "Ataque para recuperar parte da vida perdida durante Recuperação de HP.",
    ja: "HP回復中に失ったHPの一部を攻撃によって取り戻す。",
  },
};

const escapeHtml = value => String(value).replace(/[&<>"]/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;",
})[char]);
const instances = new Map();
const meleeClass = skills.bash.create().constructor;
const auraClass = skills.magnum.create().constructor;
const targetedClass = skills.mammonite.create().constructor;
const doubleStrafeClass = skills.double_strafe.create().constructor;
const arrowShowerClass = skills.arrow_shower.create().constructor;
const counterClass = skills.counter_kick.create().constructor;
const standardClasses = new Set([
  meleeClass, auraClass, targetedClass, ProjectileSkill, doubleStrafeClass, arrowShowerClass, counterClass,
  skills.thunderstorm.create().constructor, skills.signum_crucis.create().constructor,
]);
const emptyMods = () => ({
  dmg: 0, cd: 0, count: 0, cast: 0, double: 0, bolts: 0, targets: 0, area: 0,
  areaRun: 0, reach: 0, pierce: 0, speed: 0, duration: 0, splash: 0, splashR: 0, cone: 0, hit: {},
});

function instanceFor(definition) {
  if (!definition.create) return null;
  if (!instances.has(definition.id)) instances.set(definition.id, definition.create());
  return instances.get(definition.id);
}

function neutralMultiplier(skill) {
  const stats = {
    ext: {}, areaBase: 0, areaRun: 0, areaMult: 1, areaSkillDmg: 0,
    powerHybrid: 1, powerMagic: 1, powerMelee: 1, powerRanged: 1,
    skillHybrid: 1, skillMagic: 1, skillMelee: 1, skillRanged: 1,
    jumpHybrid: 1, jumpMagic: 1, jumpMelee: 1, jumpRanged: 1, basicExpBonus: 0, hybridDmg: 0,
  };
  return 1 + skill.mod({
    stats, skillMod: emptyMods, sharedUpgrades: () => ({ up: skill.up }), buffValue: () => 0,
  }).dmg;
}

function damageType(definition, labels) {
  const tags = definition.tags ?? [];
  const type = tags.includes("hybrid") ? labels.hybrid : tags.includes("magic") ? labels.magic
    : tags.includes("physical") ? labels.physical : labels.other;
  const element = definition.id === "sword_mastery" ? labels.weaponElement
    : ["neutral", "fire", "water", "wind", "earth", "holy", "ghost"].find(tag => tags.includes(tag));
  return element ? `${type} · ${definition.id === "sword_mastery" ? element : labels[element]}` : type;
}

function number(value) {
  return String(Math.round(value * 100) / 100);
}

function damageInfo(definition, skill, labels) {
  if (definition.id === "sword_mastery") {
    return `${number(swordMasteryConfig.damagePerHit * 100)}% ${labels.basicHit} × ${swordMasteryConfig.hitCount}`;
  }
  if (!skill) return labels.none;
  if (skill.constructor === counterClass) return labels.unknown;
  if (!standardClasses.has(skill.constructor) || typeof skill.cfg?.dmg !== "function") {
    return skill.type === "buff" && !(definition.tags ?? []).some(tag => ["physical", "magic", "hybrid"].includes(tag))
      ? labels.none : labels.unknown;
  }
  const base = skill.cfg.dmg(1);
  if (!(base > 0)) return labels.none;
  return `${labels.base} ${number(base)} × ${number(neutralMultiplier(skill))}`;
}

function rangeInfo(definition, skill, labels) {
  if (!skill) return labels.none;
  if (definition.id === "sword_mastery") return labels.weapon;
  if (skill.type === "buff") return labels.self;
  const cfg = skill.cfg;
  if (!cfg || !standardClasses.has(skill.constructor)) return labels.unknown;
  let distance, kind = labels.targeting;
  if (skill.constructor === meleeClass) {
    distance = cfg.range(1) + 30;
  } else if (skill.constructor === auraClass && typeof cfg.radius === "function" && !cfg.fixedRadius) {
    distance = cfg.radius(1);
    kind = labels.radius;
  } else if (skill.constructor === ProjectileSkill) {
    distance = cfg.range ?? 600;
  } else if (skill.constructor === doubleStrafeClass) {
    distance = cfg.range;
  } else if (skill.constructor === arrowShowerClass) {
    distance = cfg.range(1);
  } else if (skill.constructor === counterClass) {
    distance = cfg.radius(1);
    kind = labels.radius;
  } else if (skill.constructor === targetedClass) {
    if (skill.isBolt) distance = cfg.range ?? 380;
    else if (cfg.target === "nearest") distance = (cfg.range ?? (cfg.melee ? 120 : 160)) + (cfg.melee ? 30 : 0);
  }
  return Number.isFinite(distance) ? `${number(distance / unitsPerMeter)} m (${kind})` : labels.unknown;
}

export function renderTalentSkillTooltip(id) {
  const definition = skills[id];
  if (!definition) return "";
  const language = translations[settings.lang] ? settings.lang : "en", labels = translations[language];
  let skill;
  try {
    skill = instanceFor(definition);
    const cooldown = skill ? skill.cdBase ?? skill.cooldown() : null;
    const deity = skill ? Deity.deityTexts(skill, 1) : [];
    if (customDeities[id]?.[language] && deity.length) deity[deity.length - 1] = customDeities[id][language];
    const rows = [
      [labels.type, damageType(definition, labels)],
      [labels.damage, damageInfo(definition, skill, labels)],
      [labels.cooldown, Number.isFinite(cooldown) ? `${number(cooldown)} s` : labels.none],
      [labels.range, rangeInfo(definition, skill, labels)],
    ];
    return `<b class="n">${escapeHtml(definition.name)}</b><br>${escapeHtml(definition.desc(1))}` +
      `<div class="skill-stats">${rows.map(([name, value]) => `<div><b>${escapeHtml(name)}：</b>${escapeHtml(value)}</div>`).join("")}</div>` +
      `<div class="muted">${escapeHtml(labels.level)}</div>` +
      `<div class="skill-deity"><b>${escapeHtml(labels.deity)}</b><br>${deity.length ? deity.map(escapeHtml).join("<br>") : escapeHtml(labels.none)}</div>`;
  } catch (error) {
    console.error(`Unable to render skill details for ${id}:`, error);
    return `<b class="n">${escapeHtml(definition.name)}</b><br>${escapeHtml(definition.desc(1))}` +
      `<div class="skill-stats">${escapeHtml(labels.unknown)}</div>`;
  }
}

const tooltip = document.getElementById("tip");
if (tooltip) {
  const fitTooltip = event => {
    const target = event.target.closest?.("[data-t], [data-s]");
    if (!target) return;
    const bounds = target.getBoundingClientRect();
    tooltip.style.maxHeight = `${Math.max(40, bounds.top - 16, innerHeight - bounds.bottom - 16)}px`;
  };
  document.addEventListener("mouseover", fitTooltip, true);
  document.addEventListener("click", fitTooltip, true);
  document.addEventListener("mouseout", event => {
    if (event.target.closest?.("[data-t], [data-s]") && tooltip.contains(event.relatedTarget)) {
      event.stopPropagation();
    }
  }, true);
  tooltip.addEventListener("mouseout", event => {
    if (!tooltip.contains(event.relatedTarget) && !event.relatedTarget?.closest?.("[data-t], [data-s]")) {
      tooltip.classList.remove("show");
      document.querySelectorAll(".talent.on").forEach(element => element.classList.remove("on"));
    }
  });
}
