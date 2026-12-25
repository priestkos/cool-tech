import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    target: "esnext",
    sourcemap: false,
  },
  worker: {
    format: "es",
  },
  optimizeDeps: {
    exclude: [
      "@extend-ai/pages",
      "@extend-ai/slides",
      "@extend-ai/react-docx",
      "@extend-ai/react-xlsx",
      "@extend-ai/react-pptx",
    ],
  },
})