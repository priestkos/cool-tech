// Generated from registry/number-ticker/number-ticker.spec.mjs: edit the spec, then run `pnpm generate`.
// A number whose digits roll to their new value on a spring, place by place.
// <us-number-ticker>: set `value`, `format` as properties, listen for  (the event's detail).
import { createNumberTicker } from '@uispace/core/number-ticker'
import { attr, keyed, text, toggle } from '@uispace/web/render'

export class NumberTickerElement extends HTMLElement {

  #controller = createNumberTicker({
    value: undefined as unknown as number,
    format: undefined,
  })
  #unsubscribe?: () => void
  #update?: () => void
  // The element lays out as its root, so a class put on it goes on the root too.
  static observedAttributes = ['class']
  attributeChangedCallback() {
    this.#update?.()
  }

  #value: number = undefined as unknown as number
  get value(): number { return this.#value }
  set value(value: number) {
    this.#value = value
    this.#controller.setValue(value)
  }

  #format?: Intl.NumberFormatOptions
  get format(): Intl.NumberFormatOptions | undefined { return this.#format }
  set format(value: Intl.NumberFormatOptions | undefined) {
    this.#format = value
    this.#controller.setFormat(value)
  }

  connectedCallback() {
    if (this.#unsubscribe) return

    const controller = this.#controller
    // Lays out as its root, like the other frameworks' components (its class goes on the root).
    this.style.display = 'contents'
    // Children the page put inside the element fill its slots.
    let state = controller.getState()
    let root!: HTMLElement
    const n0 = document.createElement('span')
    n0.setAttribute('data-slot', "number-ticker")
    n0.setAttribute('role', "img")
    n0.setAttribute('data-us', "")
    root = n0
    const n1 = document.createComment('each')
    const n1list = keyed(n1, (char: any) => char.key, (char: any) => {
      const n2 = document.createElement('span')
      n2.setAttribute('data-slot', "number-ticker-char")
      n2.setAttribute('aria-hidden', "true")
      const n3 = document.createComment('if')
      const n3show = toggle(n3, () => {
        const n4 = document.createElement('span')
        n4.setAttribute('data-slot', "number-ticker-reel")
        const n5 = document.createComment('each')
        const n5list = keyed(n5, (n: any) => n, (n: any) => {
          const n6 = document.createElement('span')
          const n7 = document.createTextNode('')
          n6.append(n7)
          const update = (next: any) => {
            n = next
            n7.data = text(n)
          }
          update(n)
          return { node: n6, update }
        })
        n4.append(n5)
        return { nodes: [n4], update: () => {
          n5list(state.reel)
        } }
      }, () => {
        const n8 = document.createTextNode('')
        return { nodes: [n8], update: () => {
          n8.data = text(char.char)
        } }
      })
      n2.append(n3)
      const update = (next: any) => {
        char = next
        attr(n2, 'data-digit', char.digit)
        n2.style.setProperty('--digit', text(char.digit ?? 0))
        n3show(Boolean(char.digit !== null))
      }
      update(char)
      return { node: n2, update }
    })
    n0.append(n1)
    const update = () => {
      state = controller.getState()
      attr(n0, 'aria-label', state.label)
      attr(n0, 'class', (this.className || undefined))
      n1list(state.chars)
    }
    update()
    this.replaceChildren(n0)
    this.#unsubscribe = controller.subscribe(update)
    this.#update = update
    Reflect.set(root, Symbol.for('uispace'), { name: 'number-ticker', controller: controller })
    controller.mount(root)
  }

  disconnectedCallback() {
    this.#unsubscribe?.()
    this.#unsubscribe = undefined
    this.#update = undefined
    this.#controller.destroy()
  }
}

export function defineNumberTicker(tag = 'us-number-ticker') {
  if (!customElements.get(tag)) customElements.define(tag, NumberTickerElement)
}
