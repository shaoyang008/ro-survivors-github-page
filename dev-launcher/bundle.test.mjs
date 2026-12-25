// Validate actual delivered JS bundles through the real launcher validator.
// Minimal HTML/account fixtures test auto-discovery and native injection guards.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatedBundle } from "./bundle.mjs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url));

test("actual delivered bundles satisfy auto-discovery and native injection guards", async () => {
  const fixture = await mkdtemp(join(tmpdir(), "dev-bundle-"));
  try {
    const buildFiles = await readdir(join(root, "build"));
    const mainName = buildFiles.find(name => /^main-[^/]+\.js$/.test(name));
    const engineName = buildFiles.find(name => /^soul_linker-[^/]+\.js$/.test(name));
    assert.ok(mainName, "expected a build/main-*.js file");
    assert.ok(engineName, "expected a build/soul_linker-*.js file");

    const build = join(fixture, "build");
    await mkdir(build);
    const main = await readFile(join(root, "build", mainName), "utf8");
    const engine = await readFile(join(root, "build", engineName), "utf8");
    await Promise.all([
      writeFile(join(build, mainName), main),
      writeFile(join(build, engineName), engine),
      writeFile(join(fixture, "private-account.js"), `await import("./build/${mainName}");`),
      writeFile(join(fixture, "index.html"), '<script src="./private-account.js?v=13"></script><form id="private-login-form"></form><div id="charcreate"></div><div id="hud"></div>'),
    ]);
    const validated = await validatedBundle(fixture);
    assert.equal(validated.path, "/build/" + mainName);
    assert.equal(validated.engine.path, "/build/" + engineName);
    assert.equal(validated.engine.body, engine);
    assert(validated.body.includes("s=[...Wt,...za]"));
    assert(!validated.body.includes("s=Mt()?za:Wt"));
    assert(!validated.body.includes("p.dev?H7(p):io(p)"));
    assert(validated.body.endsWith(await readFile(new URL("./panel.js", import.meta.url), "utf8")));
    const script = join(fixture, "combined.mjs");
    await writeFile(script, validated.body);
    execFileSync(process.execPath, ["--check", script]);

    // Updated bundles that keep all required native anchors should pass without hash pinning.
    await writeFile(join(build, mainName), main.replace(/\r?\n/g, "\r\n") + "\n// updated");
    await writeFile(join(build, engineName), engine + "\n// updated");
    await validatedBundle(fixture);

    // Missing a required structural anchor must still fail loudly.
    await writeFile(join(build, mainName), main.replace("damageEnemy(e,t,s)", "removedDamageEnemy(e,t,s)"));
    await assert.rejects(validatedBundle(fixture), /native damage anchor/);
    await writeFile(join(build, mainName), main);
    await writeFile(join(build, engineName), engine.replace("saveState(){", "removedSaveState(){"));
    await assert.rejects(validatedBundle(fixture), /native skill state serialization/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
