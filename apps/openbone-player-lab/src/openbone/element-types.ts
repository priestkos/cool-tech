import type { OpenBonePlayerElement } from "@openbone/player"
import type { DetailedHTMLProps, HTMLAttributes, Ref } from "react"

type OpenBonePlayerProps = DetailedHTMLProps<
  HTMLAttributes<OpenBonePlayerElement>,
  OpenBonePlayerElement
> & {
  src?: string
  "state-machine"?: string
  animation?: string
  skin?: string
  renderer?: "webgl" | "canvas"
  fit?: string
  clip?: string
  background?: string
  autoplay?: string
  muted?: string
  ref?: Ref<OpenBonePlayerElement>
}

declare module "react" {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      "openbone-player": OpenBonePlayerProps
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "openbone-player": OpenBonePlayerElement
  }
}

export type {}