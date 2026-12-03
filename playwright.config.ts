import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: process.env.GAMEHUB_TEST_URL ?? "http://localhost:4000",
    headless: true,
    channel: "msedge",
  },
  webServer: {
    command: "bun run dev:api",
    url: `${process.env.GAMEHUB_TEST_URL ?? "http://localhost:4000"}/api/health`,
    reuseExistingServer: true,
    timeout: 60000,
  },
});
