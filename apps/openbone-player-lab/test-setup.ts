import { Window } from "happy-dom"

const window = new Window({ url: "http://localhost:5173/" })

globalThis.window = window as unknown as Window & typeof globalThis.window
globalThis.document = window.document
globalThis.customElements = window.customElements
globalThis.HTMLElement = window.HTMLElement
globalThis.HTMLCanvasElement = window.HTMLCanvasElement
globalThis.Image = window.Image
globalThis.ResizeObserver = window.ResizeObserver
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window)
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window)