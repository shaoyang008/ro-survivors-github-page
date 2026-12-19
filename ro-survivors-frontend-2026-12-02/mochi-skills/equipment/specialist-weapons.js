const weapon = (cardSlots, base, solid, options) => Object.freeze({
  cardSlots,
  base: Object.freeze(base),
  solid: Object.freeze(solid),
  options: Object.freeze(options),
});

// Mochi-owned equipment data. Keep native bundle hooks generic so an upstream
// refresh only has to reconnect this module rather than copy item definitions.
export const MOCHI_SPECIALIST_WEAPONS = Object.freeze({
  // Ninja daggers and Huuma shuriken
  13001: weapon(0, { atk: 110, matk: 0, def: 0, wlv: 4, elv: 60 }, ["boss"], { jobs: ["ninja"], rare: true, wtype: "단검" }),
  13006: weapon(0, { atk: 150, matk: 0, def: 0, wlv: 3, elv: 65 }, ["dot"], { jobs: ["ninja"], rare: true, wtype: "단검" }),
  13007: weapon(0, { atk: 70, matk: 0, def: 0, wlv: 2, elv: 35 }, ["str", "armor"], { jobs: ["ninja"], wtype: "단검" }),
  13011: weapon(3, { atk: 0, matk: 50, def: 0, wlv: 1, elv: 12 }, ["int", "cd"], { jobs: ["ninja"], wtype: "단검" }),
  13012: weapon(2, { atk: 95, matk: 0, def: 0, wlv: 2, elv: 24 }, ["str", "crit"], { jobs: ["ninja"], wtype: "단검" }),
  13014: weapon(1, { atk: 120, matk: 0, def: 0, wlv: 3, elv: 42 }, ["str", "regen"], { jobs: ["ninja"], wtype: "단검" }),
  13076: weapon(0, { atk: 0, matk: 100, def: 0, wlv: 3, elv: 60 }, ["int", "area"], { jobs: ["ninja"], wtype: "단검" }),
  // Missing reference level metadata uses the existing Jitte and Giant Wheel peers.
  13078: weapon(0, { atk: 0, matk: 120, def: 0, wlv: 4, elv: 35 }, ["int", "cast"], { jobs: ["ninja"], wtype: "단검" }),
  13300: weapon(0, { atk: 150, matk: 0, def: 0, wlv: 4, elv: 42 }, ["dex", "crit"], { jobs: ["ninja"], wtype: "수리검" }),
  13301: weapon(2, { atk: 50, matk: 0, def: 0, wlv: 4, elv: 42 }, ["dex", "area"], { jobs: ["ninja"], wtype: "수리검" }),
  13303: weapon(0, { atk: 185, matk: 0, def: 0, wlv: 4, elv: 55 }, ["proj"], { jobs: ["ninja"], rare: true, wtype: "수리검" }),
  13304: weapon(2, { atk: 112, matk: 0, def: 0, wlv: 3, elv: 42 }, ["dex", "cd"], { jobs: ["ninja"], wtype: "수리검" }),
  // Books
  1550: weapon(3, { atk: 85, matk: 0, def: 0, wlv: 2, elv: 14 }, ["cast"], { jobs: ["sage", "priest"], wtype: "책" }),
  1553: weapon(2, { atk: 90, matk: 0, def: 0, wlv: 3, elv: 27 }, ["cd"], { jobs: ["sage", "priest"], wtype: "책" }),
  1555: weapon(2, { atk: 90, matk: 0, def: 0, wlv: 3, elv: 27 }, ["area"], { jobs: ["sage", "priest"], wtype: "책" }),
  1557: weapon(0, { atk: 120, matk: 0, def: 0, wlv: 4, elv: 40 }, ["boss"], { jobs: ["sage", "priest"], rare: true, wtype: "책" }),
  1558: weapon(0, { atk: 60, matk: 0, def: 0, wlv: 4, elv: 40 }, ["regen"], { jobs: ["sage", "priest"], rare: true, wtype: "책" }),
  // Instruments
  1901: weapon(3, { atk: 50, matk: 0, def: 0, wlv: 1, elv: 2 }, ["cd"], { jobs: ["bard"], wtype: "악기" }),
  1905: weapon(2, { atk: 105, matk: 0, def: 0, wlv: 2, elv: 14 }, ["area"], { jobs: ["bard"], wtype: "악기" }),
  1909: weapon(2, { atk: 114, matk: 0, def: 0, wlv: 3, elv: 27 }, ["int"], { jobs: ["bard"], wtype: "악기" }),
  1913: weapon(0, { atk: 110, matk: 0, def: 0, wlv: 4, elv: 70 }, ["int"], { jobs: ["bard"], rare: true, wtype: "악기" }),
  // Whips use the Bard class id with its female equipment gate.
  1950: weapon(3, { atk: 45, matk: 0, def: 0, wlv: 1, elv: 3 }, ["spd"], { jobs: ["bard"], gender: "f", wtype: "채찍" }),
  1954: weapon(2, { atk: 95, matk: 0, def: 0, wlv: 2, elv: 16 }, ["crit"], { jobs: ["bard"], gender: "f", wtype: "채찍" }),
  1958: weapon(2, { atk: 105, matk: 0, def: 0, wlv: 3, elv: 30 }, ["luk"], { jobs: ["bard"], gender: "f", wtype: "채찍" }),
  1964: weapon(0, { atk: 135, matk: 0, def: 0, wlv: 4, elv: 44 }, ["flee"], { jobs: ["bard"], gender: "f", rare: true, wtype: "채찍" }),
});

const PURE_MATK_WEAPON = Object.freeze({ baselineType: "롯드", output: "matkOnly" });
export const MOCHI_WEAPON_STAT_PROFILES = Object.freeze({
  13011: PURE_MATK_WEAPON,
  13076: PURE_MATK_WEAPON,
  13078: PURE_MATK_WEAPON,
});

export const MOCHI_EARLY_SPECIALIST_WEAPON_DROPS = Object.freeze({
  pirate_skel: [{ id: 13007, rate: 50 }],
  phen: [{ id: 13007, rate: 50 }],
  hornet: [{ id: 13012, rate: 50 }],
  wolf: [{ id: 13012, rate: 50 }],
  munak: [{ id: 13014, rate: 50 }],
  rocker: [{ id: 13301, rate: 50 }],
  merman: [{ id: 13301, rate: 50 }],
  plankton: [{ id: 13304, rate: 50 }],
  bigfoot: [{ id: 13304, rate: 50 }],
  bon_gun: [{ id: 13300, rate: 50 }],
  drops: [{ id: 13011, rate: 50 }],
  marse: [{ id: 13011, rate: 50 }],
  drainliar: [{ id: 13076, rate: 50 }],
  dokebi: [{ id: 13076, rate: 50 }],
  horong: [{ id: 13078, rate: 50 }],
});

export const MOCHI_T3_SPECIALIST_WEAPON_DROPS = Object.freeze({
  // Geffen Fields
  kobold_archer: [{ id: 13301, rate: 10 }],
  kobold_mace: [{ id: 1550, rate: 50 }],
  kobold: [{ id: 1950, rate: 10 }],
  // Goblin Camp / Goblin Throne
  goblin_1: [{ id: 1901, rate: 10 }],
  goblin_3: [{ id: 1905, rate: 10 }],
  goblin_4: [{ id: 1958, rate: 10 }],
  goblin_steam: [{ id: 1555, rate: 10 }, { id: 1954, rate: 10 }],
  goblin_king_t: [{ id: 13303, rate: 100 }],
  // Pyramid / Orc Village / Labyrinth / Glast Heim
  osiris: [{ id: 1558, rate: 100 }],
  orc_hero: [{ id: 1964, rate: 100 }],
  wraith: [{ id: 1553, rate: 10 }, { id: 1909, rate: 10 }],
  baphomet: [{ id: 13001, rate: 100 }, { id: 1913, rate: 100 }],
  dark_lord: [{ id: 13006, rate: 100 }, { id: 1557, rate: 100 }],
});

export function registerMochiSpecialistWeapons({ defineItem, dropTable, itemTranslations }) {
  if (typeof defineItem !== "function") throw new TypeError("Missing Mochi equipment defineItem binding");
  if (!dropTable || typeof dropTable !== "object") throw new TypeError("Missing Mochi equipment drop table");
  if (itemTranslations && (!itemTranslations["zh-TW"] || !itemTranslations.ja || !itemTranslations["pt-BR"])) {
    throw new TypeError("Missing Mochi equipment item translations");
  }

  for (const [id, definition] of Object.entries(MOCHI_SPECIALIST_WEAPONS)) {
    defineItem(Number(id), "weapon", definition.cardSlots, { ...definition.base }, { ...definition.options });
  }
  for (const drops of [MOCHI_EARLY_SPECIALIST_WEAPON_DROPS, MOCHI_T3_SPECIALIST_WEAPON_DROPS]) {
    for (const [monster, entries] of Object.entries(drops)) {
      if (!Array.isArray(dropTable[monster])) throw new TypeError(`Missing specialist weapon drop source: ${monster}`);
      for (const entry of entries) {
        if (!dropTable[monster].some(existing => existing.id === entry.id)) dropTable[monster].push({ ...entry });
      }
    }
  }
  if (!itemTranslations) return;
  Object.assign(itemTranslations["zh-TW"], {
    Murasame: "村雨", Hakujin: "白刃", Raksasa: "羅剎", Mikatsuki: "三日月",
    "Huuma Calm Mind": "風魔靜心手裏劍", "Huuma Wing Shuriken": "風魔翼手裏劍",
  });
  Object.assign(itemTranslations.ja, {
    Murasame: "村雨", Hakujin: "白刃", Raksasa: "羅刹", Mikatsuki: "三日月",
    "Huuma Calm Mind": "風魔手裏剣・静心", "Huuma Wing Shuriken": "風魔手裏剣・翼",
  });
  Object.assign(itemTranslations["pt-BR"], {
    Murasame: "Murasame", Hakujin: "Hakujin", Raksasa: "Raksasa", Mikatsuki: "Mikatsuki",
    "Huuma Calm Mind": "Shuriken Huuma da Mente Serena", "Huuma Wing Shuriken": "Shuriken Huuma de Asa",
  });
}

export function applyMochiSpecialistSolidAttributes(solidAttributes) {
  if (!solidAttributes || typeof solidAttributes !== "object") throw new TypeError("Missing solid attribute registry");
  for (const [id, definition] of Object.entries(MOCHI_SPECIALIST_WEAPONS)) {
    solidAttributes[id] = [...definition.solid];
  }
}
