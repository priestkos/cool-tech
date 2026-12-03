/** Snapshot of post FX strengths the lab can mute without disabling the whole rig. */
export type FxSnapshot = {
  volumetric: number
  godrays: number
  grade: number
  bloomGain: number
  sharpness: number
}

type PostLike = {
  gradeAmount?: { value: number }
  sharpness?: { value: number }
  volumetricFog?: { intensity?: { value: number } }
  godrays?: { strength?: { value: number } }
}

type RigLike = {
  post: PostLike | null
  ctx?: { hourly?: { bloomGain?: { value: number } } }
}

export function readFxSnapshot(rig: RigLike): FxSnapshot | null {
  const post = rig.post
  if (!post) return null
  return {
    volumetric: post.volumetricFog?.intensity?.value ?? 0,
    godrays: post.godrays?.strength?.value ?? 0,
    grade: post.gradeAmount?.value ?? 1,
    bloomGain: rig.ctx?.hourly?.bloomGain?.value ?? 1,
    sharpness: post.sharpness?.value ?? 0.25,
  }
}

export function applyVolumetricsEnabled(rig: RigLike, on: boolean, saved: FxSnapshot | null) {
  const post = rig.post
  if (!post) return
  const vol = post.volumetricFog?.intensity
  const gr = post.godrays?.strength
  if (!on) {
    if (vol) vol.value = 0
    if (gr) gr.value = 0
  } else if (saved) {
    if (vol) vol.value = saved.volumetric
    if (gr) gr.value = saved.godrays
  }
}

export function applyPostStackEnabled(rig: RigLike, on: boolean, saved: FxSnapshot | null) {
  const post = rig.post
  if (!post) return
  if (!on) {
    if (post.gradeAmount) post.gradeAmount.value = 0
    if (post.sharpness) post.sharpness.value = 2
    if (rig.ctx?.hourly?.bloomGain) rig.ctx.hourly.bloomGain.value = 0
    applyVolumetricsEnabled(rig, false, saved)
  } else if (saved) {
    if (post.gradeAmount) post.gradeAmount.value = saved.grade
    if (post.sharpness) post.sharpness.value = saved.sharpness
    if (rig.ctx?.hourly?.bloomGain) rig.ctx.hourly.bloomGain.value = saved.bloomGain
    applyVolumetricsEnabled(rig, true, saved)
  }
}