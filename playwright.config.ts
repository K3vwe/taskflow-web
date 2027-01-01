import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3100";
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  forbidOnly: !!process.env.CI,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: [["line"], ["html", { open: "never" }]],
  use: {
    baseURL,
    timezoneId: "America/Chicago",
    locale: "en-US",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "off",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
    { name: "mobile-webkit", use: { ...devices["iPhone 13"] } },
  ],
  webServer: {
    command: "sh e2e/start-server.sh",
    gracefulShutdown: { signal: "SIGTERM", timeout: 10000 },
    url: baseURL,
    timeout: 180000,
    reuseExistingServer: false,
    env: {
      NEXT_PUBLIC_API_URL: baseURL + "/__e2e__",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
