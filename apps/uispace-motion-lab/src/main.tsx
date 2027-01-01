import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { registerUispaceWebComponents } from "@/lib/register-web-components"
import "./index.css"
import App from "./App.tsx"

registerUispaceWebComponents()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
