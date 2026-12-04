import { describe, expect, test } from "bun:test"
import {
  applyPostStackEnabled,
  applyVolumetricsEnabled,
  readFxSnapshot,
  type FxSnapshot,
} from "./fx-controls"

const saved: FxSnapshot = {
  volumetric: 2,
  godrays: 3,
  grade: 0.4,
  bloomGain: 1.7,
  sharpness: 0.1,
}

describe("fx controls", () => {
  test("readFxSnapshot returns null without a post stack", () => {
    expect(readFxSnapshot({ post: null })).toBeNull()
  })

  test("readFxSnapshot fills defaults when post fields are missing", () => {
    expect(readFxSnapshot({ post: {} })).toEqual({
      volumetric: 0,
      godrays: 0,
      grade: 1,
      bloomGain: 1,
      sharpness: 0.25,
    })
  })

  test("readFxSnapshot reads live uniform values", () => {
    expect(
      readFxSnapshot({
        post: {
          volumetricFog: { intensity: { value: 2 } },
          godrays: { strength: { value: 3 } },
          gradeAmount: { value: 0.4 },
          sharpness: { value: 0.1 },
        },
        ctx: { hourly: { bloomGain: { value: 1.7 } } },
      }),
    ).toEqual({
      volumetric: 2,
      godrays: 3,
      grade: 0.4,
      bloomGain: 1.7,
      sharpness: 0.1,
    })
  })

  test("applyVolumetricsEnabled mutes existing uniforms and skips missing ones", () => {
    const rig = {
      post: {
        volumetricFog: { intensity: { value: 2 } },
        godrays: { strength: { value: 3 } },
        gradeAmount: { value: 0.8 },
      },
    }
    expect(() => applyVolumetricsEnabled(rig, false, saved)).not.toThrow()
    expect(rig.post.volumetricFog.intensity.value).toBe(0)
    expect(rig.post.godrays.strength.value).toBe(0)
    expect(rig.post.gradeAmount.value).toBe(0.8)

    const missing = {
      post: {
        volumetricFog: {},
        godrays: {},
        gradeAmount: { value: 0.8 },
      },
    }
    expect(() => applyVolumetricsEnabled(missing, false, saved)).not.toThrow()
    expect(missing.post.gradeAmount.value).toBe(0.8)
  })

  test("applyVolumetricsEnabled restores saved strengths only when a snapshot exists", () => {
    const rig = {
      post: {
        volumetricFog: { intensity: { value: 0 } },
        godrays: { strength: { value: 0 } },
      },
    }
    applyVolumetricsEnabled(rig, true, saved)
    expect(rig.post.volumetricFog.intensity.value).toBe(saved.volumetric)
    expect(rig.post.godrays.strength.value).toBe(saved.godrays)

    rig.post.volumetricFog.intensity.value = 4
    rig.post.godrays.strength.value = 5
    applyVolumetricsEnabled(rig, true, null)
    expect(rig.post.volumetricFog.intensity.value).toBe(4)
    expect(rig.post.godrays.strength.value).toBe(5)
  })

  test("applyPostStackEnabled mutes grade, sharpness, bloom, and volumetrics", () => {
    const rig = {
      post: {
        gradeAmount: { value: 0.4 },
        sharpness: { value: 0.1 },
        volumetricFog: { intensity: { value: 2 } },
        godrays: { strength: { value: 3 } },
      },
      ctx: { hourly: { bloomGain: { value: 1.7 } } },
    }
    applyPostStackEnabled(rig, false, saved)
    expect(rig.post.gradeAmount.value).toBe(0)
    expect(rig.post.sharpness.value).toBe(2)
    expect(rig.ctx.hourly.bloomGain.value).toBe(0)
    expect(rig.post.volumetricFog.intensity.value).toBe(0)
    expect(rig.post.godrays.strength.value).toBe(0)
  })

  test("applyPostStackEnabled restores the saved snapshot", () => {
    const rig = {
      post: {
        gradeAmount: { value: 0 },
        sharpness: { value: 2 },
        volumetricFog: { intensity: { value: 0 } },
        godrays: { strength: { value: 0 } },
      },
      ctx: { hourly: { bloomGain: { value: 0 } } },
    }
    applyPostStackEnabled(rig, true, saved)
    expect(rig.post.gradeAmount.value).toBe(saved.grade)
    expect(rig.post.sharpness.value).toBe(saved.sharpness)
    expect(rig.ctx.hourly.bloomGain.value).toBe(saved.bloomGain)
    expect(rig.post.volumetricFog.intensity.value).toBe(saved.volumetric)
    expect(rig.post.godrays.strength.value).toBe(saved.godrays)
  })

  test("applyPostStackEnabled does not restore when the snapshot is null", () => {
    const rig = {
      post: {
        gradeAmount: { value: 0 },
        sharpness: { value: 2 },
        volumetricFog: { intensity: { value: 0 } },
        godrays: { strength: { value: 0 } },
      },
      ctx: { hourly: { bloomGain: { value: 0 } } },
    }
    applyPostStackEnabled(rig, true, null)
    expect(rig.post.gradeAmount.value).toBe(0)
    expect(rig.post.sharpness.value).toBe(2)
    expect(rig.ctx.hourly.bloomGain.value).toBe(0)
    expect(rig.post.volumetricFog.intensity.value).toBe(0)
    expect(rig.post.godrays.strength.value).toBe(0)
  })

  test("applyPostStackEnabled ignores a missing post stack", () => {
    expect(() => applyPostStackEnabled({ post: null }, false, saved)).not.toThrow()
  })

  test("applyPostStackEnabled skips missing optional fields and still zeros volumetrics", () => {
    const rig = {
      post: {
        volumetricFog: { intensity: { value: 4 } },
        godrays: { strength: { value: 5 } },
      },
      ctx: { hourly: {} },
    }
    expect(() => applyPostStackEnabled(rig, false, saved)).not.toThrow()
    expect(rig.post.volumetricFog.intensity.value).toBe(0)
    expect(rig.post.godrays.strength.value).toBe(0)
  })
})
