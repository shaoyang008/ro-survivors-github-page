export const NINJA_JOB = "ninja";
export const CHUNIN_JOB = "chunin";
export const JONIN_JOB = "jonin";

export function chuninDefinition(ninja, translations) {
  translations.en.Chunin = "Chunin";
  translations["zh-TW"].Chunin = "中忍";
  return {
    ...ninja,
    id: CHUNIN_JOB,
    base: NINJA_JOB,
    name: "Chunin",
    desc: "Chunin",
    hp: ninja.hp * 2.5,
    rank: 2,
  };
}

export function migrateAwakenedNinja(character, activeRun) {
  if (activeRun || character.dev || character.job !== NINJA_JOB ||
      character.promotion || !(character.stagesCleared ?? []).includes("prt_castle")) {
    return character;
  }
  const level = character.jobLevel ?? 1;
  if (level < 50) return character;
  return {
    ...character,
    job: CHUNIN_JOB,
    promotion: CHUNIN_JOB,
    jobLevel: Math.max(1, level - 50),
    standalonePromotion: {
      version: 1,
      baseJob: NINJA_JOB,
      baseJobLevel: 50,
      baseJobExp: 0,
    },
  };
}
