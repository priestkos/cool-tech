import path from "path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "node:fs/promises": path.resolve(__dirname, "./src/shims/node-fs-promises.ts"),
      "node:url": path.resolve(__dirname, "./src/shims/node-url.ts"),
      "node:path": path.resolve(__dirname, "./src/shims/node-path.ts"),
    },
  },
  assetsInclude: ["**/*.wasm"],
  optimizeDeps: {
    exclude: ["sculta-3d"],
  },
  build: {
    target: "es2022",
  },
})