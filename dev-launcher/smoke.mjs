import assert from "node:assert/strict";
import { createServer } from "node:http";
import { launchDevSession } from "./launcher.mjs";

const sentinel = createServer((_req, res) => {
  contacts++;
  res.writeHead(200).end();
});
let contacts = 0;
sentinel.on("upgrade", (_req, socket) => { contacts++; socket.destroy(); });
await new Promise((resolve, reject) => {
  sentinel.once("error", reject);
  sentinel.listen(0, "127.0.0.1", resolve);
});
const otherOrigin = `http://127.0.0.1:${sentinel.address().port}`;
let session;
try {
  session = await launchDevSession({ headless: true });
  assert.match(await session.page.locator("#mochi-dev-status").textContent(), /獨立測試/);
  assert.equal(await session.page.locator("#mochi-dev-exit").textContent(), "退出");
  assert.deepEqual(await session.page.locator("#mochi-dev-tabs button").allTextContents(), ["角色", "技能", "怪物"]);
  const unauthenticated = await fetch(session.origin);
  assert.equal(unauthenticated.status, 403);
  const checks = await session.page.evaluate(async other => {
    localStorage.setItem("mochi-dev-smoke", "temporary");
    const externalBlocked = await fetch(other).then(() => false, () => true);
    const inlineAsset = await fetch("data:image/png;base64,iVBORw0KGgo=").then(response => response.ok);
    const privateBlocked = (await fetch("/api/private/mail")).status === 403;
    const partyDisabled = !(await (await fetch("/standalone-party-config.json")).json()).enabled;
    const serviceWorkers = await navigator.serviceWorker.getRegistrations();
    const socketBlocked = await new Promise(resolve => {
      const ws = new WebSocket(other.replace("http:", "ws:"));
      ws.addEventListener("open", () => { ws.close(); resolve(false); });
      ws.addEventListener("error", () => resolve(true));
      ws.addEventListener("close", () => resolve(true));
      setTimeout(() => resolve(false), 5000);
    });
    const login = await fetch("/api/private/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "mochi-dev" }),
    }).then(response => response.json());
    const save = {
      format: "ro-survivors-save", version: 1,
      data: { "ro-survivors.characters.v1": [{ id: "smoke-sentinel" }] },
    };
    const saved = await fetch("/api/private/save/mochi-dev", {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ revision: login.revision, save }),
    });
    const stored = await fetch("/api/private/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "mochi-dev" }),
    }).then(response => response.json());
    return {
      externalBlocked, inlineAsset, privateBlocked, partyDisabled, serviceWorkers: serviceWorkers.length, socketBlocked,
      memorySave: saved.ok && stored.save.data["ro-survivors.characters.v1"][0].id === "smoke-sentinel",
    };
  }, otherOrigin);
  assert.deepEqual(checks, { externalBlocked: true, inlineAsset: true, privateBlocked: true, partyDisabled: true, serviceWorkers: 0, socketBlocked: true, memorySave: true });
  assert.equal(contacts, 0);

  await Promise.all([
    session.page.reload().catch(() => {}),
    session.closed.then(reason => assert.equal(reason, "navigation")),
  ]);
  assert.equal(session.page.isClosed(), true);
  await assert.rejects(fetch(session.origin));

  session = await launchDevSession({ headless: true });
  assert.equal(await session.page.evaluate(() => localStorage.getItem("mochi-dev-smoke")), null);
  const freshSave = await session.page.evaluate(async () => {
    const response = await fetch("/api/private/login", {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: "mochi-dev" }),
    });
    return (await response.json()).save;
  });
  assert.ok(!JSON.stringify(freshSave).includes("smoke-sentinel"));
  await session.page.locator("#mochi-dev-exit").evaluate(button => button.click()).catch(error => {
    if (!session.page.isClosed()) throw error;
  });
  assert.equal(await session.closed, "exit");
  assert.equal(session.page.isClosed(), true);
  await assert.rejects(fetch(session.origin));
  console.log("Smoke passed: launch, isolation, reload cleanup, fresh session and exit cleanup.");
} finally {
  if (session) await session.close("smoke cleanup");
  await new Promise(resolve => sentinel.close(resolve));
}
