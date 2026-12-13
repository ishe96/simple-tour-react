import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "simple-tour-core": fileURLToPath(new URL("./packages/core/src/index.ts", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    environmentMatchGlobs: [["**/*.node.test.ts", "node"]],
    include: ["packages/*/test/**/*.test.{ts,tsx}"],
  },
});
