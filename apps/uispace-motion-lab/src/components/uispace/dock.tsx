// Generated from registry/dock/dock.spec.mjs: edit the spec, then run `pnpm generate`.
// A macOS-style dock: icons swell as the pointer passes and push their neighbours aside; a click bounces.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createDock, type DockItem } from '@uispace/core/dock'

export interface DockProps {
  items: DockItem[]
  onSelect?: (event: { item: DockItem }) => void

  /** Added to the root element's classes. */
  className?: string
}

export function Dock(props: DockProps) {
  const [controller] = useState(() => createDock({ items: props.items }))
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState)
  const root = useRef<HTMLElementTagNameMap['nav']>(null)

  // Latest handlers on every render, so callers can pass inline functions.
  useEffect(() => {
    controller.setOptions({ onSelect: props.onSelect })
  })
  useEffect(() => controller.setItems(props.items), [controller, props.items])
  useEffect(() => {
    Reflect.set(root.current!, Symbol.for('uispace'), { name: 'dock', controller: controller, agent: {'actions':{'select':'Choose a dock item: pass its id.'}} })
    controller.mount(root.current!)
    return () => controller.destroy()
  }, [controller])

  return (
    <nav data-slot="dock" data-us="" ref={root} className={props.className}>
      {state.items.map((item) => (
        <button key={item.id} type="button" data-slot="dock-item" data-id={item.id} aria-label={item.label} onClick={() => controller.select(item.id)} style={{ '--dock-color': item.color } as CSSProperties}>
          <span data-slot="dock-icon" aria-hidden="true">{item.icon}</span>
          <span data-slot="dock-label" aria-hidden="true">{item.label}</span>
        </button>
      ))}
    </nav>
  )
}
