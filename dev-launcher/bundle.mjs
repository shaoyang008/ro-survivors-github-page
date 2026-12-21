import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const MAIN_PATH = "build/main-B5fPZH1M.js";
const MAIN_SHA256 = "c20309a641d2035b17314b75c8b6142436438589779db67a34a2b8bf3d63041f";
const ENGINE_PATH = "build/soul_linker-JI7_ZzFw.js";
const ENGINE_SHA256 = "2809fb625eeef9d40c5d62cae535acb4d21841bafc82f215ea41f1352dd72b07";

function requireOnce(source, anchor, description) {
  const first = source.indexOf(anchor);
  if (first < 0 || source.indexOf(anchor, first + anchor.length) !== -1) {
    throw new Error(`Dev launcher: expected exactly one ${description}`);
  }
}

export async function validatedBundle(gameRoot) {
  const [main, engine, account, html, bridge] = await Promise.all([
    readFile(join(gameRoot, ...MAIN_PATH.split("/")), "utf8"),
    readFile(join(gameRoot, ...ENGINE_PATH.split("/")), "utf8"),
    readFile(join(gameRoot, "private-account.js"), "utf8"),
    readFile(join(gameRoot, "index.html"), "utf8"),
    readFile(new URL("./panel.js", import.meta.url), "utf8"),
  ]);
  const actualHash = createHash("sha256").update(main.replace(/\r\n/g, "\n")).digest("hex");
  if (actualHash !== MAIN_SHA256) {
    throw new Error(`Dev launcher: unsupported main bundle SHA-256 ${actualHash}`);
  }
  const engineHash = createHash("sha256").update(engine.replace(/\r\n/g, "\n")).digest("hex");
  if (engineHash !== ENGINE_SHA256) {
    throw new Error(`Dev launcher: unsupported engine bundle SHA-256 ${engineHash}`);
  }
  requireOnce(account, `await import("./${MAIN_PATH}")`, "game bootstrap import");
  requireOnce(html, 'src="./private-account.js?v=13"', "account bootstrap");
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
  requireOnce(main, "hurtPlayer(e,t,s=!1)", "native player damage");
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
    path: `/${MAIN_PATH}`, body: `${main
      .replace(creationJobs, "s=[...Wt,...za]")
      .replace(creationEquipment, "io(p)")
      .replace(creationEquipmentNote, 'G=""')}\n${bridge}`,
    engine: { path: `/${ENGINE_PATH}`, body: engine },
  };
}
