# The hall for Rose Window: five bays of a Gothic hall at night. Lancet windows of two lights and an
# oculus in both walls, clustered piers, a pointed barrel vault with transverse, diagonal and ridge ribs and
# bosses, an end wall with a rose window over a three-step dais, and two iron candle stands.
# Run headless:
#   /Applications/Blender.app/Contents/MacOS/Blender -b -P blender/make_hall_kit.py -- public/models/hall.glb
# Everything is built in the page's own frame (x across the hall, y up, z along it, the rose at -z) and
# turned into Blender's frame at the end, so the numbers here are the numbers the page uses.
import bpy, bmesh, math, sys, json
from mathutils import Vector, Matrix

out = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {n: bpy.data.materials.new(n) for n in ("Stone", "Tracery", "Vault", "Iron", "Wax")}

# ---- the plan (metres, page frame)
HALF = 6.0            # inner half-width of the nave
WALL = 0.8            # wall thickness
Z0, Z1 = 12.0, -14.0  # entrance end (behind the camera) and the inner face of the rose wall
PIERS = [8.0, 3.6, -0.8, -5.2, -9.6]
BAYS = [(a + b) / 2 for a, b in zip(PIERS, PIERS[1:] + [Z1])]
WIN = dict(w=2.4, sill=2.6, spring=8.6)            # lancet: width, sill, springing line (equilateral head)
SPRING, VR = 12.0, 7.0                              # vault springs at 12 m; arcs of radius 7 centred 1 m off the axis
ROSE = dict(c=(0.0, 10.5), r=3.2)
DAIS = [(-9.6, 0.2), (-10.2, 0.4), (-10.8, 0.6)]    # (front edge z, height) of each step; they run to the rose wall
CANDLES = [(-3.6, -11.4), (3.6, -11.4)]

TO_BLENDER = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))   # page (x, y, z) -> Blender (x, -z, y)


def finish(bm, name, mat, bevel=0.0, smooth_angle=35):
    if bevel:
        bmesh.ops.bevel(bm, geom=[e for e in bm.edges if e.is_manifold and e.calc_face_angle(0) > math.radians(50)], offset=bevel, segments=1, affect="EDGES")
    bmesh.ops.triangulate(bm, faces=bm.faces)
    for v in bm.verts:
        v.co = TO_BLENDER @ v.co
    bm.normal_update()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    me.materials.append(MATS[mat])
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(smooth_angle))
    except Exception:
        for p in me.polygons:
            p.use_smooth = False
    ob.select_set(False)
    return ob


def box(bm, x0, x1, y0, y1, z0, z1):
    vs = [bm.verts.new((x, y, z)) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
    for f in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
        bm.faces.new([vs[i] for i in f])


def lathe(bm, profile, cx=0.0, cz=0.0, y0=0.0, seg=20):
    """profile: [(radius, y)] bottom to top, turned about a vertical axis at (cx, cz)."""
    rings = [[bm.verts.new((cx + r * math.cos(i / seg * math.tau), y0 + y, cz + r * math.sin(i / seg * math.tau))) for i in range(seg)] for r, y in profile]
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            bm.faces.new((a[i], b[i], b[(i + 1) % seg], a[(i + 1) % seg]))
    if profile[0][0] > 1e-4:
        bm.faces.new(list(rings[0]))
    if profile[-1][0] > 1e-4:
        bm.faces.new(list(reversed(rings[-1])))


def slab(bm, outer, holes, depth, place):
    """A flat plate with holes, extruded `depth`: outer and holes are (u, v) loops; place(u, v, w) -> page xyz."""
    edges = []
    tmp = bmesh.new()
    for loop in [outer] + holes:
        vs = [tmp.verts.new((u, v, 0.0)) for (u, v) in loop]
        for i in range(len(vs)):
            edges.append(tmp.edges.new((vs[i], vs[(i + 1) % len(vs)])))
    bmesh.ops.triangle_fill(tmp, use_beauty=True, use_dissolve=False, edges=edges)
    faces = list(tmp.faces)
    ret = bmesh.ops.extrude_face_region(tmp, geom=faces)
    moved = [g for g in ret["geom"] if isinstance(g, bmesh.types.BMVert)]
    bmesh.ops.translate(tmp, verts=moved, vec=(0, 0, depth))
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces)
    # copy into bm in the page frame
    vmap = {}
    for v in tmp.verts:
        vmap[v] = bm.verts.new(place(*v.co))
    for f in tmp.faces:
        try:
            bm.faces.new([vmap[v] for v in f.verts])
        except ValueError:
            pass
    tmp.free()


def pointed(u0, w, sill, spring, r=None, n=14):
    """Outline of a pointed arch opening: centred at u0, width w, from the sill up; head of radius r (equilateral if None)."""
    r = r or w
    cl, cr = u0 - w / 2 + r, u0 + w / 2 - r
    al, ar = math.acos((u0 - cl) / r), math.acos((u0 - cr) / r)
    pts = [(u0 - w / 2, sill)]
    for i in range(n + 1):
        a = math.pi + (al - math.pi) * i / n
        pts.append((cl + r * math.cos(a), spring + r * math.sin(a)))
    for i in range(1, n + 1):
        a = ar * (1 - i / n)
        pts.append((cr + r * math.cos(a), spring + r * math.sin(a)))
    pts.append((u0 + w / 2, sill))
    return pts


def circle(cu, cv, r, n=28):
    return [(cu + r * math.cos(i / n * math.tau), cv + r * math.sin(i / n * math.tau)) for i in range(n)]


def window_lights(u0):
    """The glass openings inside one window: two lancet lights and an oculus above them."""
    w, sill, spring = WIN["w"], WIN["sill"], WIN["spring"]
    f, m = 0.11, 0.14
    ws = (w - 2 * f - m) / 2
    a = pointed(u0 - (m / 2 + ws / 2), ws, sill + f, spring - 0.5)
    b = pointed(u0 + (m / 2 + ws / 2), ws, sill + f, spring - 0.5)
    o = circle(u0, spring + 1.02, 0.47)
    return [a, b, o]


def vault_y(x, r=VR):
    """Height of the pointed vault (inner face, or a concentric arc of radius r) above x."""
    c = 1.0 if x <= 0 else -1.0
    return SPRING + math.sqrt(max(0.0, r * r - (x - c) ** 2))


def vault_arc(r, n=28):
    """Points of the pointed arc of radius r from the left springing over the apex to the right."""
    xl = 1.0 - r
    pts = []
    for i in range(n + 1):
        x = xl + (0.0 - xl) * i / n
        pts.append((x, vault_y(x - 1e-9, r)))
    for i in range(1, n + 1):
        x = (r - 1.0) * i / n
        pts.append((x, vault_y(x + 1e-9, r)))
    return pts


# ================= walls with their windows
for side in (-1, 1):
    bm = bmesh.new()
    holes = [pointed(-zc, WIN["w"], WIN["sill"], WIN["spring"]) for zc in BAYS]
    outer = [(-Z0, 0.0), (-Z1 + WALL, 0.0), (-Z1 + WALL, SPRING + 0.4), (-Z0, SPRING + 0.4)]
    # u = -z along the wall, v = up, w = outwards from the inner face
    slab(bm, outer, holes, WALL, lambda u, v, w, s=side: (s * (HALF + w), v, -u))
    finish(bm, "Wall" + ("L" if side < 0 else "R"), "Stone")
    # tracery: a plate inside each opening, holding the lights
    bm = bmesh.new()
    for zc in BAYS:
        slab(bm, pointed(-zc, WIN["w"], WIN["sill"], WIN["spring"]), window_lights(-zc), 0.22, lambda u, v, w, s=side: (s * (HALF + 0.29 + w), v, -u))
    finish(bm, "Tracery" + ("L" if side < 0 else "R"), "Tracery", bevel=0.012)
    # a stone bench along the foot of the wall, and a string course under the windows
    bm = bmesh.new()
    x0 = side * HALF
    box(bm, min(x0, x0 - side * 0.32), max(x0, x0 - side * 0.32), 0, 0.46, Z1, Z0)
    box(bm, min(x0, x0 - side * 0.12), max(x0, x0 - side * 0.12), WIN["sill"] - 0.24, WIN["sill"] - 0.04, Z1, Z0)
    finish(bm, "Bench" + ("L" if side < 0 else "R"), "Stone", bevel=0.02)

# ================= clustered piers
bm = bmesh.new()
for side in (-1, 1):
    for zp in PIERS:
        sx = lambda d, s=side: s * (HALF - d)          # d metres in from the wall face
        box(bm, min(sx(0), sx(0.66)), max(sx(0), sx(0.66)), 0, 0.55, zp - 0.62, zp + 0.62)                 # plinth
        box(bm, min(sx(0), sx(0.44)), max(sx(0), sx(0.44)), 0.55, 11.55, zp - 0.42, zp + 0.42)             # core
        for d, dz, r in ((0.5, 0.0, 0.17), (0.3, 0.44, 0.11), (0.3, -0.44, 0.11)):                          # shafts
            lathe(bm, [(r + 0.06, 0), (r + 0.06, 0.12), (r, 0.2), (r, 10.75), (r + 0.05, 10.85), (r + 0.05, 10.95)], cx=sx(d), cz=zp + dz, y0=0.55, seg=16)
        box(bm, min(sx(0), sx(0.78)), max(sx(0), sx(0.78)), 11.5, 11.72, zp - 0.66, zp + 0.66)             # capital
        box(bm, min(sx(0), sx(0.7)), max(sx(0), sx(0.7)), 11.72, 12.02, zp - 0.56, zp + 0.56)
finish(bm, "Piers", "Stone", bevel=0.015)

# ================= the vault: a pointed barrel, ribs and bosses
bm = bmesh.new()
inner = vault_arc(VR)
outerA = list(reversed(vault_arc(VR + 0.4)))
slab(bm, inner + outerA, [], Z0 - (Z1 - WALL), lambda u, v, w: (u, v, Z0 - w))
finish(bm, "Vault", "Vault")

bm = bmesh.new()
# transverse ribs at every pier and against the rose wall
for zp in PIERS + [Z1 + 0.2]:
    band = vault_arc(VR) + list(reversed(vault_arc(VR - 0.3)))
    slab(bm, band, [], 0.38, lambda u, v, w, zp=zp: (u, v, zp + 0.19 - w))
# diagonal ribs across each bay, following the vault
def rib(pts, normals, wid=0.1, dep=0.22):
    rows = []
    for i, (p, n) in enumerate(zip(pts, normals)):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        b = t.cross(n).normalized()
        rows.append([bm.verts.new(p + b * wid), bm.verts.new(p - b * wid), bm.verts.new(p - b * wid + n * dep), bm.verts.new(p + b * wid + n * dep)])
    for a, c in zip(rows, rows[1:]):
        for k in range(4):
            bm.faces.new((a[k], a[(k + 1) % 4], c[(k + 1) % 4], c[k]))
for za, zb in zip(PIERS, PIERS[1:] + [Z1]):
    for flip in (1, -1):
        pts, nrm = [], []
        for i in range(41):
            s = i / 40
            x = flip * (-HALF + 0.35 + (2 * HALF - 0.7) * s)
            z = za + (zb - za) * s
            c = 1.0 if x <= 0 else -1.0
            y = vault_y(x) - 0.01
            n = Vector((c - x, SPRING - y, 0)).normalized()       # into the hall
            pts.append(Vector((x, y, z))); nrm.append(n)
        rib(pts, nrm)
    # boss where the diagonals cross
    zc = (za + zb) / 2
    lathe(bm, [(0.0, -0.32), (0.18, -0.28), (0.27, -0.16), (0.27, -0.06), (0.2, 0.0)], cx=0.0, cz=zc, y0=vault_y(0.0) - 0.1, seg=16)
# ridge rib along the crown
box(bm, -0.13, 0.13, vault_y(0.0) - 0.42, vault_y(0.0) - 0.05, Z1, Z0)
finish(bm, "Ribs", "Stone", bevel=0.0)

# ================= the rose wall
bm = bmesh.new()
endOuter = [(-HALF - WALL, 0.0), (HALF + WALL, 0.0)] + [(x, y) for x, y in reversed(vault_arc(VR + 0.8))][1:-1] + [(-HALF - WALL, SPRING)]
endOuter = [(-HALF - WALL, 0.0), (HALF + WALL, 0.0), (HALF + WALL, SPRING)] + list(reversed(vault_arc(VR + 0.8)))[1:-1] + [(-HALF - WALL, SPRING)]
rc, rr = ROSE["c"], ROSE["r"]
slab(bm, endOuter, [circle(rc[0], rc[1], rr, 64)], WALL, lambda u, v, w: (u, v, Z1 - w))
finish(bm, "RoseWall", "Stone")

def rose_lights():
    cu, cv = rc
    lights = [circle(cu, cv, 0.42, 24)]
    for i in range(12):
        th = i / 12 * math.tau
        # a petal between two spokes, rounded at its outer end
        pts = []
        r0, r1, half = 0.64, 2.1, math.pi / 12
        for k in range(7):
            a = th - half + 0.07 / r0 + (2 * half - 0.14 / r0) * k / 6
            pts.append((cu + r0 * math.cos(a), cv + r0 * math.sin(a)))
        for k in range(9):
            a = th + half - 0.07 / r1 - (2 * half - 0.14 / r1) * k / 8
            rr2 = r1 + 0.12 * math.sin(math.pi * k / 8)
            pts.append((cu + rr2 * math.cos(a), cv + rr2 * math.sin(a)))
        lights.append(list(reversed(pts)))
        # a foil in the outer ring
        lights.append(circle(cu + 2.72 * math.cos(th), cv + 2.72 * math.sin(th), 0.36, 20))
    return lights
bm = bmesh.new()
slab(bm, circle(rc[0], rc[1], rr, 64), rose_lights(), 0.3, lambda u, v, w: (u, v, Z1 - 0.25 - w))
finish(bm, "RoseTracery", "Tracery", bevel=0.01)

# ================= the rose wall's dressing: a blind arcade over the dais, string courses, a moulded ring round the rose
bm = bmesh.new()
y0 = DAIS[-1][1]
arc_n, aw, gap = 7, 1.18, 0.26
xs = [(-(arc_n - 1) / 2 + i) * (aw + gap) for i in range(arc_n)]
plate = [(-5.35, y0), (5.35, y0), (5.35, y0 + 3.9), (-5.35, y0 + 3.9)]
slab(bm, plate, [pointed(x, aw, y0 + 0.35, y0 + 2.55, r=aw * 0.85) for x in xs], 0.14, lambda u, v, w: (u, v, Z1 + w))
for i in range(arc_n + 1):                                       # little shafts between the arches
    x = (xs[0] - (aw + gap) / 2) + i * (aw + gap)
    lathe(bm, [(0.08, 0), (0.06, 0.08), (0.06, 2.3), (0.085, 2.38), (0.085, 2.45)], cx=x, cz=Z1 + 0.2, y0=y0 + 0.2, seg=12)
box(bm, -HALF, HALF, y0 + 3.9, y0 + 4.14, Z1, Z1 + 0.24)        # string course over the arcade
box(bm, -HALF, HALF, SPRING - 0.28, SPRING, Z1, Z1 + 0.22)        # and at the vault's springing
slab(bm, circle(rc[0], rc[1], rr + 0.45, 72), [circle(rc[0], rc[1], rr - 0.02, 72)], 0.22, lambda u, v, w: (u, v, Z1 + w))
slab(bm, circle(rc[0], rc[1], rr + 0.62, 72), [circle(rc[0], rc[1], rr + 0.5, 72)], 0.12, lambda u, v, w: (u, v, Z1 + w))
finish(bm, "RoseDress", "Stone", bevel=0.012)

# ================= the dais
bm = bmesh.new()
for zf, h in DAIS:
    box(bm, -HALF + 0.9, HALF - 0.9, 0, h, Z1, zf)
finish(bm, "Dais", "Stone", bevel=0.02)

# ================= two iron candle stands on the dais
bm_i, bm_w = bmesh.new(), bmesh.new()
for cx, cz in CANDLES:
    y0 = DAIS[-1][1]
    lathe(bm_i, [(0.34, 0.0), (0.33, 0.05), (0.12, 0.12), (0.06, 0.3), (0.045, 2.05), (0.08, 2.1), (0.06, 2.16)], cx=cx, cz=cz, y0=y0, seg=18)
    lathe(bm_i, [(0.05, 2.14), (0.44, 2.17), (0.47, 2.22), (0.44, 2.24), (0.05, 2.2)], cx=cx, cz=cz, y0=y0, seg=28)
    for k in range(6):
        a = k / 6 * math.tau
        px, pz = cx + 0.33 * math.cos(a), cz + 0.33 * math.sin(a)
        lathe(bm_i, [(0.05, 2.2), (0.06, 2.24), (0.055, 2.28)], cx=px, cz=pz, y0=y0, seg=10)
        lathe(bm_w, [(0.034, 2.26), (0.034, 2.5), (0.026, 2.53), (0.0, 2.535)], cx=px, cz=pz, y0=y0, seg=10)
    lathe(bm_w, [(0.045, 2.22), (0.045, 2.6), (0.035, 2.63), (0.0, 2.635)], cx=cx, cz=cz, y0=y0, seg=12)
finish(bm_i, "Stands", "Iron", bevel=0.0)
finish(bm_w, "Candles", "Wax", bevel=0.0)

# the numbers the page needs, so it never has to guess them
meta = dict(HALF=HALF, WALL=WALL, Z0=Z0, Z1=Z1, PIERS=PIERS, BAYS=BAYS, WIN=WIN, SPRING=SPRING, VR=VR, ROSE=ROSE, DAIS=DAIS, CANDLES=CANDLES,
            wicks=[[cx + 0.33 * math.cos(k / 6 * math.tau), DAIS[-1][1] + 2.53, cz + 0.33 * math.sin(k / 6 * math.tau)] for cx, cz in CANDLES for k in range(6)] + [[cx, DAIS[-1][1] + 2.63, cz] for cx, cz in CANDLES])
with open(out.replace(".glb", ".json"), "w") as f:
    json.dump(meta, f, indent=1)

for ob in bpy.context.scene.objects:
    ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", use_selection=True, export_yup=True, export_apply=True, export_materials="PLACEHOLDER", export_normals=True)
print("TRIS", sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH"))
for o in bpy.context.scene.objects:
    print(o.name, len(o.data.polygons))
