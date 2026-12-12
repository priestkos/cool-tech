export type ViewerTelemetry = {
  fps: string
  ipStream: boolean
  renderer?: string
}

export function postViewerCmd(
  iframe: HTMLIFrameElement | null,
  cmd: Record<string, unknown>,
): void {
  if (!iframe?.contentWindow) return
  iframe.contentWindow.postMessage({ type: 'is:cmd', ...cmd }, '*')
}

export function setViewerIpStream(iframe: HTMLIFrameElement | null, mobileCam: boolean): void {
  postViewerCmd(iframe, { cmd: 'setIp', value: mobileCam })
}

export function setViewerWeather(
  iframe: HTMLIFrameElement | null,
  weather: { snow: number; rain: number; fog: number },
): void {
  postViewerCmd(iframe, { cmd: 'setWeather', ...weather })
}

export function setViewerOrbitLight(iframe: HTMLIFrameElement | null, on: boolean): void {
  postViewerCmd(iframe, { cmd: 'setOrbitLight', value: on })
}