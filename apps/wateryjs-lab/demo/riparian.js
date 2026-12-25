import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, Vector3
} from 'three'

const tau = Math.PI * 2

function randomSource(seed = 1) {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function buffer() {
  return { positions: [], colors: [], indices: [] }
}

function addColor(target, color, factor = 1) {
  target.push(color[0] * factor, color[1] * factor, color[2] * factor)
}

function finish(source) {
  if (!source.positions.length) return null
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(source.positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(source.colors, 3))
  geometry.setIndex(source.indices)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

function colorTriplet(hex, factor = 1) {
  const color = new Color(hex)
  return [color.r * factor, color.g * factor, color.b * factor]
}

function addTube(target, points, radii, sides, hex, rand, irregularity = 0.08) {
  if (points.length < 2) return
  const base = target.positions.length / 3
  const color = new Color(hex)
  const rings = points.length
  for (let i = 0; i < rings; i++) {
    const tangent = points[Math.min(i + 1, rings - 1)].clone().sub(points[Math.max(0, i - 1)]).normalize()
    const reference = Math.abs(tangent.y) > 0.91 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)
    const axisA = new Vector3().crossVectors(tangent, reference).normalize()
    const axisB = new Vector3().crossVectors(tangent, axisA).normalize()
    const taper = Math.max(0.001, radii[i])
    const ringNoise = 0.975 + 0.05 * rand()
    const tone = 0.86 + 0.18 * rand()
    for (let j = 0; j < sides; j++) {
      const angle = tau * j / sides
      const grain = 1 + irregularity * (Math.sin(angle * 3 + i * 0.45) * 0.45 + rand() * 0.35)
      const radial = axisA.clone().multiplyScalar(Math.cos(angle)).addScaledVector(axisB, Math.sin(angle))
      const point = points[i].clone().addScaledVector(radial, taper * ringNoise * grain)
      target.positions.push(point.x, point.y, point.z)
      target.colors.push(color.r * tone, color.g * tone, color.b * tone)
    }
  }
  for (let i = 0; i < rings - 1; i++) {
    for (let j = 0; j < sides; j++) {
      const a = base + i * sides + j
      const b = base + i * sides + (j + 1) % sides
      const c = base + (i + 1) * sides + j
      const d = base + (i + 1) * sides + (j + 1) % sides
      target.indices.push(a, c, b, b, c, d)
    }
  }
}

function addLeaf(target, origin, axis, widthAxis, length, width, color, arch = 0.08) {
  const base = target.positions.length / 3
  const normal = new Vector3().crossVectors(axis, widthAxis).normalize()
  if (normal.lengthSq() < 0.01) normal.set(0, 0, 1)
  const rows = [0.035, 0.51, 0.97]
  const widths = [0.11, 0.52, 0.018]
  for (let row = 0; row < rows.length; row++) {
    const t = rows[row]
    const center = origin.clone().addScaledVector(axis, length * t)
      .addScaledVector(normal, Math.sin(Math.PI * t) * length * arch)
    const half = width * widths[row]
    const left = center.clone().addScaledVector(widthAxis, -half)
    const right = center.clone().addScaledVector(widthAxis, half)
    target.positions.push(left.x, left.y, left.z, right.x, right.y, right.z)
    const tone = row === 1 ? 1.06 : row === 0 ? 0.87 : 0.94
    addColor(target.colors, color, tone)
    addColor(target.colors, color, tone)
  }
  target.indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2)
  target.indices.push(base + 2, base + 3, base + 4, base + 3, base + 5, base + 4)
}

function treePath(start, heading, length, radius, segments, drift, droop, rand) {
  const points = [start.clone()]
  const radii = [radius]
  let direction = heading.clone().normalize()
  let point = start.clone()
  const step = length / segments
  for (let i = 1; i <= segments; i++) {
    const t = i / segments
    direction.x += (rand() - 0.5) * drift
    direction.z += (rand() - 0.5) * drift
    direction.y += 0.025 + droop * t
    direction.normalize()
    point = point.clone().addScaledVector(direction, step)
    points.push(point)
    radii.push(radius * Math.pow(1 - t * 0.94, 1.15) + 0.002)
  }
  return { points, radii, length, radius }
}

function pathPoint(path, t) {
  const along = Math.max(0, Math.min(0.99999, t)) * (path.points.length - 1)
  const i = Math.floor(along)
  return path.points[i].clone().lerp(path.points[i + 1], along - i)
}

function pathTangent(path, t) {
  const along = Math.max(0, Math.min(0.99999, t)) * (path.points.length - 1)
  const i = Math.floor(along)
  return path.points[i + 1].clone().sub(path.points[i]).normalize()
}

function addRibbon(target, origin, heading, length, width, segments, color, tipColor, bend = 0.12) {
  const base = target.positions.length / 3
  const side = new Vector3(-heading.z, 0, heading.x).normalize()
  for (let i = 0; i <= segments; i++) {
    const t = i / segments
    const center = origin.clone().addScaledVector(heading, bend * t * t)
    center.x += side.x * Math.sin(t * Math.PI) * bend * 0.22
    center.z += side.z * Math.sin(t * Math.PI) * bend * 0.22
    center.y += length * (t - 0.18 * t * t)
    const half = width * (0.018 + 0.982 * Math.pow(1 - t, 1.38)) * 0.5
    const left = center.clone().addScaledVector(side, -half)
    const right = center.clone().addScaledVector(side, half)
    target.positions.push(left.x, left.y, left.z, right.x, right.y, right.z)
    const glow = Math.pow(t, 1.65) * 0.63
    const tone = 0.78 + t * 0.31
    for (const edge of [0, 1]) {
      const edgeGlow = glow * (edge ? 0.88 : 1)
      const c = color.map((v, k) => (v * (1 - edgeGlow) + tipColor[k] * edgeGlow) * tone * (edge ? 0.99 : 1.03))
      target.colors.push(...c)
    }
  }
  for (let i = 0; i < segments; i++) {
    const a = base + i * 2
    target.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
  }
}

function surfaceFrame(bed, x, z) {
  const e = 0.06
  const dx = bed(x + e, z) - bed(x - e, z)
  const dz = bed(x, z + e) - bed(x, z - e)
  const normal = new Vector3(-dx, 2 * e, -dz).normalize()
  return normal
}

export function riparian(scene, { bed, light, center, lake = false, seed = 6138, clear = null } = {}) {
  const rand = randomSource(seed)
  const ground = typeof bed === 'function' ? bed : () => 0
  const illumination = typeof light === 'function' ? light : () => 0.55
  const riverCenter = typeof center === 'function' ? center : () => 0
  const wood = buffer(), leaves = buffer(), understory = buffer(), litter = buffer()
  const alderShade = [0x314b30, 0x486739, 0x668247, 0x899852]
  const willowShade = [0x354a2f, 0x526840, 0x7d8b49, 0xa2a45b]
  const groundZ = 0.8
  const nearZ = lake ? -22.2 : -17.2
  const lowWaterEdge = lake ? 5.66 : 1.14

  function site(side, z, minDistance, maxDistance, minHeight, maxHeight, dry = false) {
    const mid = riverCenter(z)
    let distance = minDistance + rand() * (maxDistance - minDistance)
    for (let n = 0; n < 34; n++, distance += 0.16) {
      const x = lake ? side * Math.max(lowWaterEdge + 0.06, distance) : mid + side * distance
      const y = ground(x, z)
      if (clear?.(x, z)) continue
      if ((!dry || y >= minHeight) && y >= minHeight && y <= maxHeight) return { x, y, z }
      if (lake && Math.abs(x) > 11.2) break
      if (!lake && distance > 10.8) break
    }
    return null
  }

  function addTree(side, z, scale) {
    const root = site(side, z, lake ? 6.0 : 1.55, lake ? 9.5 : 6.8, 0.035, 1.15, true)
    if (!root || Math.abs(root.x) > 10.8) return false
    // Full crowns close the lake's evening view. Keep trunks off the path of
    // the orbiting camera (6.5 m around the view target).
    const leafScale = lake ? 3.5 : 1
    if (lake && side > 0) {
      const span = 7.6 ** 2 - (root.z + 2.36) ** 2
      if (span > 0) { root.x = Math.max(root.x, 3.34 + Math.sqrt(span)); root.y = ground(root.x, root.z) }
    }
    const profile = rand() < 0.43 ? 'willow' : 'alder'
    const height = scale * (5.45 + rand() * 2.3)
    const trunkRadius = height * (profile === 'willow' ? 0.027 : 0.033) * (0.82 + rand() * 0.36)
    const bark = profile === 'willow' ? 0x756c57 : 0x6b634d
    const start = new Vector3(root.x, root.y, root.z)
    const lean = new Vector3((rand() - 0.5) * 0.12 - side * 0.045, 1, (rand() - 0.5) * 0.08).normalize()
    const trunk = treePath(start, lean, height, trunkRadius, 16, 0.035, 0.005, rand)
    addTube(wood, trunk.points, trunk.radii, 10, bark, rand, 0.055)

    const buttressCount = 3 + Math.floor(rand() * 3)
    for (let rootIndex = 0; rootIndex < buttressCount; rootIndex++) {
      const angle = tau * (rootIndex + rand() * 0.4) / buttressCount
      const heading = new Vector3(Math.cos(angle), 0.015, Math.sin(angle))
      const points = [], radii = []
      const rootLength = 0.65 + rand() * 0.55
      for (let j = 0; j < 5; j++) {
        const t = j / 4
        const x = root.x + heading.x * rootLength * t
        const z0 = root.z + heading.z * rootLength * t
        points.push(new Vector3(x, ground(x, z0) + 0.012 + (1 - t) * 0.035, z0))
        radii.push(trunkRadius * (0.42 * (1 - t) + 0.008))
      }
      addTube(wood, points, radii, 6, bark, rand, 0.06)
    }

    const primaryCount = profile === 'willow' ? 6 : 5
    const primarySlots = Array.from({ length: primaryCount }, (_, i) => (i + 0.5 + (rand() - 0.5) * 0.45) / primaryCount)
    const yaw = rand() * tau
    for (let i = 0; i < primarySlots.length; i++) {
      const along = 0.36 + primarySlots[i] * 0.57
      const origin = pathPoint(trunk, along)
      const headingAlong = pathTangent(trunk, along)
      const azimuth = yaw + tau * (i + rand() * 0.28) / primaryCount
      const outward = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth))
      const angle = profile === 'willow' ? 1.03 + rand() * 0.27 : 0.86 + rand() * 0.32
      const heading = outward.multiplyScalar(Math.sin(angle)).addScaledVector(headingAlong, 0.34 + rand() * 0.2)
        .add(new Vector3(0, profile === 'willow' ? 0.12 : 0.24, 0)).normalize()
      const primaryLength = height * (profile === 'willow' ? 0.39 : 0.34) * (0.82 + rand() * 0.35)
      const primaryRadius = trunkRadius * (0.31 + rand() * 0.11)
      const primary = treePath(origin, heading, primaryLength, primaryRadius, 8, 0.15, profile === 'willow' ? -0.012 : 0.014, rand)
      addTube(wood, primary.points, primary.radii, 8, bark, rand, 0.09)

      const secondaryCount = 2 + (rand() < 0.28 ? 1 : 0)
      const secondaryYaw = rand() * tau
      for (let j = 0; j < secondaryCount; j++) {
        const slot = 0.3 + (j + 0.5 + rand() * 0.35) * (0.62 / secondaryCount)
        const secondaryOrigin = pathPoint(primary, slot)
        const tangent = pathTangent(primary, slot)
        const az = secondaryYaw + tau * (j + rand() * 0.35) / secondaryCount
        const sideVector = new Vector3(Math.cos(az), 0, Math.sin(az))
        const secondaryHeading = tangent.clone().multiplyScalar(0.48)
          .addScaledVector(sideVector, 0.54)
          .add(new Vector3(0, profile === 'willow' ? 0.13 : 0.28, 0)).normalize()
        const secondaryLength = primaryLength * (0.5 + rand() * 0.18)
        const secondaryRadius = primaryRadius * (0.38 + rand() * 0.12)
        const secondary = treePath(secondaryOrigin, secondaryHeading, secondaryLength, secondaryRadius, 6, 0.23,
          profile === 'willow' ? -0.025 : 0.006, rand)
        addTube(wood, secondary.points, secondary.radii, 7, bark, rand, 0.11)
        const innerPalette = profile === 'willow' ? willowShade : alderShade
        for (let leafIndex = 0; leafIndex < 2; leafIndex++) {
          const at = pathPoint(secondary, 0.48 + leafIndex * 0.29)
          const tangent = pathTangent(secondary, 0.48 + leafIndex * 0.29)
          for (let pair = 0; pair < 2; pair++) {
            const azimuth = rand() * tau
            const lateral = new Vector3(Math.cos(azimuth), 0, Math.sin(azimuth))
            const axis = tangent.clone().multiplyScalar(0.27).addScaledVector(lateral, 0.58)
              .add(new Vector3(0, 0.38, 0)).normalize()
            const widthAxis = new Vector3().crossVectors(axis, tangent).normalize()
            if (widthAxis.lengthSq() < 0.05) widthAxis.set(-axis.z, 0.1, axis.x).normalize()
            const shade = 0.78 + Math.max(0, Math.min(1, illumination(at.x, at.z))) * 0.34 + rand() * 0.12
            addLeaf(leaves, at, axis, widthAxis, 0.075 + rand() * 0.055, 0.025 + rand() * 0.02,
              colorTriplet(innerPalette[Math.floor(rand() * innerPalette.length)], shade), 0.04)
          }
        }

        const twigCount = 2
        const twigYaw = rand() * tau
        for (let k = 0; k < twigCount; k++) {
          const twigSlot = 0.39 + (k + 0.4 + rand() * 0.3) * (0.48 / twigCount)
          const twigOrigin = pathPoint(secondary, twigSlot)
          const twigTangent = pathTangent(secondary, twigSlot)
          const twigAzimuth = twigYaw + tau * (k + rand() * 0.32) / twigCount
          const twigSpread = new Vector3(Math.cos(twigAzimuth), 0, Math.sin(twigAzimuth))
          const twigHeading = twigTangent.clone().multiplyScalar(0.43)
            .addScaledVector(twigSpread, 0.45)
            .add(new Vector3(0, profile === 'willow' ? -0.015 : 0.22, 0)).normalize()
          const twigLength = secondaryLength * (0.45 + rand() * 0.17)
          const twigRadius = secondaryRadius * (0.44 + rand() * 0.12)
          const twig = treePath(twigOrigin, twigHeading, twigLength, twigRadius, 5, 0.29,
            profile === 'willow' ? -0.075 : -0.025, rand)
          addTube(wood, twig.points, twig.radii, 6, bark, rand, 0.14)

          const pairCount = 10 + Math.floor(rand() * 7)
          const palette = profile === 'willow' ? willowShade : alderShade
          for (let leafIndex = 0; leafIndex < pairCount; leafIndex++) {
            const t = 0.12 + ((leafIndex + 0.38 + rand() * 0.38) / pairCount) * 0.83
            const at = pathPoint(twig, t)
            const tangentAt = pathTangent(twig, t)
            for (let pair = 0; pair < 2; pair++) {
              const phase = rand() * tau
              const lateral = new Vector3(Math.cos(phase), 0, Math.sin(phase))
              const leafAxis = tangentAt.clone().multiplyScalar(0.32)
                .addScaledVector(lateral, profile === 'willow' ? 0.64 : 0.49)
                .add(new Vector3(0, profile === 'willow' ? 0.28 : 0.45, 0)).normalize()
              const widthAxis = new Vector3().crossVectors(leafAxis, tangentAt).normalize()
              if (widthAxis.lengthSq() < 0.05) widthAxis.set(-leafAxis.z, 0.12, leafAxis.x).normalize()
              widthAxis.applyAxisAngle(leafAxis, (rand() - 0.5) * 0.6)
              const sun = Math.max(0, Math.min(1, illumination(at.x, at.z)))
              const shade = Math.min(1.24, 0.72 + sun * 0.46 + (at.y - root.y) / height * 0.12 + rand() * 0.16)
              const leafColor = colorTriplet(palette[Math.floor(rand() * palette.length)], shade)
              const leafLength = profile === 'willow' ? 0.105 + rand() * 0.105 : 0.085 + rand() * 0.075
              const leafWidth = profile === 'willow' ? 0.018 + rand() * 0.013 : 0.032 + rand() * 0.025
              // Half as many, larger leaves: calmer masses against the bright sky.
              const arch = 0.045 + rand() * 0.05
              if (!lake || (leafIndex + pair) % 2) addLeaf(leaves, at, leafAxis, widthAxis, leafLength * leafScale, leafWidth * leafScale * (lake ? 1.35 : 1), leafColor, arch)
            }
          }
        }
      }
    }
    return true
  }

  let treeCount = 0
  for (const side of [-1, 1]) {
    const slots = 9
    for (let i = 0; i < slots; i++) {
      const z = nearZ + (groundZ - nearZ) * (i + 0.5 + (rand() - 0.5) * 0.46) / slots
      const distanceScale = 0.89 + Math.min(0.22, Math.abs(z + 4) * 0.008)
      if (addTree(side, z, distanceScale * (0.88 + rand() * 0.28))) treeCount++
    }
  }

  let shrubCount = 0
  for (let i = 0; i < 44; i++) {
    const side = i % 2 ? -1 : 1
    const z = rand() < 0.64 ? groundZ - rand() * 8.5 : nearZ + rand() * (groundZ - nearZ)
    const root = site(side, z, lake ? 6.1 : 2.05, lake ? 9.5 : 8.0, 0.04, 1.0, true)
    if (!root || Math.abs(root.x) > 10.7) continue
    if (lake && side > 0 && Math.abs(Math.hypot(root.x - 3.34, z + 2.36) - 6.3) < 1.1) continue
    const stems = 5 + Math.floor(rand() * 5)
    const palette = rand() < 0.5 ? alderShade : willowShade
    for (let j = 0; j < stems; j++) {
      const angle = rand() * tau
      const radial = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      const start = new Vector3(root.x, root.y, root.z).addScaledVector(radial, rand() * 0.16)
      const height = 0.78 + rand() * 1.05
      const heading = radial.clone().multiplyScalar(0.55 + rand() * 0.22)
        .add(new Vector3(0, 0.74 + rand() * 0.28, 0)).normalize()
      const stem = treePath(start, heading, height, 0.014 + rand() * 0.012, 5, 0.2, 0.015, rand)
      addTube(wood, stem.points, stem.radii, 6, 0x726a50, rand, 0.1)
      const leafCount = 7 + Math.floor(rand() * 5)
      for (let k = 0; k < leafCount; k++) {
        const t = 0.25 + (k + rand() * 0.55) / leafCount * 0.74
        const at = pathPoint(stem, t)
        const tangent = pathTangent(stem, t)
        for (let pair = 0; pair < 2; pair++) {
          const phi = rand() * tau
          const lateral = new Vector3(Math.cos(phi), 0, Math.sin(phi))
          const axis = tangent.clone().multiplyScalar(0.27).addScaledVector(lateral, 0.6)
            .add(new Vector3(0, 0.42, 0)).normalize()
          const widthAxis = new Vector3().crossVectors(axis, tangent).normalize()
          if (widthAxis.lengthSq() < 0.05) widthAxis.set(-axis.z, 0.1, axis.x).normalize()
          const bright = 0.76 + Math.max(0, Math.min(1, illumination(at.x, at.z))) * 0.42 + rand() * 0.14
          addLeaf(leaves, at, axis, widthAxis, 0.075 + rand() * 0.09, 0.033 + rand() * 0.025,
            colorTriplet(palette[Math.floor(rand() * palette.length)], bright), 0.045)
        }
      }
    }
    shrubCount++
  }

  function addFern(root) {
    const fronds = 6 + Math.floor(rand() * 3)
    const leafPalette = [0x3c6638, 0x527b3d, 0x688849]
    for (let i = 0; i < fronds; i++) {
      const angle = tau * (i + rand() * 0.3) / fronds + rand() * 0.55
      const outward = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      const height = 0.44 + rand() * 0.38
      const length = 0.36 + rand() * 0.31
      const points = []
      for (let j = 0; j <= 7; j++) {
        const t = j / 7
        const y = height * Math.sin(t * Math.PI * 0.69)
        points.push(new Vector3(root.x + outward.x * length * t, root.y + y, root.z + outward.z * length * t))
      }
      const radii = points.map((_, j) => 0.0055 * (1 - j / 8) + 0.0007)
      addTube(understory, points, radii, 5, 0x456b38, rand, 0.08)
      for (let j = 1; j <= 7; j++) {
        const at = points[j]
        const tangent = points[Math.min(j + 1, 7)].clone().sub(points[Math.max(j - 1, 0)]).normalize()
        const leafletCount = 2 * (1 + Math.floor(rand() * 2))
        for (let k = 0; k < leafletCount; k++) {
          const side = k % 2 ? -1 : 1
          const leafDirection = outward.clone().multiplyScalar(side * (0.65 + rand() * 0.24))
            .addScaledVector(tangent, 0.28 + rand() * 0.17)
            .add(new Vector3(0, 0.13 + rand() * 0.15, 0)).normalize()
          const widthAxis = new Vector3().crossVectors(leafDirection, tangent).normalize()
          if (widthAxis.lengthSq() < 0.05) widthAxis.set(-leafDirection.z, 0, leafDirection.x).normalize()
          const palette = leafPalette[Math.floor(rand() * leafPalette.length)]
          addLeaf(leaves, at, leafDirection, widthAxis, 0.075 + rand() * 0.075, 0.023 + rand() * 0.02,
            colorTriplet(palette, 0.84 + rand() * 0.22), 0.035)
        }
      }
    }
  }

  let fernCount = 0
  for (let i = 0; i < 54; i++) {
    const side = i % 2 ? -1 : 1
    const z = nearZ + rand() * (groundZ - nearZ)
    const root = site(side, z, lake ? 6.15 : 1.45, lake ? 8.9 : 4.8, 0.025, 0.68, true)
    if (!root || (rand() < 0.46 && illumination(root.x, root.z) > 0.56)) continue
    addFern(root)
    fernCount++
  }

  function addSedge(root, count = 8) {
    const base = new Vector3(root.x, root.y + 0.006, root.z)
    const palette = [0x3e633f, 0x547746, 0x6a8848]
    const sun = Math.max(0, Math.min(1, illumination(root.x, root.z)))
    const tip = colorTriplet(sun > 0.48 ? 0xb9c66d : 0x829e5a, 0.82 + sun * 0.3)
    for (let j = 0; j < count; j++) {
      const angle = rand() * tau
      const height = 0.24 + rand() * 0.39
      const heading = new Vector3(Math.cos(angle), 0, Math.sin(angle))
      const start = base.clone().addScaledVector(heading, rand() * 0.09)
      const baseColor = colorTriplet(palette[Math.floor(rand() * palette.length)], 0.84 + sun * 0.25 + rand() * 0.16)
      addRibbon(understory, start, heading, height, 0.012 + rand() * 0.023, 7,
        baseColor, tip, 0.16 + rand() * 0.34)
    }
  }

  let sedgeCount = 0
  const sedgePatches = lake ? 17 : 18
  for (let patch = 0; patch < sedgePatches; patch++) {
    const side = patch % 2 ? -1 : 1
    const patchZ = rand() < 0.69 ? groundZ - rand() * 8.7 : nearZ + rand() * (groundZ - nearZ)
    const clusterSize = lake ? 3 + Math.floor(rand() * 5) : 5 + Math.floor(rand() * 7)
    for (let i = 0; i < clusterSize; i++) {
      const z = Math.max(nearZ, Math.min(groundZ, patchZ + (rand() - 0.5) * 1.65))
      const root = site(side, z, lake ? 5.7 : lowWaterEdge, lake ? 7.8 : 3.05, -0.21, 0.44)
      if (!root) continue
      addSedge(root, 11 + Math.floor(rand() * 8))
      sedgeCount++
    }
  }

  const flowerColors = [0xf4eee1, 0xd8d0f0, 0xb9c3e9, 0xf0dfb1]
  function addFlower(root) {
    const stemHeight = 0.24 + rand() * 0.23
    const lean = new Vector3((rand() - 0.5) * 0.12, 1, (rand() - 0.5) * 0.12).normalize()
    const tip = new Vector3(root.x, root.y, root.z).addScaledVector(lean, stemHeight)
    addTube(understory, [new Vector3(root.x, root.y, root.z), tip], [0.0032, 0.0018], 5, 0x4e713b, rand, 0.04)
    const petalCount = 5 + Math.floor(rand() * 3)
    const petalColor = colorTriplet(flowerColors[Math.floor(rand() * flowerColors.length)], 0.92 + rand() * 0.18)
    const flowerRadius = 0.071 + rand() * 0.038
    for (let i = 0; i < petalCount; i++) {
      const angle = tau * i / petalCount + rand() * 0.12
      const horizontal = new Vector3(Math.cos(angle), 0.13 + rand() * 0.24, Math.sin(angle)).normalize()
      const side = new Vector3(-horizontal.z, 0.06, horizontal.x).normalize()
      const petalStart = tip.clone().addScaledVector(horizontal, 0.008)
      addLeaf(leaves, petalStart, horizontal, side, flowerRadius, flowerRadius * 0.48, petalColor, 0.015)
    }
    const centerColor = colorTriplet(rand() < 0.72 ? 0xe9bd57 : 0xb48d48, 1.05)
    const discBase = leaves.positions.length / 3
    leaves.positions.push(tip.x, tip.y, tip.z)
    addColor(leaves.colors, centerColor, 1.12)
    const centerRadius = 0.019
    for (let i = 0; i < 8; i++) {
      const angle = tau * i / 8
      leaves.positions.push(tip.x + Math.cos(angle) * centerRadius, tip.y + 0.003, tip.z + Math.sin(angle) * centerRadius)
      addColor(leaves.colors, centerColor, 0.92 + 0.15 * rand())
      leaves.indices.push(discBase, discBase + 1 + i, discBase + 1 + (i + 1) % 8)
    }
  }

  let flowerCount = 0
  for (let patch = 0; patch < 10; patch++) {
    const side = patch % 2 ? -1 : 1
    const z = patch < 7 ? groundZ - rand() * 7.8 : nearZ + rand() * (groundZ - nearZ)
    const root = site(side, z, lake ? 6.05 : 1.65, lake ? 9.0 : 5.2, 0.09, 0.74, true)
    if (!root || illumination(root.x, root.z) < 0.38) continue
    const count = 5 + Math.floor(rand() * 5)
    for (let i = 0; i < count; i++) {
      const x = root.x + (rand() - 0.35) * 0.47
      const flowerZ = Math.max(nearZ, Math.min(groundZ, root.z + (rand() - 0.5) * 0.68))
      const y = ground(x, flowerZ)
      if (y < 0.08 || clear?.(x, flowerZ)) continue
      addFlower({ x, y, z: flowerZ })
      flowerCount++
    }
  }

  function addLitterLeaf(x, z, y, hex, size, wet = false) {
    const color = colorTriplet(hex, wet ? 0.56 + rand() * 0.2 : 0.79 + rand() * 0.38)
    const normal = surfaceFrame(ground, x, z)
    const angle = rand() * tau
    const axis = new Vector3(Math.cos(angle), 0, Math.sin(angle))
    axis.addScaledVector(normal, 0.16 + rand() * 0.28).normalize()
    const widthAxis = new Vector3().crossVectors(axis, normal).normalize()
    if (widthAxis.lengthSq() < 0.04) widthAxis.set(-axis.z, 0, axis.x).normalize()
    addLeaf(litter, new Vector3(x, y, z), axis, widthAxis, size, size * (0.3 + rand() * 0.19), color, wet ? 0.12 : 0.07)
  }

  const autumn = [0x8c582e, 0xa57937, 0xb58a43, 0x87523b, 0x6f603b]
  for (let i = 0; i < 760; i++) {
    const z = nearZ + rand() * (groundZ - nearZ)
    const x = (rand() * 2 - 1) * (lake ? 10.7 : 10.9)
    const mid = riverCenter(z)
    if (lake ? Math.abs(x) < lowWaterEdge : Math.abs(x - mid) < 1.38) continue
    const y = ground(x, z)
    if (y < 0.035 || clear?.(x, z)) continue
    addLitterLeaf(x, z, y + 0.016, autumn[Math.floor(rand() * autumn.length)], 0.095 + rand() * 0.105)
  }

  let submergedLeafCount = 0
  for (const side of [-1, 1]) {
    for (let i = 0; i < 90; i++) {
      const z = nearZ + rand() * (groundZ - nearZ)
      const mid = riverCenter(z)
      const distance = lake ? lowWaterEdge + 0.03 + rand() * 0.75 : 1.15 + rand() * 1.05
      const x = lake ? side * distance : mid + side * distance
      const y = ground(x, z)
      if (y < -0.23 || y > -0.025) continue
      addLitterLeaf(x, z, y + 0.006, autumn[Math.floor(rand() * autumn.length)], 0.075 + rand() * 0.09, true)
      submergedLeafCount++
    }
  }

  if (lake) {
    // A reed belt reaches in from the left, in front of the far shore.
    const reed = randomSource(seed + 77), low = colorTriplet(0x2c3a2e), tip = colorTriplet(0x6b5548)
    for (let i = 0; i < 46; i++) {
      const along = reed(), tx = -5.2 + 4.2 * along, tz = -9.4 - 1.7 * along + (reed() - .5) * 1.7 * (1.1 - along)
      if (ground(tx, tz) > .1) continue
      for (let k = 0; k < 8; k++) {
        const x = tx + (reed() - .5) * .42, z = tz + (reed() - .5) * .42, a = reed() * tau
        const y = ground(x, z), rise = (1.9 - .8 * along) * (.62 + .5 * reed())
        addRibbon(understory, new Vector3(x, y, z), new Vector3(Math.cos(a), 0, Math.sin(a)), rise - Math.min(0, y), .12, 4, low, tip, .12 + .3 * reed())
      }
    }
  }

  const group = new Group()
  group.name = 'natural riparian vegetation'
  const barkMaterial = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.94 })
  const foliageMaterial = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: lake ? 1 : 0.82, side: DoubleSide })
  const understoryMaterial = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: lake ? 1 : 0.9, side: DoubleSide })
  const litterMaterial = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.96, side: DoubleSide })
  const meshes = [
    [finish(wood), barkMaterial, true],
    [finish(leaves), foliageMaterial, true],
    [finish(understory), understoryMaterial, false],
    [finish(litter), litterMaterial, false]
  ]
  let triangles = 0
  for (const [geometry, material, castShadow] of meshes) {
    if (!geometry) continue
    triangles += geometry.index.count / 3
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = castShadow
    mesh.receiveShadow = !castShadow
    group.add(mesh)
  }
  group.userData = { trees: treeCount, shrubs: shrubCount, ferns: fernCount, sedges: sedgeCount, flowers: flowerCount,
    submergedLeaves: submergedLeafCount, triangles,
    trianglesByLayer: { wood: wood.indices.length / 3, foliage: leaves.indices.length / 3,
      understory: understory.indices.length / 3, litter: litter.indices.length / 3 } }
  scene.add(group)
  return group
}
