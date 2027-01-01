import { chromium } from "@playwright/test";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { extname } from "node:path";

// Replay the prerendered production page in a fresh browser context.
// No network requests leave Playwright. Gzip is a per-resource estimate.
const site = "http://127.0.0.1:3199";
const html = readFileSync(".next/server/app/index.html");
const user = {
  id: "00000000-0000-4000-8000-000000000001",
  fullname: "Demo User",
  username: "demo",
  email: "demo@example.test",
};
const tasks = Array.from({ length: 100 }, (_, i) => ({
  id: String(i + 1),
  user_id: user.id,
  title: "Task " + (i + 1),
  description: "Sample",
  created_at: "2027-01-01T12:00:00Z",
  priority: "MEDIUM",
  status: "PENDING",
  due_at: null,
  started_at: null,
  completed_at: null,
}));
const kib = (n) => +(n / 1024).toFixed(1);
const median = (arr) =>
  arr.toSorted((a, b) => a - b)[Math.floor(arr.length / 2)];
const browser = await chromium.launch();
async function measure(signedIn) {
  const context = await browser.newContext({
    serviceWorkers: "block",
    viewport: { width: 1366, height: 900 },
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const requests = [],
      assets = [],
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await context.route("**/*", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      if (url.origin === site && path === "/")
        return route.fulfill({ contentType: "text/html", body: html });
      if (
        url.origin === site &&
        path.startsWith("/_next/static/") &&
        /^[/a-zA-Z0-9_.-]+$/.test(path)
      ) {
        const file = ".next/" + path.slice("/_next/".length);
        const body = readFileSync(file);
        const ext = extname(file);
        const contentType =
          {
            ".js": "application/javascript",
            ".css": "text/css",
            ".woff2": "font/woff2",
          }[ext] ?? "application/octet-stream";
        assets.push({ ext, body });
        return route.fulfill({ body, contentType });
      }
      const headers = {
        "access-control-allow-origin": site,
        "access-control-allow-methods": "GET",
        "access-control-allow-headers": "authorization, content-type",
      };
      const api = path.endsWith("/api/v1/users/" + user.id)
        ? "user"
        : /\/api\/v1\/tasks\/?$/.test(path)
          ? "tasks"
          : null;
      if (api && req.method() === "OPTIONS")
        return route.fulfill({ status: 204, headers });
      if (api && req.method() === "GET") {
        requests.push(api);
        return route.fulfill({ headers, json: api === "user" ? user : tasks });
      }
      if (path !== "/favicon.ico")
        errors.push("Blocked unexpected request for " + path);
      return route.abort();
    });
    if (signedIn)
      await page.addInitScript((u) => {
        localStorage.setItem("user", JSON.stringify(u));
        localStorage.setItem("token", "mock-only");
      }, user);
    await page.goto(site);
    if (signedIn)
      await page.waitForFunction(
        () => document.querySelectorAll("article").length === 100,
      );
    else
      await page.getByText("You're not signed in", { exact: true }).waitFor();
    await page.evaluate(() => document.fonts.ready);
    const js = assets.filter((a) => a.ext === ".js");
    const result = {
      view: signedIn ? "100 tasks" : "Guest",
      scripts: js.length,
      jsKiB: kib(js.reduce((s, a) => s + a.body.length, 0)),
      gzipJsKiB: kib(js.reduce((s, a) => s + gzipSync(a.body).length, 0)),
      cssKiB: kib(
        assets
          .filter((a) => a.ext === ".css")
          .reduce((s, a) => s + a.body.length, 0),
      ),
      fontKiB: kib(
        assets
          .filter((a) => a.ext === ".woff2")
          .reduce((s, a) => s + a.body.length, 0),
      ),
      api: requests.join(", ") || "none",
    };
    if (signedIn) {
      const search = page.getByRole("searchbox");
      await search.focus();
      await page.evaluate(() => {
        document.addEventListener(
          "input",
          () => {
            window.lastInput = performance.now();
          },
          true,
        );
      });
      const timings = { filter: [], restore: [] };
      for (let i = 0; i < 8; i++) {
        for (const [value, count, key] of [
          ["Task 99", 1, "filter"],
          ["", 100, "restore"],
        ]) {
          await search.fill(value);
          const ms = await page.evaluate(async (n) => {
            const frame = () =>
              new Promise((resolve) => requestAnimationFrame(resolve));
            while (document.querySelectorAll("article").length !== n) {
              if (performance.now() - window.lastInput > 4000)
                throw Error("Unexpected task count");
              await frame();
            }
            await frame();
            await frame();
            return performance.now() - window.lastInput;
          }, count);
          if (i) timings[key].push(ms);
        }
      }
      result.filterMs = Math.round(median(timings.filter));
      result.restoreMs = Math.round(median(timings.restore));
      result.apiAfterSearch = requests.join(", ");
    }
    if (errors.length) throw Error(errors.join("\n"));
    return result;
  } finally {
    await context.close();
  }
}
try {
  console.table([await measure(false), await measure(true)]);
  console.log(
    "Search timings: median input to two animation frames after expected row count, 7 samples. Local lab only.",
  );
} finally {
  await browser.close();
}
