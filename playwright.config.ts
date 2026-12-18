import { defineConfig } from "@playwright/test";
export default defineConfig({
  use: {
    actionTimeout: 15000,
    baseURL: "http://127.0.0.1:4173/",
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ["--no-sandbox"],
    },
    viewport: { width: 1440, height: 900 },
  },
  workers: 1,
  timeout: 120000,
  expect: { timeout: 15000 },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
  },
});
