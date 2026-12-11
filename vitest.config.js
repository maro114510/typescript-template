import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Scanning only src keeps fixtures/ out of the normal run without an exclude pattern, and the gate harness reaches a fixture by overriding this with --dir.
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
