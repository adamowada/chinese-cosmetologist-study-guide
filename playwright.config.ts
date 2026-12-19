import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3135";

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1 --port 3135",
    url: baseURL,
  },
});
