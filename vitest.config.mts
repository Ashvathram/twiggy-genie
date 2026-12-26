import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": import.meta.dirname } },
  test: {
    globalSetup: "./tests/global-setup.ts",
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL ?? "postgres://twiggy:twiggy@localhost:5432/twiggy_test" },
  },
});
