// Generated from registry/dock/dock.spec.mjs: edit the spec, then run `pnpm generate`.
// A macOS-style dock: icons swell as the pointer passes and push their neighbours aside; a click bounces.
// <us-dock>: set `items` as properties, listen for "select" (the event's detail).
import { createDock, type DockItem } from '@uispace/core/dock'
import { attr, keyed, text } from '@uispace/web/render'

export class DockElement extends HTMLElement {

  #controller = createDock({
    items: [] as DockItem[],
    onSelect: (detail) => this.dispatchEvent(new CustomEvent('select', { detail })),
  })
  #unsubscribe?: () => void
  #update?: () => void
  // The element lays out as its root, so a class put on it goes on the root too.
  static observedAttributes = ['class']
  attributeChangedCallback() {
    this.#update?.()
  }

  #items: DockItem[] = [] as DockItem[]
  get items(): DockItem[] { return this.#items }
  set items(value: DockItem[]) {
    this.#items = value
    this.#controller.setItems(value)
  }

  connectedCallback() {
    if (this.#unsubscribe) return

    const controller = this.#controller
    // Lays out as its root, like the other frameworks' components (its class goes on the root).
    this.style.display = 'contents'
    // Children the page put inside the element fill its slots.
    let state = controller.getState()
    let root!: HTMLElement
    const n0 = document.createElement('nav')
    n0.setAttribute('data-slot', "dock")
    n0.setAttribute('data-us', "")
    root = n0
    const n1 = document.createComment('each')
    const n1list = keyed(n1, (item: any) => item.id, (item: any) => {
      const n2 = document.createElement('button')
      n2.setAttribute('type', "button")
      n2.setAttribute('data-slot', "dock-item")
      n2.addEventListener('click', () => controller.select(item.id))
      const n3 = document.createElement('span')
      n3.setAttribute('data-slot', "dock-icon")
      n3.setAttribute('aria-hidden', "true")
      const n4 = document.createTextNode('')
      n3.append(n4)
      n2.append(n3)
      const n5 = document.createElement('span')
      n5.setAttribute('data-slot', "dock-label")
      n5.setAttribute('aria-hidden', "true")
      const n6 = document.createTextNode('')
      n5.append(n6)
      n2.append(n5)
      const update = (next: any) => {
        item = next
        attr(n2, 'data-id', item.id)
        attr(n2, 'aria-label', item.label)
        n2.style.setProperty('--dock-color', text(item.color))
        n4.data = text(item.icon)
        n6.data = text(item.label)
      }
      update(item)
      return { node: n2, update }
    })
    n0.append(n1)
    const update = () => {
      state = controller.getState()
      attr(n0, 'class', (this.className || undefined))
      n1list(state.items)
    }
    update()
    this.replaceChildren(n0)
    this.#unsubscribe = controller.subscribe(update)
    this.#update = update
    Reflect.set(root, Symbol.for('uispace'), { name: 'dock', controller: controller, agent: {'actions':{'select':'Choose a dock item: pass its id.'}} })
    root.addEventListener('select', (e: Event) => { if (!(e instanceof CustomEvent)) e.stopPropagation() })
    controller.mount(root)
  }

  disconnectedCallback() {
    this.#unsubscribe?.()
    this.#unsubscribe = undefined
    this.#update = undefined
    this.#controller.destroy()
  }
}

export function defineDock(tag = 'us-dock') {
  if (!customElements.get(tag)) customElements.define(tag, DockElement)
}
