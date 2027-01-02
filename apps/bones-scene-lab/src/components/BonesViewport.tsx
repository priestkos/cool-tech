import { useEffect, useRef, useState } from 'react'
import { bonesSceneFrameUrl } from '@/lib/bones-frame-url'
import { labForceSoftwareGpuFromLocation } from '@/lib/lab-software-gpu'
import { stashPendingRecipe } from '@/lib/bones-recipe-bridge'
import { sampleBonesPerf, type PerfPollState, type PerfSample } from '@/lib/perf-sample'
import type { LabScene } from '@/lib/scenes'

type Props = {
  scene: LabScene
  seed: number
  recipeText: string
  reloadKey: number
  onPerf: (sample: PerfSample | null) => void
}

export function BonesViewport({ scene, seed, recipeText, reloadKey, onPerf }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const perfPoll = useRef<PerfPollState>({ frames: 0, at: 0 })
  const [frameUrl, setFrameUrl] = useState('')

  useEffect(() => {
    perfPoll.current = { frames: 0, at: 0 }
    stashPendingRecipe(scene.recipeEnv, recipeText, reloadKey, scene.bundle)
    setFrameUrl(
      bonesSceneFrameUrl(scene, {
        seed,
        recipeText,
        reloadKey,
        forceSoftwareGpu: labForceSoftwareGpuFromLocation(),
      }),
    )
  }, [scene, seed, recipeText, reloadKey])

  useEffect(() => {
    const id = window.setInterval(() => {
      const win = iframeRef.current?.contentWindow ?? null
      onPerf(sampleBonesPerf(win, perfPoll.current))
    }, 400)
    return () => window.clearInterval(id)
  }, [frameUrl, onPerf])

  if (!frameUrl) {
    return <div className="size-full bg-[#0b0b10]" aria-busy="true" />
  }

  return (
    <iframe
      ref={iframeRef}
      title={`Bones ${scene.label}`}
      src={frameUrl}
      className="size-full border-0 bg-[#0b0b10]"
      allow="gamepad; fullscreen"
    />
  )
}