const OceanMeshes = (() => {
  // Shared bathymetry constants (must stay synchronized with shader seafloorHeight).
  const islandCenter = [-16, -24];

  function seafloorHeight(x, z) {
    const dx = x - islandCenter[0];
    const dz = z - islandCenter[1];
    // Broad shallow sandy shoal + asymmetric rocky coastal outcrop with craggy ridges.
    const rShelf = Math.hypot(dx * 0.78 + dz * 0.22, dz * 0.92 - dx * 0.16);
    const rMain = Math.hypot((dx + 1.4) * 1.05 + dz * 0.35, (dz - 0.8) * 1.15 - dx * 0.22);
    const rSpur = Math.hypot((dx - 6.8) * 1.15, (dz + 3.6) * 1.35);
    const rReef = Math.hypot((dx + 7.5) * 0.95, (dz - 4.5) * 1.05);
    const crags = 0.65 * Math.sin(dx * 0.42 + dz * 0.27) * Math.cos(dz * 0.38 - dx * 0.31)
      + 0.32 * Math.sin(dx * 0.95 - dz * 0.72) + 0.18 * Math.cos(dx * 1.5 + dz * 1.3);
    const shelf = 22.8 * Math.exp(-(rShelf * rShelf) / 560.0)
      + 5.2 * Math.exp(-(rReef * rReef) / 140.0);
    const rocks = 5.4 * Math.exp(-(rMain * rMain) / 62.0)
      + 2.8 * Math.exp(-(rSpur * rSpur) / 36.0);
    const env = Math.exp(-(rShelf * rShelf) / 260.0);
    return -24.0 + shelf + rocks + crags * env;
  }

  function grid() {
    const side = 321;
    const vertices = [];
    const indices = [];
    // Concentrate vertices near the camera; stretch the far rows toward the horizon.
    for (let z = 0; z < side; z++) {
      const v = z / (side - 1);
      const depth = 30 - 360 * v ** 1.7;
      const width = 105 + 240 * v ** 2;
      for (let x = 0; x < side; x++) {
        vertices.push((2 * x / (side - 1) - 1) * width, 0, depth);
        if (x && z) {
          const d = z * side + x;
          indices.push(d - side - 1, d - side, d, d - side - 1, d, d - 1);
        }
      }
    }
    return { vertices, indices };
  }

  function buoy() {
    const profile = [[-0.85, 0.18], [-0.5, 0.75], [0.18, 0.82], [0.4, 0.7], [0.65, 0.24],
      [1.38, 0.13], [1.39, 0.25], [1.58, 0.25], [1.65, 0]];
    const vertices = [], indices = [];
    const sides = 24;
    profile.forEach(([y, r], row) => {
      for (let j = 0; j < sides; j++) {
        const angle = 2 * Math.PI * j / sides;
        vertices.push(r * Math.cos(angle), y, r * Math.sin(angle));
        if (row) {
          const a = (row - 1) * sides + j, b = (row - 1) * sides + (j + 1) % sides;
          indices.push(a, b, a + sides, b, b + sides, a + sides);
        }
      }
    });
    return { vertices, indices };
  }

  // Flat-deck steel cargo barge: 11 m long (Z), 4.8 m wide (X), raked bow/stern, raised coaming.
  function barge() {
    const vertices = [], indices = [];
    function quad(a, b, c, d) {
      const base = vertices.length / 3;
      vertices.push(...a, ...b, ...c, ...d);
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    function box(x0, x1, y0, y1, z0, z1, rakeBow = 0, rakeStern = 0) {
      const bl0 = [x0, y0, z0 + rakeStern], br0 = [x1, y0, z0 + rakeStern];
      const bl1 = [x0, y0, z1 - rakeBow], br1 = [x1, y0, z1 - rakeBow];
      const tl0 = [x0, y1, z0], tr0 = [x1, y1, z0];
      const tl1 = [x0, y1, z1], tr1 = [x1, y1, z1];
      quad(tl0, tr0, tr1, tl1); // top
      quad(bl1, br1, br0, bl0); // bottom
      quad(bl0, tl0, tl1, bl1); // port (-X)
      quad(br1, tr1, tr0, br0); // starboard (+X)
      quad(bl1, tl1, tr1, br1); // bow (+Z)
      quad(br0, tr0, tl0, bl0); // stern (-Z)
    }
    // Main raked steel hull (waterline at y = 0, draft -0.95 m, freeboard +1.05 m).
    box(-2.4, 2.4, -0.95, 1.05, -5.5, 5.5, 1.25, 1.05);
    // Low cargo hold coaming walls around deck perimeter.
    box(-2.1, -1.78, 1.05, 1.72, -4.1, 4.1);
    box(1.78, 2.1, 1.05, 1.72, -4.1, 4.1);
    box(-2.1, 2.1, 1.05, 1.72, 3.78, 4.1);
    box(-2.1, 2.1, 1.05, 1.72, -4.1, -3.78);
    // Compact wheelhouse / winch cabin near stern.
    box(-1.15, 1.15, 1.05, 2.45, -4.85, -3.55);
    // Four deck bollards.
    for (const [bx, bz] of [[-2.12, 4.65], [2.12, 4.65], [-2.12, -4.75], [2.12, -4.75]]) {
      box(bx - 0.14, bx + 0.14, 1.05, 1.48, bz - 0.14, bz + 0.14);
    }
    return { vertices, indices };
  }

  // Coastal island & underwater shoal mesh matching seafloorHeight(x, z).
  function island() {
    const side = 97, half = 34;
    const vertices = [], indices = [];
    for (let j = 0; j < side; j++) {
      const z = islandCenter[1] + (2 * j / (side - 1) - 1) * half;
      for (let i = 0; i < side; i++) {
        const x = islandCenter[0] + (2 * i / (side - 1) - 1) * half;
        vertices.push(x, seafloorHeight(x, z), z);
        if (i && j) {
          const d = j * side + i;
          indices.push(d - side - 1, d, d - side, d - side - 1, d - 1, d);
        }
      }
    }
    return { vertices, indices };
  }

  // Unit billboard quad for instanced ballistic splash/spray particles.
  function quad() {
    return {
      vertices: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0],
      indices: [0, 1, 2, 0, 2, 3],
    };
  }

  return { grid, buoy, barge, island, quad, islandCenter, seafloorHeight };
})();
