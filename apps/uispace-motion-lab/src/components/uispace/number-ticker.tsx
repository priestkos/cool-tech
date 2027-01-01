// Generated from registry/number-ticker/number-ticker.spec.mjs: edit the spec, then run `pnpm generate`.
// A number whose digits roll to their new value on a spring, place by place.
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { createNumberTicker } from '@uispace/core/number-ticker'

export interface NumberTickerProps {
  value: number
  format?: Intl.NumberFormatOptions

  /** Added to the root element's classes. */
  className?: string
}

export function NumberTicker(props: NumberTickerProps) {
  const [controller] = useState(() => createNumberTicker({ value: props.value, format: props.format }))
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState)
  const root = useRef<HTMLElementTagNameMap['span']>(null)

  useEffect(() => controller.setValue(props.value), [controller, props.value])
  useEffect(() => controller.setFormat(props.format), [controller, props.format])
  useEffect(() => {
    Reflect.set(root.current!, Symbol.for('uispace'), { name: 'number-ticker', controller: controller })
    controller.mount(root.current!)
    return () => controller.destroy()
  }, [controller])

  return (
    <span data-slot="number-ticker" role="img" data-us="" ref={root} aria-label={state.label} className={props.className}>
      {state.chars.map((char) => (
        <span key={char.key} data-slot="number-ticker-char" aria-hidden="true" data-digit={char.digit} style={{ '--digit': char.digit ?? 0 } as CSSProperties}>
          {char.digit !== null ? (
            <span data-slot="number-ticker-reel">
              {state.reel.map((n) => (
                <span key={n}>{n}</span>
              ))}
            </span>
          ) : (
            <>
              {char.char}
            </>
          )}
        </span>
      ))}
    </span>
  )
}
