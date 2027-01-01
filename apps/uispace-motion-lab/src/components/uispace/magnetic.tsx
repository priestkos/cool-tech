// Generated from registry/magnetic/magnetic.spec.mjs: edit the spec, then run `pnpm generate`.
// Whatever you put inside leans toward a nearby pointer and springs back when it leaves.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createMagnetic } from '@uispace/core/magnetic'

export interface MagneticProps {
  strength?: number

  children?: ReactNode
  /** Added to the root element's classes. */
  className?: string
}

export function Magnetic(props: MagneticProps) {
  const [controller] = useState(() => createMagnetic({ strength: props.strength }))
  const root = useRef<HTMLElementTagNameMap['span']>(null)

  useEffect(() => controller.setStrength(props.strength), [controller, props.strength])
  useEffect(() => {
    Reflect.set(root.current!, Symbol.for('uispace'), { name: 'magnetic', controller: controller })
    controller.mount(root.current!)
    return () => controller.destroy()
  }, [controller])

  return (
    <span data-slot="magnetic" data-us="" ref={root} className={props.className}><span data-slot="magnetic-content">{props.children}</span></span>
  )
}
