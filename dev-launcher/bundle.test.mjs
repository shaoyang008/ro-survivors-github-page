// Validate actual delivered JS bundles through the real launcher validator.
// Minimal HTML/account fixtures test the existing bootstrap guards; they are
// not a substitute for running the full game in Playwright.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { validatedBundle } from "./bundle.mjs";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url));
const mainName = "main-B5fPZH1M.js", engineName = "soul_linker-JI7_ZzFw.js";

test("actual delivered bundles satisfy pinned hashes and native injection guards", async () => {
  const fixture = await mkdtemp(join(tmpdir(), "knight-bundle-"));
  try {
    const build = join(fixture, "build");
    await mkdir(build);
    const main = await readFile(join(root, "build", mainName), "utf8");
    const engine = await readFile(join(root, "build", engineName), "utf8");
    await Promise.all([
      writeFile(join(build, mainName), main),
      writeFile(join(build, engineName), engine),
      writeFile(join(fixture, "private-account.js"), 'await import("./build/main-B5fPZH1M.js");'),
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
    // Native checkout may use CRLF rather than LF; the validator normalizes it.
    await writeFile(join(build, mainName), main.replace(/\r?\n/g, "\r\n"));
    await validatedBundle(fixture);
    // Keep existing fail-closed behavior: changing either pinned bundle must fail.
    await writeFile(join(build, mainName), main + "\n// changed");
    await assert.rejects(validatedBundle(fixture), /unsupported main bundle SHA-256/);
    await writeFile(join(build, mainName), main);
    await writeFile(join(build, engineName), engine + "\n// changed");
    await assert.rejects(validatedBundle(fixture), /unsupported engine bundle SHA-256/);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
