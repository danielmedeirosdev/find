const { chromium } = require("@playwright/test");
const { createServer } = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
(async () => {
  let version = 1;
  let disconnected = false;
  const server = createServer((req, res) => {
    if (disconnected) {
      req.socket.destroy();
      return;
    }
    const pathname = new URL(req.url, "http://localhost").pathname;
    let file = path.join(process.cwd(), "dist", pathname);
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory())
      file = path.join(process.cwd(), "dist/index.html");
    const types = {
      ".js": "text/javascript",
      ".html": "text/html",
      ".css": "text/css",
      ".png": "image/png",
      ".webmanifest": "application/manifest+json",
      ".svg": "image/svg+xml",
    };
    res.setHeader(
      "Content-Type",
      types[path.extname(file)] || "application/octet-stream",
    );
    res.setHeader("Cache-Control", "no-store");
    let body = fs.readFileSync(file);
    if (pathname === "/sw.js")
      body = body
        .toString()
        .replace("onefind-offline-v1", `onefind-offline-v${version}`);
    res.end(body);
  });
  await new Promise((resolve) => server.listen(4177, "127.0.0.1", resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    await context.route("**/*", (route) =>
      new URL(route.request().url()).hostname === "127.0.0.1"
        ? route.continue()
        : route.abort(),
    );
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4177/?onefind_test=1");
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    const manifest = await page.evaluate(async () =>
      (await fetch(document.querySelector('link[rel="manifest"]').href)).json(),
    );
    assert.equal(manifest.display, "standalone");
    assert.equal(manifest.start_url, "/painel");
    for (const icon of manifest.icons) {
      assert.equal(
        await page.evaluate(
          (src) =>
            new Promise((resolve) => {
              const i = new Image();
              i.onload = () => resolve(`${i.width}x${i.height}`);
              i.onerror = () => resolve(null);
              i.src = src;
            }),
          icon.src,
        ),
        icon.sizes,
      );
    }
    const cdp = await context.newCDPSession(page);
    const installability = await cdp.send("Page.getInstallabilityErrors");
    assert.deepEqual(installability.installabilityErrors, []);
    console.log("PASS manifest, icons and Chromium installability checks");
    await page.evaluate(() => {
      const i = document.createElement("input");
      i.id = "unsaved-draft";
      i.value = "rascunho";
      document.body.append(i);
    });
    version = 2;
    await page.evaluate(async () =>
      (await navigator.serviceWorker.getRegistration()).update(),
    );
    await page.waitForFunction(async () =>
      (await caches.keys()).includes("onefind-offline-v2"),
    );
    await page.waitForFunction(
      async () => !(await caches.keys()).includes("onefind-offline-v1"),
    );
    assert.equal(await page.locator("#unsaved-draft").inputValue(), "rascunho");
    console.log(
      "PASS service worker update v1 → v2 without reload or draft loss",
    );
    await context.unrouteAll({ behavior: "ignoreErrors" });
    disconnected = true;
    await context.setOffline(true);
    await page.goto("http://127.0.0.1:4177/painel/dashboard?onefind_test=1");
    await page
      .getByRole("heading", { name: "Você está sem conexão" })
      .waitFor({ timeout: 5000 });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    await page.screenshot({
      path: "docs/management-screenshots/pwa-offline-390.png",
    });
    const cached = await page.evaluate(async () =>
      (
        await Promise.all(
          (await caches.keys()).map(async (name) =>
            (await (await caches.open(name)).keys()).map(
              (r) => new URL(r.url).pathname,
            ),
          ),
        )
      ).flat(),
    );
    assert.deepEqual(cached, ["/pwa/offline.html"]);
    console.log(
      "PASS offline fallback for deep link; only public offline notice cached, no customer/API data",
    );
    disconnected = false;
    await context.setOffline(false);
    await page.getByRole("link", { name: "Tentar novamente" }).click();
    await page.waitForSelector("#root");
    console.log("PASS reconnect and retry returns to online application");
    console.log(
      "NOT VERIFIED physical iPhone installation, standalone launch or OS-level app update; Chromium installability is not an installation test",
    );
  } finally {
    if (browser) await browser.close();
    await new Promise((resolve) => server.close(resolve));
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
