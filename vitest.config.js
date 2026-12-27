import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // A test outside src never runs.
    dir: "src",
    allowOnly: false,
    expect: { requireAssertions: true },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/main.ts", "src/**/*.test-d.ts"],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100 },
    },
  },
});
