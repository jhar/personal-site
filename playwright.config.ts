import { defineConfig } from "@playwright/test";

// Browser tests against the last build (run `npm run build` first), served the
// way Cloudflare serves it, public/_headers included. The API is faked in the
// tests, so no Python Worker or database is needed.
export default defineConfig({
  testDir: "e2e",
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: { baseURL: "http://localhost:3100" },
  webServer: {
    command: "npx wrangler dev --config e2e/wrangler.jsonc --port 3100",
    url: "http://localhost:3100",
    reuseExistingServer: !process.env.CI,
  },
});
