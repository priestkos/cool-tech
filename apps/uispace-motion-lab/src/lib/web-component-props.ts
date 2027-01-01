import { useEffect, useRef } from "react"

/** Drop a pre-upgrade own property so the custom element setter runs after upgrade. */
export function clearOwnProp(el: HTMLElement, key: string) {
  if (Object.prototype.hasOwnProperty.call(el, key)) {
    Reflect.deleteProperty(el, key)
  }
}

/** Apply props only after the custom element class is defined (and delete shadowing own props). */
export function useWebComponentProps<T extends HTMLElement>(
  tag: string,
  apply: (el: T) => void,
  deps: readonly unknown[],
) {
  const ref = useRef<T | null>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    let cancelled = false
    void customElements.whenDefined(tag).then(() => {
      if (cancelled) return
      apply(el)
    })

    return () => {
      cancelled = true
    }
  }, [tag, ...deps])

  return ref
}