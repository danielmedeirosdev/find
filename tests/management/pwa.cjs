const { chromium } = require("@playwright/test");
const { spawn } = require("node:child_process");
(async () => {
  const server = spawn(
    process.execPath,
    ["node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "4177"],
    {
      env: {
        ...process.env,
        VITE_SUPABASE_URL: "https://stub.supabase.test",
        VITE_SUPABASE_ANON_KEY: "stub",
      },
      stdio: ["ignore", "pipe", "inherit"],
    },
  );
  await new Promise((resolve, reject) => {
    server.stdout.on("data", (d) => {
      if (d.toString().includes("Local:")) resolve();
    });
    server.on("error", reject);
  });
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
    const result = await page.evaluate(async () => ({
      secureContext: isSecureContext,
      manifest:
        document.querySelector('link[rel="manifest"]')?.getAttribute("href") ||
        null,
      appleStandalone:
        document.querySelector('meta[name="apple-mobile-web-app-capable"]')
          ?.content || null,
      serviceWorkers: (await navigator.serviceWorker.getRegistrations()).length,
      standalone: matchMedia("(display-mode: standalone)").matches,
    }));
    console.log(
      JSON.stringify(
        { audit: "PWA local Chromium mobile", ...result },
        null,
        2,
      ),
    );
    await page.reload();
    console.log("PASS online reload");
    await context.setOffline(true);
    let offlineAvailable = true;
    try {
      await page.reload({ timeout: 10000 });
    } catch {
      offlineAvailable = false;
    }
    console.log(
      JSON.stringify({
        offlineColdReload: offlineAvailable,
        installationVerified: false,
        iphoneSafariVerified: false,
      }),
    );
    if (!result.manifest)
      console.log(
        "BLOCKED PWA installation: no web app manifest in current application",
      );
    if (!result.serviceWorkers)
      console.log("UNSUPPORTED offline shell: no service worker registered");
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
