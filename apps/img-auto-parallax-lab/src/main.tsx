import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { configure } from "img-auto-parallax"
import "img-auto-parallax/define"
import "./index.css"
import App from "./App.tsx"

configure({
  // Bundled ONNX only — default depth-anything falls back to Hugging Face when f16 is missing.
  model: "fastdepth",
  wasmPaths: `${import.meta.env.BASE_URL}onnx-wasm/`,
  cacheModel: "cache-api",
  cacheDepthMap: "session",
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)