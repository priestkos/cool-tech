function hasImageSize(tex) {
  const img = tex?.image
  return img != null && Number.isFinite(img.width) && Number.isFinite(img.height) && img.width > 0 && img.height > 0
}

function isNon2D(tex) {
  return !!(tex.isCubeTexture || tex.isDataArrayTexture || tex.isData3DTexture ||
    tex.isCompressedArrayTexture || tex.isCompressedCubeTexture ||
    (tex.image != null && Number.isFinite(tex.image.depth) && tex.image.depth > 1))
}

function writesTo(output, tex) {
  if (!output || !tex) return false
  if (output.texture === tex || output.depthTexture === tex) return true
  return !!output.textures?.includes(tex)
}

/**
 * Validate colour/depth attachments and guard against render-target feedback.
 * Allocation-free: called on every render/compose pass.
 */
export function checkAttachments(source, output, cfg, external) {
  const colour = source?.texture
  const depth = source?.depthTexture
  if (!colour?.isTexture || !depth?.isDepthTexture) {
    throw new TypeError('Expected colour and depth textures')
  }
  if (external) {
    if (!Number.isInteger(source.width) || source.width < 1 ||
        !Number.isInteger(source.height) || source.height < 1) {
      throw new RangeError('Expected positive integer source dimensions')
    }
    if (colour.isDepthTexture || isNon2D(colour)) {
      throw new TypeError('Expected a 2D colour texture')
    }
    if (isNon2D(depth)) {
      throw new TypeError('Expected a 2D depth texture')
    }
    if (depth.compareFunction != null) {
      throw new TypeError('Comparison depth textures are not supported')
    }
    if (hasImageSize(colour) && (colour.image.width !== source.width || colour.image.height !== source.height)) {
      throw new RangeError('Source colour texture dimensions do not match source size')
    }
    // RenderTarget.setSize may not refresh depthTexture.image until a render;
    // only enforce depth image dimensions on plain external descriptors.
    if (!source.isRenderTarget && hasImageSize(depth) &&
        (depth.image.width !== source.width || depth.image.height !== source.height)) {
      throw new RangeError('Source depth texture dimensions do not match source size')
    }
  } else if (!(source.width >= 1) || !(source.height >= 1)) {
    throw new TypeError('Expected colour and depth textures')
  }

  if (!output) return

  if (source === output || writesTo(output, colour) || writesTo(output, depth)) {
    throw new Error('Input and output must use separate textures')
  }
  const surveyTarget = cfg?.survey?.target
  if (surveyTarget && (surveyTarget === output || writesTo(output, surveyTarget.texture) ||
      writesTo(output, surveyTarget.depthTexture))) {
    throw new Error('Bed feedback')
  }
  if (cfg?.airProbe && writesTo(output, cfg.airProbe)) {
    throw new Error('Air probe feedback')
  }
  if (cfg?.reflected && writesTo(output, cfg.reflected)) {
    throw new Error('Mirror feedback')
  }
  if (cfg?.environment && writesTo(output, cfg.environment)) {
    throw new Error('Input and output must use separate textures')
  }
}
