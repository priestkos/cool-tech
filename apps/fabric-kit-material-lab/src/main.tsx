import { createRoot } from "react-dom/client"
import App from "./App.tsx"
import "./index.css"

// StrictMode is off: the gallery mounts dozens of Fabric Kit engines at once; double
// mounting in dev exhausts Chrome's WebGL context limit and blanks the page.
createRoot(document.getElementById("root")!).render(<App />)