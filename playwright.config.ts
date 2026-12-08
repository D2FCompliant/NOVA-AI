import { defineConfig } from "@playwright/test";

const external = process.env.NOVA_TEST_URL;
export default defineConfig({
  testDir: "./features/nova/business-simulator/tests",
  testMatch: "*.spec.ts",
  workers: 1,
  use: {
    baseURL: external ?? "http://127.0.0.1:3100",
    browserName: "chromium",
    launchOptions: process.env.NOVA_CHROMIUM ? { executablePath: process.env.NOVA_CHROMIUM } : {},
  },
  webServer: external ? undefined : {
    command: "npm run start -- --hostname 127.0.0.1 --port 3100",
    url: "http://127.0.0.1:3100/nova/admin/business-simulator",
    timeout: 30_000,
  },
});
