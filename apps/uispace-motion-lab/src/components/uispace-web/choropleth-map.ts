// Generated from registry/choropleth-map/choropleth-map.spec.mjs: edit the spec, then run `pnpm generate`.
// Regions filled by value in stepped shades of one colour, with a legend of the steps: the region under the pointer shows its value, a click zooms in on it, and the arrows walk the map west to east.
// <us-choropleth-map>: set `geo`, `data`, `object`, `projection`, `steps`, `label`, `format`, `tint` as properties, listen for  (the event's detail).
import { createChoroplethMap, type MapValue, type GeoInput, type MapProjection } from '@uispace/maps/choropleth-map'
import { attr, keyed, text, toggle } from '@uispace/web/render'

export class ChoroplethMapElement extends HTMLElement {

  #controller = createChoroplethMap({
    geo: undefined as unknown as GeoInput,
    data: undefined,
    object: undefined,
    projection: undefined,
    steps: undefined,
    label: undefined,
    format: undefined,
    tint: undefined,
  })
  #unsubscribe?: () => void
  #update?: () => void
  // The element lays out as its root, so a class put on it goes on the root too.
  static observedAttributes = ['class']
  attributeChangedCallback() {
    this.#update?.()
  }

  #geo: GeoInput = undefined as unknown as GeoInput
  get geo(): GeoInput { return this.#geo }
  set geo(value: GeoInput) {
    this.#geo = value
    this.#controller.setGeo(value)
  }

  #data?: MapValue[]
  get data(): MapValue[] | undefined { return this.#data }
  set data(value: MapValue[] | undefined) {
    this.#data = value
    this.#controller.setData(value)
  }

  #object?: string
  get object(): string | undefined { return this.#object }
  set object(value: string | undefined) {
    this.#object = value
    this.#controller.setObject(value)
  }

  #projection?: MapProjection
  get projection(): MapProjection | undefined { return this.#projection }
  set projection(value: MapProjection | undefined) {
    this.#projection = value
    this.#controller.setProjection(value)
  }

  #steps?: number
  get steps(): number | undefined { return this.#steps }
  set steps(value: number | undefined) {
    this.#steps = value
    this.#controller.setSteps(value)
  }

  #label?: string
  get label(): string | undefined { return this.#label }
  set label(value: string | undefined) {
    this.#label = value
    this.#controller.setLabel(value)
  }

  #format?: Intl.NumberFormatOptions
  get format(): Intl.NumberFormatOptions | undefined { return this.#format }
  set format(value: Intl.NumberFormatOptions | undefined) {
    this.#format = value
    this.#controller.setFormat(value)
  }

  #tint?: string
  get tint(): string | undefined { return this.#tint }
  set tint(value: string | undefined) {
    this.#tint = value
    this.#controller.setTint(value)
  }

  connectedCallback() {
    if (this.#unsubscribe) return

    const controller = this.#controller
    // Lays out as its root, like the other frameworks' components (its class goes on the root).
    this.style.display = 'contents'
    // Children the page put inside the element fill its slots.
    let state = controller.getState()
    let root!: HTMLElement
    const n0 = document.createElement('figure')
    n0.setAttribute('data-slot', "choropleth-map")
    n0.setAttribute('data-us', "")
    root = n0
    const n1 = document.createElement('div')
    n1.setAttribute('data-slot', "choropleth-map-plot")
    n1.setAttribute('tabindex', "0")
    n1.setAttribute('role', "application")
    n1.setAttribute('aria-roledescription', "map")
    const n2 = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    n2.setAttribute('data-slot', "choropleth-map-svg")
    n2.setAttribute('aria-hidden', "true")
    const n3 = document.createElementNS('http://www.w3.org/2000/svg', 'g')
    n3.setAttribute('data-slot', "choropleth-map-view")
    const n4 = document.createComment('each')
    const n4list = keyed(n4, (a: any) => a.id, (a: any) => {
      const n5 = document.createElementNS('http://www.w3.org/2000/svg', 'path')
      n5.setAttribute('data-slot', "choropleth-map-area")
      const update = (next: any) => {
        a = next
        attr(n5, 'd', a.d)
        attr(n5, 'data-index', a.index)
        attr(n5, 'data-active', a.active ? '' : undefined)
        attr(n5, 'data-dim', a.dim ? '' : undefined)
        attr(n5, 'data-empty', a.has ? undefined : '')
        n5.style.setProperty('--c', text(a.color))
      }
      update(a)
      return { node: n5, update }
    })
    n3.append(n4)
    n2.append(n3)
    n1.append(n2)
    const n6 = document.createComment('if')
    const n6show = toggle(n6, () => {
      const n7 = document.createElement('button')
      n7.setAttribute('type', "button")
      n7.setAttribute('data-slot', "choropleth-map-reset")
      n7.addEventListener('click', () => controller.reset())
      const n8 = document.createTextNode('')
      n7.append(n8)
      return { nodes: [n7], update: () => {
        n8.data = text('Zoom out')
      } }
    }, undefined)
    n1.append(n6)
    const n9 = document.createComment('if')
    const n9show = toggle(n9, () => {
      const n10 = document.createElement('div')
      n10.setAttribute('data-slot', "choropleth-map-tip")
      n10.setAttribute('aria-hidden', "true")
      const n11 = document.createElement('small')
      const n12 = document.createTextNode('')
      n11.append(n12)
      n10.append(n11)
      const n13 = document.createElement('b')
      const n14 = document.createTextNode('')
      n13.append(n14)
      n10.append(n13)
      return { nodes: [n10], update: () => {
        attr(n10, 'data-below', state.tip?.below ? '' : undefined)
        n10.style.setProperty('--x', text(state.tip?.x ?? '0%'))
        n10.style.setProperty('--y', text(state.tip?.y ?? '0%'))
        n12.data = text(state.tip?.label ?? '')
        n14.data = text(state.tip?.value ?? '')
      } }
    }, undefined)
    n1.append(n9)
    n0.append(n1)
    const n15 = document.createElement('figcaption')
    n15.setAttribute('data-slot', "choropleth-map-legend")
    const n16 = document.createElement('span')
    const n17 = document.createTextNode('')
    n16.append(n17)
    n15.append(n16)
    const n18 = document.createElement('ol')
    const n19 = document.createComment('each')
    const n19list = keyed(n19, (l: any) => l.id, (l: any) => {
      const n20 = document.createElement('li')
      const n21 = document.createElement('i')
      n21.setAttribute('aria-hidden', "true")
      n20.append(n21)
      const n22 = document.createElement('small')
      const n23 = document.createTextNode('')
      n22.append(n23)
      n20.append(n22)
      const update = (next: any) => {
        l = next
        n20.style.setProperty('--c', text(l.color))
        n23.data = text(l.label)
      }
      update(l)
      return { node: n20, update }
    })
    n18.append(n19)
    n15.append(n18)
    n0.append(n15)
    const update = () => {
      state = controller.getState()
      attr(n0, 'data-shown', state.shown ? '' : undefined)
      attr(n0, 'data-zoomed', state.zoomed ? '' : undefined)
      attr(n0, 'class', (this.className || undefined))
      attr(n1, 'aria-label', state.summary)
      n1.style.setProperty('--ratio', text(state.ratio))
      attr(n2, 'viewBox', state.box)
      n3.style.setProperty('--x', text(state.view.x))
      n3.style.setProperty('--y', text(state.view.y))
      n3.style.setProperty('--k', text(state.view.k))
      n4list(state.areas)
      n6show(Boolean(state.zoomed))
      n9show(Boolean(state.tip))
      n17.data = text(state.label)
      n19list(state.legend)
    }
    update()
    this.replaceChildren(n0)
    this.#unsubscribe = controller.subscribe(update)
    this.#update = update
    Reflect.set(root, Symbol.for('uispace'), { name: 'choropleth-map', controller: controller, agent: {'actions':{'zoom':'Zoom in on a region by its index; -1 zooms back out.','reset':'Zoom back out to the whole map.','highlight':'Show one region’s value by its index; -1 clears it.'}} })
    controller.mount(root)
  }

  disconnectedCallback() {
    this.#unsubscribe?.()
    this.#unsubscribe = undefined
    this.#update = undefined
    this.#controller.destroy()
  }
}

export function defineChoroplethMap(tag = 'us-choropleth-map') {
  if (!customElements.get(tag)) customElements.define(tag, ChoroplethMapElement)
}
