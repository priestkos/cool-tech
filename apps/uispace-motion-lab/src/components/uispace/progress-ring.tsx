// Generated from registry/progress-ring/progress-ring.spec.mjs: edit the spec, then run `pnpm generate`.
// A circular meter whose arc springs to the value while the number counts along.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createProgressRing } from '@uispace/core/progress-ring'

export interface ProgressRingProps {
  value: number
  max?: number

  /** Added to the root element's classes. */
  className?: string
}

export function ProgressRing(props: ProgressRingProps) {
  const [controller] = useState(() => createProgressRing({ value: props.value, max: props.max }))
  const state = useSyncExternalStore(controller.subscribe, controller.getState, controller.getState)
  const root = useRef<HTMLElementTagNameMap['div']>(null)

  useEffect(() => controller.setValue(props.value), [controller, props.value])
  useEffect(() => controller.setMax(props.max), [controller, props.max])
  useEffect(() => {
    Reflect.set(root.current!, Symbol.for('uispace'), { name: 'progress-ring', controller: controller })
    controller.mount(root.current!)
    return () => controller.destroy()
  }, [controller])

  return (
    <div data-slot="progress-ring" role="progressbar" aria-label="Progress" aria-valuemin={0} data-us="" ref={root} aria-valuemax={state.max} aria-valuenow={state.value} className={props.className}><span data-slot="progress-ring-value">{state.label}</span></div>
  )
}
