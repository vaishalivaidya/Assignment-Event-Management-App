import path from "node:path";
import { config as loadEnv } from "dotenv";
import { defineConfig } from "vitest/config";

loadEnv({ quiet: true });

const testDatabaseUrl = process.env.TEST_DATABASE_URL;
if (!testDatabaseUrl || !/test/i.test(new URL(testDatabaseUrl).pathname)) {
  // Tests delete all rows. Refuse to run against anything that is not clearly a test database.
  throw new Error("TEST_DATABASE_URL must be set and point at a database whose name contains 'test'.");
}

export default defineConfig({
  resolve: {
    alias: { "@": path.resolve(import.meta.dirname) },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: ["tests/global-setup.ts"],
    // Every test file shares one database, so run files one after another.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: testDatabaseUrl,
      NODE_ENV: "test",
      SESSION_SECRET: process.env.SESSION_SECRET ?? "test-only-secret-that-is-at-least-32-characters",
    },
  },
});
