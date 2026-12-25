// @ts-nocheck
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const zodV3Entry = path.resolve(__dirname, "vendor/zod-v3/index.js");
const appSrc = `${path.resolve(__dirname, "src")}/`.replaceAll("\\", "/");

/** @a2ui/web_core (CopilotKit 1.93) requires Zod 3; root pin stays on Zod 4.6.7 for audit. */
function zodV3PathForImporter(importer: string | undefined): string | null {
  if (!importer) return null;
  const from = importer.replaceAll("\\", "/");
  if (from.startsWith(appSrc)) return null;
  if (
    from.includes("/node_modules/@a2ui/") ||
    from.includes("/node_modules/@copilotkit/")
  ) {
    return zodV3Entry;
  }
  return null;
}

function a2uiZod3Resolver(): Plugin {
  return {
    name: "a2ui-zod-v3-resolver",
    enforce: "pre",
    resolveId(source, importer) {
      if (source !== "zod") return null;
      return zodV3PathForImporter(importer);
    },
    config() {
      return {
        optimizeDeps: {
          esbuildOptions: {
            plugins: [
              {
                name: "a2ui-zod-v3-esbuild",
                setup(build) {
                  build.onResolve({ filter: /^zod$/ }, (args) => {
                    const resolved = zodV3PathForImporter(args.importer);
                    if (resolved) return { path: resolved };
                    return undefined;
                  });
                },
              },
            ],
          },
        },
      };
    },
  };
}

export default defineConfig({
  plugins: [a2uiZod3Resolver(), react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
});