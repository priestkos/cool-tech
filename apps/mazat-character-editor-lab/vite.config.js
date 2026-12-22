import { defineConfig } from "vite";
import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";

const librarySrc = join(import.meta.dirname, "public/library");

function copyLibraryPlugin() {
  return {
    name: "copy-mazat-library",
    closeBundle() {
      const out = join(import.meta.dirname, "dist/library");
      if (!existsSync(librarySrc)) {
        throw new Error("Missing public/library — run scripts/curate-library.mjs");
      }
      cpSync(librarySrc, out, { recursive: true });
    },
  };
}

export default defineConfig({
  base: "./",
  publicDir: false,
  assetsInclude: ["**/*.vrm"],
  plugins: [copyLibraryPlugin()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    fs: {
      deny: ["**/.env*", "**/.git/**"],
    },
  },
  build: {
    outDir: "dist",
    assetsInlineLimit: 0,
    emptyOutDir: true,
  },
});