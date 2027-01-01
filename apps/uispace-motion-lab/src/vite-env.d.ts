/// <reference types="vite/client" />

import type { HTMLAttributes, RefAttributes } from "react"

declare module "world-atlas/*.json" {
  const value: unknown
  export default value
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "us-dock": HTMLAttributes<HTMLElement> & RefAttributes<HTMLElement>
      "us-number-ticker": HTMLAttributes<HTMLElement> & RefAttributes<HTMLElement>
      "us-magnetic": HTMLAttributes<HTMLElement> & RefAttributes<HTMLElement>
      "us-progress-ring": HTMLAttributes<HTMLElement> & RefAttributes<HTMLElement>
      "us-choropleth-map": HTMLAttributes<HTMLElement> & RefAttributes<HTMLElement> & {
        class?: string
      }
      "us-globe-map": HTMLAttributes<HTMLElement> & RefAttributes<HTMLElement> & {
        class?: string
      }
    }
  }
}