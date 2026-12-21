"""Build one local EEVEE portrait from a Mazat kit in a fresh background process."""
from pathlib import Path
import hashlib
import json
import math
import re
import sys

import bpy
from mathutils import Vector


def dress_fix(material):
    # Blender 4.3.2 / VRM 3.4.2. Restrict to the affected base dress layer.
    if "Strawberry dress · Dress _CLOTH" not in material.name:
        return
    toon = material.vrm_addon_extension.mtoon1.extensions.vrmc_materials_mtoon
    image = toon.matcap_texture.index.source
    if image and tuple(image.size) == (8, 8) and not any(
        v for i, v in enumerate(image.pixels[:]) if i % 4 != 3
    ):
        toon.matcap_factor = (0, 0, 0)
        toon.matcap_texture.index.source = None


def ps2(source, color_layer, light):
    """Keep the source data block and use editable EEVEE nodes on the preview."""
    source.use_fake_user = True
    pbr = source.vrm_addon_extension.mtoon1.pbr_metallic_roughness
    name = source.name
    mat = bpy.data.materials.new("PS2 " + name)
    mat.use_nodes = True
    tree = mat.node_tree
    tree.nodes.clear()
    rows = {}

    def node(kind, column, *inputs, **options):
        obj = tree.nodes.new("ShaderNode" + kind)
        obj.location = (column * 250, rows.get(column, 0))
        rows[column] = obj.location.y - 330
        for k, v in options.items():
            setattr(obj, k, v)
        for i, v in enumerate(inputs):
            if isinstance(v, bpy.types.NodeSocket):
                tree.links.new(v, obj.inputs[i])
            elif v is not None:
                obj.inputs[i].default_value = v
        return obj

    def vec(column, op, a, b):
        return node("VectorMath", column, a, b, operation=op).outputs[1 if op == "DOT_PRODUCT" else 0]

    def calc(column, op, a, b):
        return node("Math", column, a, b, operation=op).outputs[0]

    def ramp(column, value, low, high):
        return node("MapRange", column, value, low, high, 0., 1.,
                    interpolation_type="SMOOTHSTEP", clamp=True).outputs[0]

    skin = "_SKIN" in name
    hair = "_Hair" in name
    eye = "Eye" in name or "FaceBrow" in name
    gold = "Mazat" in name or "Rose" in name
    geom = node("NewGeometry", 0).outputs
    weight = .17 if eye else .67 if skin else .74 if hair else .83
    soft = vec(1, "MULTIPLY", geom["Normal"], (1-weight,)*3)
    hard = vec(1, "MULTIPLY", geom["True Normal"], (weight,)*3)
    normal = node("VectorMath", 3, vec(2, "ADD", soft, hard), operation="NORMALIZE").outputs[0]
    sun = Vector((-.72, -.68, .91)).normalized()
    from mathutils import Quaternion
    sun.rotate(Quaternion((1, 0, 0), math.radians(41-light["elevation"])))
    sun.rotate(Quaternion((0, 0, 1), math.radians(light["azimuth"]-31)))
    key = ramp(5, vec(4, "DOT_PRODUCT", normal, sun), -.52, .99)
    rim = ramp(5, vec(4, "DOT_PRODUCT", normal, Vector((.85,.52,.51)).normalized()), .25, .89)
    spec = node("Math", 5, vec(4, "DOT_PRODUCT", normal, (sun+Vector((0,-1,0))).normalized()),
                0., operation="MAXIMUM").outputs[0]
    gloss = calc(6, "POWER", spec, 8. if gold else 25. if skin else 21.)
    shadow, bright = (.235,.218,.344,1), (1.35,1.19,1.18,1)
    if eye:
        shadow, bright = (.8,.73,.77,1), (.99,.91,.96,1)
    if hair:
        bright = (1.13,1.,1.,1)
    irradiance = node("MixRGB", 6, key, shadow, bright).outputs[0]
    tex = pbr.base_color_texture.index.source
    base = tuple(pbr.base_color_factor[:3])
    opacity = 1.
    if tex:
        sample = node("TexImage", 4, image=tex, interpolation="Closest").outputs
        base = vec(5, "MULTIPLY", sample[0], base)
        opacity = calc(6, "GREATER_THAN", sample[1], .19 if "Arms" in name or "Neck" in name else .37)
    if color_layer:
        base = vec(6, "MULTIPLY", base, node("VertexColor", 5, layer_name=color_layer).outputs[0])
    result = vec(7, "MULTIPLY", base, irradiance)
    if not eye:
        strength = .36 if skin else .27 if hair else .19
        edge = vec(7, "MULTIPLY", rim, (.29*strength,.48*strength,strength))
        if hair:
            ny = vec(4, "DOT_PRODUCT", normal, (.13,0,1))
            ridge = node("Math", 6, calc(5, "SUBTRACT", ny, .48), operation="ABSOLUTE").outputs[0]
            gloss = calc(8, "SUBTRACT", 1., ramp(7, ridge, .02, .27))
        shine = (.89,.68,.38) if gold else (.08,.047,.031) if skin else (.043,.037,.05)
        highlight = vec(9, "MULTIPLY", gloss, shine)
        result = vec(10, "ADD", vec(8, "ADD", result, edge), highlight)
    emit = node("Emission", 11, result, .95*(.32+.68*light["intensity"]/100))
    clear = node("BsdfTransparent", 11)
    mix = node("MixShader", 12, opacity, clear.outputs[0], emit.outputs[0])
    node("OutputMaterial", 13, mix.outputs[0])
    return mat


def build():
    if not bpy.app.background or "--factory-startup" not in sys.argv:
        raise RuntimeError("Launch a fresh Blender process with --background --factory-startup")
    model_id, destination = sys.argv[sys.argv.index("--")+1:]
    if not re.fullmatch(r"M_[a-zA-Z0-9_]{1,55}", model_id):
        raise ValueError("Use a model ID from manifest.json")
    kit = Path(__file__).resolve().parent
    entry = next(m for m in json.loads((kit/"manifest.json").read_text(encoding="utf-8"))["models"]
                 if m["id"] == model_id)
    model = kit/"models"/(model_id+".vrm")
    if hashlib.sha256(model.read_bytes()).hexdigest() != entry["sha256"]:
        raise ValueError("VRM checksum mismatch")
    output = Path(destination).resolve()/model_id
    output.parent.mkdir(parents=True, exist_ok=True)
    if any(output.with_suffix(s).exists() for s in (".blend", ".png")):
        raise FileExistsError(output)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.preferences.addon_enable(module="bl_ext.blender_org.vrm")
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT"
    retro = entry.get("style") == "PS2"
    scene.render.resolution_x, scene.render.resolution_y = (768, 896)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"
    scene.eevee.taa_render_samples = 8
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (.235,.296,.434,1)
    result = bpy.ops.import_scene.vrm(filepath=str(model), use_addon_preferences=False)
    if "FINISHED" not in result:
        raise RuntimeError("VRM import failed")
    bpy.context.view_layer.update()
    arm = next(o for o in scene.objects if o.type == "ARMATURE")
    meshes = [o for o in scene.objects if o.type == "MESH"]
    mats = {m for o in meshes for m in o.data.materials if m}
    if not mats or not all(m.vrm_addon_extension.mtoon1.enabled for m in mats):
        raise RuntimeError("Expected MToon materials")
    h = max((o.matrix_world @ Vector(p)).z for o in meshes for p in o.bound_box)
    light = entry["light"]
    if retro:
        for obj in meshes:
            layer = obj.data.color_attributes.active_color
            for index, mat in enumerate(obj.data.materials):
                obj.data.materials[index] = ps2(mat, layer.name if layer else "", light)
            for mod in obj.modifiers:
                if mod.type == "NODES" and mod.name.startswith("MToon Outline"):
                    mod.show_render = mod.show_viewport = False
    else:
        for mat in mats:
            dress_fix(mat)
    bpy.ops.object.camera_add(location=(0,-h*1.53,h*.67), rotation=(math.pi/2,0,0))
    scene.camera = bpy.context.object
    scene.camera.data.sensor_fit = "VERTICAL"
    scene.camera.data.lens = scene.camera.data.sensor_height/(2*math.tan(math.radians(13.5)))
    bpy.ops.object.light_add(type="SUN")
    lamp = bpy.context.object
    lamp.data.energy = 1.85*light["intensity"]/100
    lamp.data.color = (1,.955,.905)
    a, e = math.radians(light["azimuth"]), math.radians(light["elevation"])
    lamp.rotation_euler = Vector((-math.sin(a)*math.cos(e), math.cos(a)*math.cos(e),
                                  -math.sin(e))).to_track_quat("-Z","Y").to_euler()
    scene.render.filepath = str(output.with_suffix(".png"))
    bpy.ops.wm.save_as_mainfile(filepath=str(output.with_suffix(".blend")))
    bpy.ops.render.render(write_still=True)
    print("MAZAT OK", model_id, len(arm.data.bones), "bones", len(mats), "source MToon materials")


build()
