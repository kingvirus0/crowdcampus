import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3001";

export default defineConfig({
  testDir: "./tests",
  use: { baseURL, launchOptions: { executablePath: process.env.CHROMIUM_PATH } },
  webServer: { command: "npm run dev -- --hostname 127.0.0.1", url: baseURL, reuseExistingServer: !process.env.CI },
});
