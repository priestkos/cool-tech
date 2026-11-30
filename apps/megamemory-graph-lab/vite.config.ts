import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const labPort = process.env.MEGAMEMORY_LAB_PORT ?? "8791";
const labTarget = `http://127.0.0.1:${labPort}`;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: labTarget,
        changeOrigin: true,
      },
      "/vendor": {
        target: labTarget,
        changeOrigin: true,
      },
      "/explorer": {
        target: labTarget,
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/explorer\/?/, "/") || "/",
      },
    },
  },
});