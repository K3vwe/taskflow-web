import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

process.env.TZ = "America/Chicago";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },

  test: {
    environment: "node",
    globals: false,

    include: [
      "tests/**/*.test.ts",
      "tests/**/*.test.tsx",
    ],

    clearMocks: true,
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,

    coverage: {
      provider: "v8",

      thresholds: {
        statements: 95,
        branches: 90,
        functions: 95,
        lines: 95,
      },

      reporter: [
        "text",
        "html",
        "json-summary",
        "lcov",
      ],

      reportsDirectory: "./coverage",

      include: [
        "app/**/*.{ts,tsx}",
        "components/**/*.{ts,tsx}",
        "context/**/*.{ts,tsx}",
        "hooks/**/*.{ts,tsx}",
        "lib/**/*.{ts,tsx}",
        "utils/**/*.{ts,tsx}",
        "types/**/*.{ts,tsx}",
      ],

      exclude: [
        "**/*.d.ts",
        "**/*.test.*",
        "**/*.spec.*",
        "**/node_modules/**",
        "**/.next/**",
      ],
    },
  },
});