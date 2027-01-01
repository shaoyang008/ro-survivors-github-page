import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

function requireOnce(source, anchor, description) {
  const first = source.indexOf(anchor);
  if (first < 0 || source.indexOf(anchor, first + anchor.length) !== -1) {
    throw new Error(`Dev launcher: expected exactly one ${description}`);
  }
}

function requirePatternOnce(source, pattern, description) {
  const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
  const matches = [...source.matchAll(new RegExp(pattern.source, flags))];
  if (matches.length !== 1) {
    throw new Error(`Dev launcher: expected exactly one ${description} (found ${matches.length})`);
  }
  return matches[0];
}

async function resolveBundlePaths(gameRoot, account) {
  // 1. Discover main bundle from private-account.js, fallback to build/ directory scan.
  let mainPath = null;
  const mainMatch = account.match(/import\(\s*["']\.\/(build\/main-[^"']+\.js)["']\s*\)/);
  if (mainMatch) {
    mainPath = mainMatch[1];
  } else {
    const files = await readdir(join(gameRoot, "build"));
    const mains = files.filter(name => /^main-[^/]+\.js$/.test(name));
    if (mains.length !== 1) {
      throw new Error(`Dev launcher: expected exactly one build/main-*.js bundle (found ${mains.length})`);
    }
    mainPath = `build/${mains[0]}`;
  }

  const main = await readFile(join(gameRoot, ...mainPath.split("/")), "utf8");

  // 2. Discover engine bundle (soul_linker-*.js) referenced by main, fallback to build/ scan.
  let enginePath = null;
  const engineRefs = [...new Set([...main.matchAll(/["']\.\/(soul_linker-[^"']+\.js)["']/g)].map(m => m[1]))];
  if (engineRefs.length === 1) {
    enginePath = `build/${engineRefs[0]}`;
  } else {
    const files = await readdir(join(gameRoot, "build"));
    const engines = files.filter(name => /^soul_linker-[^/]+\.js$/.test(name));
    if (engines.length !== 1) {
      throw new Error(`Dev launcher: expected exactly one build/soul_linker-*.js bundle (found ${engines.length})`);
    }
    enginePath = `build/${engines[0]}`;
  }

  const engine = await readFile(join(gameRoot, ...enginePath.split("/")), "utf8");
  return { mainPath, main, enginePath, engine };
}

const devStarterWeaponsHelper = `
function __mochiGiveDevStarterWeapons(created) {
  const c = st(created.id);
  if (!c) return;
  const baseJob = _e(c.job)?.base ?? c.job;
  const baseWeapons = {
    swordsman: ["검", "양손검", "창", "한손창", "양손창"],
    acolyte: ["롯드", "클럽"],
    thief: ["단검"],
    merchant: ["도끼", "양손도끼"],
    mage: ["롯드"],
    archer: ["활"],
  };
  const secondJobExtras = {
    assassin: ["카타르"],
    monk: ["너클"],
    bard: ["악기"],
    dancer: ["채찍"],
  };
  const wantedTypes = [
    ...(baseWeapons[baseJob] ?? []),
    ...(secondJobExtras[c.job] ?? []),
  ];
  if (!wantedTypes.length) return;

  const ownedTypes = new Set(
    c.inventory
      .filter(item => item.owner === c.id)
      .map(item => Ae[item.itemId])
      .filter(def => def && def.slot === "weapon")
      .map(def => def.wtype)
  );

  let changed = false;
  for (const wtype of wantedTypes) {
    if (ownedTypes.has(wtype)) continue;
    const candidates = Object.entries(Ae)
      .map(([rawId, def]) => ({ id: Number(rawId), def }))
      .filter(({ def }) => def && def.slot === "weapon" && def.wtype === wtype && Ao(c, def))
      .sort((a, b) =>
        (a.def.starter ? 0 : 1) - (b.def.starter ? 0 : 1) ||
        (Du(a.id) ? 1 : 0) - (Du(b.id) ? 1 : 0) ||
        a.id - b.id
      );
    const pick = candidates[0];
    if (!pick) continue;
    const item = pick.def.starter
      ? { ...Lh(pick.id, pick.def.cardSlots ?? 0), owner: c.id }
      : { ...Lh(pick.id, ig(pick.id, 0)), quality: 0, affixes: [], ilvl: 1, tier: 1, owner: c.id };
    c.inventory.push(item);
    ownedTypes.add(wtype);
    changed = true;
  }
  if (changed) io(c);
}
`;

export async function validatedBundle(gameRoot) {
  const [account, html, bridge] = await Promise.all([
    readFile(join(gameRoot, "private-account.js"), "utf8"),
    readFile(join(gameRoot, "index.html"), "utf8"),
    readFile(new URL("./panel.js", import.meta.url), "utf8"),
  ]);

  const { mainPath, main, enginePath, engine } = await resolveBundlePaths(gameRoot, account);

  // Structural anchor checks (no hardcoded SHA-256 so pulling updated bundles works cleanly).
  requireOnce(account, `await import("./${mainPath}")`, "game bootstrap import");
  requirePatternOnce(html, /src="\.\/private-account\.js(?:\?v=\d+)?"/, "account bootstrap");
  requireOnce(html, 'id="private-login-form"', "login form");
  requireOnce(html, 'id="charcreate"', "native character creation screen");
  requireOnce(html, 'id="hud"', "native gameplay HUD");
  requireOnce(main, "function Zi(", "native session start anchor");
  requireOnce(main, "function aG(a,e)", "native character creation lifecycle");
  requireOnce(main, "damageEnemy(e,t,s)", "native damage anchor");
  requireOnce(main, "n.mochiCollisionProfile", "native projectile collision profile");
  requireOnce(main, "killContext?.normalRewardMultiplier", "native ordinary reward modifier");
  requireOnce(main, "freshChoices(){", "native skill eligibility");
  requireOnce(main, "chooseSkillDeity(e){", "native deity selection");
  requireOnce(main, "const Mv = (a,", "native specialization selection");
  requireOnce(main, "spawnEnemy(e,t,s=!0,n,o=!1)", "native monster spawn");
  requireOnce(main, "vanishEnemy(e){", "native monster removal");
  // The private-server build adds two damage flags. Match the declaration,
  // including its opening brace, so ordinary hurtPlayer calls do not count.
  requirePatternOnce(main,
    /\bhurtPlayer\s*\(\s*e\s*,\s*t\s*,\s*s\s*=\s*(?:!\s*1|false)(?:\s*,\s*magic\s*=\s*(?:false|!\s*1)\s*,\s*fire\s*=\s*(?:false|!\s*1))?\s*\)\s*\{/,
    "native player damage");
  requireOnce(main, "gainExp(e){", "native run progression");
  requireOnce(main, "updateRunWeapons(dt) {", "native active skill update loop");
  requireOnce(main, 'data-skill="${e}"', "native skill bar binding");
  requireOnce(main, "grantSkills(e){", "native skill grant lifecycle");
  requireOnce(main, "addWeapon(e,t=!0){", "native active skill creation lifecycle");
  requireOnce(main, "setSkillDeity(e){", "native deity lifecycle");
  requireOnce(main, "syncSkillDeity(){", "native deity rank lifecycle");
  requireOnce(engine, "Mn as ActiveWeapon", "native active skill class");
  requireOnce(engine, "skill.cfg.mochiProjectileCollisionProfile", "native projectile profile initializer");
  requireOnce(engine, "saveState(){", "native skill state serialization");
  requireOnce(engine, "loadState(e){", "native skill state restoration");
  const creationJobs = "s=Mt()?za:Wt";
  const creationEquipment = "p.dev?H7(p):io(p)";
  const creationEquipmentNote = 'G=R.rank===2?`<br>🔧 ${d("Personaje de pruebas: empieza a Nv {lv} y Job Lv {jl}, con todos sus puntos por repartir y equipo legendario de unos {gs} de gearscore.",{lv:NM,jl:OM,gs:uc})}`:""';
  requireOnce(main, creationJobs, "native character creation job list");
  requireOnce(main, creationEquipment, "native test character equipment assignment");
  requireOnce(main, creationEquipmentNote, "native test character equipment description");
  return {
    path: `/${mainPath}`,
    body: `${main
      .replace(creationJobs, "s=[...Wt,...za]")
      .replace(creationEquipment, "(io(p),__mochiGiveDevStarterWeapons(p))")
      .replace(creationEquipmentNote, 'G=""')}
${devStarterWeaponsHelper}
${bridge}`,
    engine: { path: `/${enginePath}`, body: engine },
  };
}
