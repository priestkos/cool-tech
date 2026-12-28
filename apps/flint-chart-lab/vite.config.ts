import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

const rootDir = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
  },
  preview: {
    host: "127.0.0.1",
    port: 4173,
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  build: {
    chunkSizeWarningLimit: 8000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("node_modules/vega-lite") || id.includes("node_modules/vega/")) {
            return "vega-stack"
          }
          if (id.includes("node_modules/vega-tooltip")) {
            return "vega-stack"
          }
          if (id.includes("node_modules/echarts")) {
            return "echarts"
          }
          if (id.includes("node_modules/chart.js")) {
            return "chartjs"
          }
          if (id.includes("node_modules/flint-chart")) {
            return "flint-chart"
          }
          if (id.includes("node_modules/react-dom") || id.includes("node_modules/react/")) {
            return "react-vendor"
          }
        },
      },
    },
  },
})