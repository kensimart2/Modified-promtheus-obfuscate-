import { defineConfig, devices } from "@playwright/test"

// The production bundle is built with the GitHub Pages base path, so the e2e
// suite builds its own copy with base `/` and serves it through `vite preview`.
const E2E_PORT = 4173

export default defineConfig({
  testDir: "./src/e2e",
  webServer: {
    command: `npm run build:e2e && npm run preview:e2e -- --port ${E2E_PORT}`,
    url: `http://127.0.0.1:${E2E_PORT}/`,
    reuseExistingServer: !process.env.CI,
    env: { VITE_BASE_PATH: "/" },
    timeout: 180_000,
  },
  use: {
    baseURL: `http://127.0.0.1:${E2E_PORT}/`,
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
})
