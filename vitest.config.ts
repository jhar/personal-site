import { defineConfig } from "vitest/config";

// Unit tests sit next to the code they test; e2e/ belongs to Playwright.
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } });
