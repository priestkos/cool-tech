declare module "imagetracerjs" {
  const ImageTracer: {
    imagedataToSVG(
      imageData: ImageData,
      options?: Record<string, unknown>,
    ): string
    imageToSVG(
      urlOrBase64: string,
      options?: Record<string, unknown>,
    ): string
  }
  export default ImageTracer
}