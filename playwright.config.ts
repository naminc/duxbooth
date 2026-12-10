import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45000,
  expect: { timeout: 10000 },
  workers: 2,
  use: { baseURL: "http://127.0.0.1:3171", trace: "retain-on-failure" },
  webServer: {
    command: "pnpm preview",
    env: { DUXBOOTH_PORT: "3171" },
    url: "http://127.0.0.1:3171/",
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
    { name: "webkit", use: { ...devices["iPhone 14"] } },
  ],
});
