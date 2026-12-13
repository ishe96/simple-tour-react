import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const src = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "simple-tour-react/styles.css": src("../../packages/core/src/styles.css"),
      "simple-tour-react": src("../../packages/react/src/index.ts"),
      "simple-tour-core": src("../../packages/core/src/index.ts"),
    },
  },
});
