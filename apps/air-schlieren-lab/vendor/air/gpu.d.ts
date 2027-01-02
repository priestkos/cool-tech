export type AirTracker = {
  setReference(pixels: Uint8ClampedArray): void
  measure(pixels: Uint8ClampedArray | HTMLVideoElement): Promise<Float32Array>
  lost: Promise<GPUDeviceLostInfo>
}

export function createTracker(width: number, height: number): Promise<AirTracker>