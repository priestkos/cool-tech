export type OpenVectorHost = {
  pickImages: (multiple: boolean) => Promise<string[]>
  download: (path: string) => void
}

export function getEditorWindow(iframe: HTMLIFrameElement): Window | null {
  return iframe.contentWindow
}

export function getOpenVectorHost(iframe: HTMLIFrameElement): OpenVectorHost | null {
  const win = getEditorWindow(iframe) as Window & { openVectorHost?: OpenVectorHost }
  return win?.openVectorHost ?? null
}

/** Load local raster files through the official drop → importImages → open_images path. */
export async function loadFilesIntoEditor(
  iframe: HTMLIFrameElement,
  files: File[],
): Promise<boolean> {
  const win = getEditorWindow(iframe)
  if (!win || !files.length) return false
  win.postMessage({ type: "openvector-lab-load", files }, "*")
  return true
}

export async function fixtureFile(url: string, name: string, type: string): Promise<File> {
  const blob = await fetch(url).then((r) => {
    if (!r.ok) throw new Error(`Fixture missing: ${url}`)
    return r.blob()
  })
  return new File([blob], name, { type })
}