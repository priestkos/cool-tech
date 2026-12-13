/// <reference types="vite/client" />

import type { ImgAutoParallaxElement } from "img-auto-parallax"

declare global {
  interface HTMLElementTagNameMap {
    "img-auto-parallax": ImgAutoParallaxElement
  }

  namespace JSX {
    interface IntrinsicElements {
      "img-auto-parallax": React.DetailedHTMLProps<
        React.HTMLAttributes<ImgAutoParallaxElement>,
        ImgAutoParallaxElement
      > & {
        src?: string
        alt?: string
        "src-depth"?: string
        renderer?: string
        layer?: string
        trigger?: string
        strength?: string | number
        "focus-blur"?: string | number
        view?: string
      }
    }
  }
}

export {}