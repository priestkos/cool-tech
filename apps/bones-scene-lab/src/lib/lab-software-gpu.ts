const PARAM = 'gpu'
const VALUE = 'software'

/** True when the lab shell is opened with `?gpu=software` (headless CI / capture). */
export function labForceSoftwareGpuFromLocation(href?: string): boolean {
  const raw = href ?? (typeof window !== 'undefined' ? window.location.href : '')
  if (!raw) return false
  try {
    return new URL(raw).searchParams.get(PARAM) === VALUE
  } catch {
    return false
  }
}

export const LAB_SOFTWARE_GPU_QUERY = `${PARAM}=${VALUE}` as const