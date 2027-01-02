const PARAM = 'softwareGpu'

/** True when the lab shell is opened with `?softwareGpu=1` (headless CI / capture). */
export function labForceSoftwareGpuFromLocation(href?: string): boolean {
  const raw = href ?? (typeof window !== 'undefined' ? window.location.href : '')
  if (!raw) return false
  try {
    return new URL(raw).searchParams.get(PARAM) === '1'
  } catch {
    return false
  }
}

export const LAB_SOFTWARE_GPU_QUERY = `${PARAM}=1` as const