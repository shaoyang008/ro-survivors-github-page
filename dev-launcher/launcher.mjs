import { randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
import { realpath, stat } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { validatedBundle } from "./bundle.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const gameRoot = join(root, "ro-survivors-frontend-2026-12-02");
const accountId = "mochi-dev";
const mimeTypes = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2",
  ".ttf": "font/ttf", ".mp3": "audio/mpeg", ".ogg": "audio/ogg",
  ".wav": "audio/wav", ".wasm": "application/wasm", ".webm": "video/webm",
};
const csp = [
  "default-src 'self'", "connect-src 'self' data:", "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:",
  "media-src 'self' data: blob:", "worker-src 'self' blob:", "form-action 'self'",
  "object-src 'none'", "base-uri 'self'",
].join("; ");

function sendJson(res, status, value) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(value));
}

async function readJson(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8 * 1024 * 1024) throw new Error("Request body exceeds 8 MiB");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function browserPath() {
  const explicit = process.env.MOCHI_DEV_BROWSER_PATH;
  if (explicit) {
    if (!existsSync(explicit)) throw new Error("MOCHI_DEV_BROWSER_PATH does not exist");
    return explicit;
  }
  const candidates = [
    chromium.executablePath(),
    process.env.PROGRAMFILES && join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
    process.env["ProgramFiles(x86)"] && join(process.env["ProgramFiles(x86)"], "Microsoft", "Edge", "Application", "msedge.exe"),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  ].filter(Boolean);
  const found = candidates.find(existsSync);
  if (!found) throw new Error("No Chromium browser found; install Playwright Chromium or set MOCHI_DEV_BROWSER_PATH");
  return found;
}

export async function launchDevSession({ headless = false } = {}) {
  const bundle = await validatedBundle(gameRoot);
  const realGameRoot = await realpath(gameRoot);
  const realMainPath = await realpath(join(gameRoot, ...bundle.path.slice(1).split("/")));
  const realEnginePath = await realpath(join(gameRoot, ...bundle.engine.path.slice(1).split("/")));
  const token = randomBytes(32).toString("hex");
  let active = true;
  let save = null;
  let revision = 0;
  let server, browser, context, page, closePromise;
  let resolveClosed;
  const closed = new Promise(resolveClosedPromise => { resolveClosed = resolveClosedPromise; });

  function close(reason = "closed") {
    if (closePromise) return closePromise;
    active = false;
    save = null;
    revision = 0;
    closePromise = (async () => {
      try {
        try {
          if (context) await context.close();
        } finally {
          if (browser) await browser.close();
        }
      } finally {
        try {
          if (server?.listening) {
            server.closeAllConnections();
            await new Promise((resolveClose, rejectClose) => server.close(error => error ? rejectClose(error) : resolveClose()));
          }
        } finally {
          resolveClosed(reason);
        }
      }
    })();
    return closePromise;
  }

  server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", csp);
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    try {
      if (!active || req.headers.host !== `127.0.0.1:${server.address().port}` || req.headers["x-mochi-dev-token"] !== token) {
        return sendJson(res, 403, { error: "Development session unavailable" });
      }
      const url = new URL(req.url, `http://127.0.0.1:${server.address().port}`);
      if (url.pathname === "/api/private/login" && req.method === "POST") {
        const body = await readJson(req);
        if (!active || body.id !== accountId) return sendJson(res, 403, { error: "Only the disposable account is available" });
        return sendJson(res, 200, { id: accountId, revision, save });
      }
      if (url.pathname === `/api/private/save/${accountId}` && req.method === "PUT") {
        const body = await readJson(req);
        if (!active) return sendJson(res, 403, { error: "Session ended" });
        if (body.revision !== revision) return sendJson(res, 409, { error: "Save conflict", currentRevision: revision });
        if (body.save?.format !== "ro-survivors-save" || body.save?.version !== 1 || !body.save.data) {
          return sendJson(res, 400, { error: "Invalid disposable save" });
        }
        save = body.save;
        revision++;
        return sendJson(res, 200, { id: accountId, revision });
      }
      if (url.pathname === "/standalone-party-config.json") return sendJson(res, 200, { enabled: false });
      if (url.pathname === "/standalone-town-config.json") return sendJson(res, 503, { error: "Online town disabled in Dev Mode" });
      if (url.pathname.startsWith("/api/") || url.pathname === bundle.path || !["GET", "HEAD"].includes(req.method)) {
        return sendJson(res, 403, { error: "Unavailable in Dev Mode" });
      }
      const requestedPath = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
      const file = await realpath(resolve(gameRoot, `.${requestedPath}`));
      const inside = relative(realGameRoot, file);
      if (file === realMainPath || file === realEnginePath) return sendJson(res, 403, { error: "Bundle requires validation" });
      if (!inside || inside.startsWith("..") || isAbsolute(inside) || !(await stat(file)).isFile()) {
        return sendJson(res, 404, { error: "Not found" });
      }
      res.writeHead(200, { "Content-Type": mimeTypes[extname(file).toLowerCase()] ?? "application/octet-stream" });
      if (req.method === "HEAD") return res.end();
      const stream = createReadStream(file);
      stream.on("error", error => res.destroy(error));
      stream.pipe(res);
    } catch (error) {
      if (!res.headersSent) sendJson(res, 404, { error: "Request unavailable" });
      else res.destroy(error);
    }
  });
  server.on("upgrade", (_req, socket) => socket.destroy());

  try {
    await new Promise((resolveListen, rejectListen) => {
      server.once("error", rejectListen);
      server.listen(0, "127.0.0.1", resolveListen);
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({
      executablePath: browserPath(),
      headless,
      args: ["--disable-background-networking", "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1", "--force-webrtc-ip-handling-policy=disable_non_proxied_udp", ...(headless ? ["--enable-unsafe-swiftshader"] : [])],
    });
    context = await browser.newContext({
      serviceWorkers: "block",
      extraHTTPHeaders: { "x-mochi-dev-token": token },
      locale: "zh-TW",
    });
    await context.exposeBinding("__mochiDevExit", ({ page: caller }) => {
      if (caller !== page || !active) throw new Error("Invalid development session");
      void close("exit").catch(error => console.error("Dev launcher cleanup failed:", error));
    });
    await context.addInitScript(() => {
      Object.defineProperty(globalThis, "RTCPeerConnection", { value: undefined, configurable: false });
      Object.defineProperty(globalThis, "webkitRTCPeerConnection", { value: undefined, configurable: false });
    });
    await context.routeWebSocket("**/*", socket => socket.close({ code: 1008, reason: "Disabled in Dev Mode" }));
    let initialNavigation = true;
    await context.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      let requestFrame = null;
      if (request.isNavigationRequest()) {
        try { requestFrame = request.frame(); } catch { /* Navigation can start before a popup frame exists. */ }
      }
      if (active && requestFrame && requestFrame === page.mainFrame() && url.origin !== origin) {
        void close("navigation").catch(error => console.error("Dev launcher cleanup failed:", error));
        return route.abort("blockedbyclient");
      }
      if (!active || url.origin !== origin) return route.abort("blockedbyclient");
      const talentReferencePage = url.origin === origin && url.pathname === "/talents.html" &&
        request.isNavigationRequest() && (!requestFrame || requestFrame !== page.mainFrame());
      if (request.isNavigationRequest() && !talentReferencePage) {
        if (!initialNavigation || !requestFrame || requestFrame !== page.mainFrame() || url.pathname !== "/") {
          void close("navigation").catch(error => console.error("Dev launcher cleanup failed:", error));
          return route.abort("blockedbyclient");
        }
        initialNavigation = false;
      }
      if (url.pathname === bundle.path) {
        return route.fulfill({ status: 200, contentType: "text/javascript; charset=utf-8", headers: { "Cache-Control": "no-store" }, body: bundle.body });
      }
      if (url.pathname === bundle.engine.path) {
        return route.fulfill({ status: 200, contentType: "text/javascript; charset=utf-8", headers: { "Cache-Control": "no-store" }, body: bundle.engine.body });
      }
      return route.continue();
    });
    page = await context.newPage();
    context.on("page", opened => {
      const url = new URL(opened.url() || "about:blank");
      if (opened !== page && url.protocol !== "about:" &&
          (url.origin !== origin || url.pathname !== "/talents.html")) {
        void opened.close().catch(error => console.error("Failed to close popup:", error));
      } else if (opened !== page && url.protocol === "about:") {
        void opened.waitForURL(`${origin}/talents.html`, { timeout: 1000 }).catch(() =>
          opened.close().catch(error => console.error("Failed to close popup:", error)));
      }
    });
    page.on("close", () => void close("window closed").catch(error => console.error("Dev launcher cleanup failed:", error)));
    await page.goto(`${origin}/`, { waitUntil: "domcontentloaded" });
    await page.locator("#private-player-id").fill(accountId);
    await page.locator("#private-login-form button").click();
    await page.locator("#mochi-dev-status").waitFor({ state: "attached", timeout: 120000 });
    await page.locator("#charselect:not(.hidden)").waitFor({ timeout: 120000 });
    return { page, context, origin, close, closed };
  } catch (error) {
    await close("startup error");
    throw error;
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let session;
  try {
    session = await launchDevSession();
    console.log("Dev Mode is running in an isolated browser. Exit with the panel button or close the window.");
    for (const signal of ["SIGINT", "SIGTERM"]) {
      process.once(signal, () => void session.close(signal).catch(error => console.error("Dev launcher cleanup failed:", error)));
    }
    await session.closed;
    console.log("Dev Mode session ended.");
  } catch (error) {
    console.error("Dev launcher failed:", error);
    process.exitCode = 1;
  }
}
