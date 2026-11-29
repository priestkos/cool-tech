import { StrictMode } from "react"
import { createRoot } from "react-dom/client"

import { bootstrapOpenBone } from "@/openbone/bootstrap"

import App from "./App"
import "./index.css"

const root = document.getElementById("root")

function start() {
  if (!root) return
  try {
    bootstrapOpenBone()
  } catch (err) {
    console.error(err)
    root.innerHTML = `<p style="padding:1rem">Failed to register OpenBone player: ${String(err)}</p>`
    return
  }
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

start()