import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { wgslVitePlugin } from "vgpu/client"
import { defineConfig, type Plugin } from "vite"

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const ortWasmDir = path.join(rootDir, "node_modules/onnxruntime-web/dist")

function copyOnnxWasm(): Plugin {
  const sync = () => {
    const dest = path.join(rootDir, "public/onnx-wasm")
    fs.mkdirSync(dest, { recursive: true })
    for (const file of fs.readdirSync(ortWasmDir)) {
      if (file.endsWith(".wasm")) {
        fs.copyFileSync(path.join(ortWasmDir, file), path.join(dest, file))
      }
    }
  }
  return {
    name: "onnx-wasm-static",
    buildStart() {
      sync()
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), wgslVitePlugin(), copyOnnxWasm()],
  server: {
    host: "127.0.0.1",
  },
  preview: {
    host: "127.0.0.1",
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
    },
  },
  optimizeDeps: {
    exclude: ["onnxruntime-web"],
  },
  assetsInclude: ["**/*.onnx"],
  build: {
    chunkSizeWarningLimit: 2500,
  },
})