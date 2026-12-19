import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const MAIN_PATH = "build/main-B5fPZH1M.js";
const MAIN_SHA256 = "03562cee0c3797d2fb7d350cf3971f33c7305279ac7e5fe419185a8ee3c25679";
const ENGINE_PATH = "build/soul_linker-JI7_ZzFw.js";
const ENGINE_SHA256 = "c004abbf968fb1fa7ab9c600e5a761efa6e822b5c0f67b3d84e94ef062c57998";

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
  const actualHash = createHash("sha256").update(main).digest("hex");
  if (actualHash !== MAIN_SHA256) {
    throw new Error(`Dev launcher: unsupported main bundle SHA-256 ${actualHash}`);
  }
  const engineHash = createHash("sha256").update(engine).digest("hex");
  if (engineHash !== ENGINE_SHA256) {
    throw new Error(`Dev launcher: unsupported engine bundle SHA-256 ${engineHash}`);
  }
  requireOnce(account, `await import("./${MAIN_PATH}")`, "game bootstrap import");
  requireOnce(html, 'src="./private-account.js?v=12"', "account bootstrap");
  requireOnce(html, 'id="private-login-form"', "login form");
  requireOnce(html, 'id="charcreate"', "native character creation screen");
  requireOnce(html, 'id="hud"', "native gameplay HUD");
  requireOnce(main, "function Zi(", "native session start anchor");
  requireOnce(main, "function aG(a,e)", "native character creation lifecycle");
  requireOnce(main, "damageEnemy(e,t,s)", "native damage anchor");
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
  requireOnce(engine, "saveState(){", "native skill state serialization");
  requireOnce(engine, "loadState(e){", "native skill state restoration");
  return {
    path: `/${MAIN_PATH}`, body: `${main}\n${bridge}`,
    engine: { path: `/${ENGINE_PATH}`, body: engine },
  };
}
