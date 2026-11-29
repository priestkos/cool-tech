import { Window } from "happy-dom"

const win = new Window()
globalThis.DOMParser = win.DOMParser
globalThis.XMLSerializer = win.XMLSerializer