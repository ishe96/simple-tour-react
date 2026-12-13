import { copyFileSync } from "node:fs";
import { createRequire } from "node:module";
import { defineConfig } from "tsup";

const require = createRequire(import.meta.url);

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  sourcemap: true,
  clean: true,
  target: "es2020",
  external: ["react", "react-dom", "simple-tour-core"],
  banner: { js: '"use client";' },
  onSuccess: async () => {
    copyFileSync(require.resolve("simple-tour-core/styles.css"), "dist/styles.css");
  },
});
