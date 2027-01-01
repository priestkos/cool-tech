import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "@/components/tahoeui/styles.css"
import "./index.css"
import App from "./App.tsx"
import { TahoeProvider } from "@/components/tahoeui/system/provider"

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <div id="tahoe-scope" className="tahoeui min-h-dvh bg-background text-foreground" data-accent="lake">
      <TahoeProvider>
        <App />
      </TahoeProvider>
    </div>
  </StrictMode>,
)