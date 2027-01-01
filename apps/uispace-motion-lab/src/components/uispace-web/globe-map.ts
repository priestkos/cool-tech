// Generated from registry/globe-map/globe-map.spec.mjs: edit the spec, then run `pnpm generate`.
// An orthographic Earth that turns slowly by itself: drag to spin it and fling to let it coast, places breathe on its face, arcs follow great circles with a light running along them, and choosing a place turns the globe to face it.
// <us-globe-map>: set `geo`, `markers`, `arcs`, `object`, `still`, `speed`, `format`, `selected`, `list` as properties, listen for "select" (the event's detail).
import { createGlobeMap, type MapPoint, type GlobeArc, type GeoInput } from '@uispace/maps/globe-map'
import { attr, keyed, text, toggle } from '@uispace/web/render'

export class GlobeMapElement extends HTMLElement {

  #controller = createGlobeMap({
    geo: undefined as unknown as GeoInput,
    markers: undefined,
    arcs: undefined,
    object: undefined,
    still: undefined,
    speed: undefined,
    format: undefined,
    selected: undefined,
    list: undefined,
    onSelect: (detail) => this.dispatchEvent(new CustomEvent('select', { detail })),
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

  #markers?: MapPoint[]
  get markers(): MapPoint[] | undefined { return this.#markers }
  set markers(value: MapPoint[] | undefined) {
    this.#markers = value
    this.#controller.setMarkers(value)
  }

  #arcs?: GlobeArc[]
  get arcs(): GlobeArc[] | undefined { return this.#arcs }
  set arcs(value: GlobeArc[] | undefined) {
    this.#arcs = value
    this.#controller.setArcs(value)
  }

  #object?: string
  get object(): string | undefined { return this.#object }
  set object(value: string | undefined) {
    this.#object = value
    this.#controller.setObject(value)
  }

  #still?: boolean
  get still(): boolean | undefined { return this.#still }
  set still(value: boolean | undefined) {
    this.#still = value
    this.#controller.setStill(value)
  }

  #speed?: number
  get speed(): number | undefined { return this.#speed }
  set speed(value: number | undefined) {
    this.#speed = value
    this.#controller.setSpeed(value)
  }

  #format?: Intl.NumberFormatOptions
  get format(): Intl.NumberFormatOptions | undefined { return this.#format }
  set format(value: Intl.NumberFormatOptions | undefined) {
    this.#format = value
    this.#controller.setFormat(value)
  }

  #selected?: string
  get selected(): string | undefined { return this.#selected }
  set selected(value: string | undefined) {
    this.#selected = value
    this.#controller.setSelected(value)
  }

  #list?: boolean
  get list(): boolean | undefined { return this.#list }
  set list(value: boolean | undefined) {
    this.#list = value
    this.#controller.setList(value)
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
    n0.setAttribute('data-slot', "globe-map")
    n0.setAttribute('data-us', "")
    root = n0
    const n1 = document.createElement('div')
    n1.setAttribute('data-slot', "globe-map-plot")
    n1.setAttribute('tabindex', "0")
    n1.setAttribute('role', "application")
    n1.setAttribute('aria-roledescription', "map")
    const n2 = document.createElement('canvas')
    n2.setAttribute('data-slot', "globe-map-canvas")
    n2.setAttribute('aria-hidden', "true")
    n1.append(n2)
    const n3 = document.createComment('if')
    const n3show = toggle(n3, () => {
      const n4 = document.createElement('div')
      n4.setAttribute('data-slot', "globe-map-tip")
      n4.setAttribute('aria-hidden', "true")
      const n5 = document.createElement('small')
      const n6 = document.createTextNode('')
      n5.append(n6)
      n4.append(n5)
      const n7 = document.createComment('if')
      const n7show = toggle(n7, () => {
        const n8 = document.createElement('b')
        const n9 = document.createTextNode('')
        n8.append(n9)
        return { nodes: [n8], update: () => {
          n9.data = text(state.tip?.value ?? '')
        } }
      }, undefined)
      n4.append(n7)
      return { nodes: [n4], update: () => {
        attr(n4, 'data-below', state.tip?.below ? '' : undefined)
        n4.style.setProperty('--x', text(state.tip?.x ?? '0%'))
        n4.style.setProperty('--y', text(state.tip?.y ?? '0%'))
        n6.data = text(state.tip?.label ?? '')
        n7show(Boolean(state.tip?.value))
      } }
    }, undefined)
    n1.append(n3)
    n0.append(n1)
    const n10 = document.createComment('if')
    const n10show = toggle(n10, () => {
      const n11 = document.createElement('ul')
      n11.setAttribute('data-slot', "globe-map-places")
      n11.setAttribute('aria-label', "Places")
      const n12 = document.createComment('each')
      const n12list = keyed(n12, (m: any) => m.id, (m: any) => {
        const n13 = document.createElement('li')
        const n14 = document.createElement('button')
        n14.setAttribute('type', "button")
        n14.setAttribute('data-slot', "globe-map-place")
        n14.addEventListener('click', () => controller.focus(m.id))
        const n15 = document.createElement('i')
        n15.setAttribute('aria-hidden', "true")
        n14.append(n15)
        const n16 = document.createElement('span')
        const n17 = document.createTextNode('')
        n16.append(n17)
        n14.append(n16)
        const n18 = document.createComment('if')
        const n18show = toggle(n18, () => {
          const n19 = document.createElement('b')
          const n20 = document.createTextNode('')
          n19.append(n20)
          return { nodes: [n19], update: () => {
            n20.data = text(m.value)
          } }
        }, undefined)
        n14.append(n18)
        n13.append(n14)
        const update = (next: any) => {
          m = next
          attr(n14, 'aria-pressed', m.selected ? 'true' : 'false')
          attr(n14, 'data-active', m.active ? '' : undefined)
          n17.data = text(m.label)
          n18show(Boolean(m.value))
        }
        update(m)
        return { node: n13, update }
      })
      n11.append(n12)
      return { nodes: [n11], update: () => {
        n12list(state.markers)
      } }
    }, undefined)
    n0.append(n10)
    const update = () => {
      state = controller.getState()
      attr(n0, 'data-dragging', state.dragging ? '' : undefined)
      attr(n0, 'class', (this.className || undefined))
      attr(n1, 'aria-label', state.summary)
      n3show(Boolean(state.tip))
      n10show(Boolean(state.list))
    }
    update()
    this.replaceChildren(n0)
    this.#unsubscribe = controller.subscribe(update)
    this.#update = update
    Reflect.set(root, Symbol.for('uispace'), { name: 'globe-map', controller: controller, agent: {'actions':{'focus':'Turn the globe to face a place and select it: pass its id.'}} })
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

export function defineGlobeMap(tag = 'us-globe-map') {
  if (!customElements.get(tag)) customElements.define(tag, GlobeMapElement)
}
