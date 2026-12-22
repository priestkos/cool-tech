"""Runs inside a dedicated Unreal Editor started by integrate.py."""
import json
import os
from pathlib import Path
import unreal as u

kit = Path(os.environ["MAZAT_KIT"])
models = json.loads((kit / "manifest.json").read_text(encoding="utf-8"))["models"]
opts = u.ImportOptionData()
opts.set_editor_property("material_type", u.VRMImportMaterialType.VRMIMT_M_TOON)

# Build editable material instances for the neutral studio look. The original
# VRM4U mesh remains available for dynamic world lighting.
lib = u.MaterialEditingLibrary

def studio_master(folder, mode, retro):
    tools = u.AssetToolsHelpers.get_asset_tools()
    mat = tools.create_asset("Studio" + mode, folder, u.Material, u.MaterialFactoryNew())
    transparent = mode == "Blend"
    mat.set_editor_property("shading_model", u.MaterialShadingModel.MSM_UNLIT)
    mat.set_editor_property("two_sided", True)
    mat.set_editor_property("blend_mode", u.BlendMode.BLEND_TRANSLUCENT if transparent else u.BlendMode.BLEND_MASKED)
    mat.set_editor_property("opacity_mask_clip_value", .5)
    lib.set_material_usage(mat, u.MaterialUsage.MATUSAGE_SKELETAL_MESH)
    def node(kind, x, y, **values):
        obj = lib.create_material_expression(mat, getattr(u, "MaterialExpression" + kind), x, y)
        for k, v in values.items():
            obj.set_editor_property(k, v)
        return obj
    def output(a, pin, out=""):
        if not lib.connect_material_property(a, out, getattr(u.MaterialProperty, "MP_" + pin)):
            raise RuntimeError("Cannot connect " + pin)
    def formula(code, y, inputs):
        args = []
        for key in inputs:
            item = u.CustomInput()
            item.set_editor_property("input_name", key)
            args.append(item)
        kind = u.CustomMaterialOutputType
        result = node("Custom", -480, y, code=code, inputs=args,
                      output_type=kind.CMOT_FLOAT3)
        for key, (source, channel) in inputs.items():
            if not lib.connect_material_expressions(source, channel, result, key):
                raise RuntimeError("Cannot wire " + key)
        return result
    def param(name, y):
        return (node("VectorParameter", -1050, y, parameter_name=name, default_value=u.LinearColor(1,1,1,1)), "")
    def sample(name, y):
        return node("TextureSampleParameter2D", -1400, y, parameter_name=name,
                    texture=u.load_asset("/Engine/EngineResources/WhiteSquareTexture"))
    base = sample("BaseMap", 0)
    output(base, "OPACITY" if transparent else "OPACITY_MASK", "A")
    if retro:
        code = """
float3 softN = normalWS.yzx;
float3 pos = worldPos.yzx;
float3 albedo = tex * tint * ao;
""" + (kit / "ps2.hlsl").read_text(encoding="utf-8")
        lit = formula(code, 0, dict(
            normalWS=(node("PixelNormalWS", -900,-480),""),
            worldPos=(node("WorldPosition", -900,-640),""),
            st=(node("TextureCoordinate", -900,-820),""),
            ao=(node("VertexColor", -900, -970),""),
            tex=(base,"RGB"), tint=param("Tint",40),
            sun=param("Direction",-320), kind=param("Kind",-150)))
    else:
        lit = formula("""
float band = saturate((dot(normalize(n), normalize(direction)) + settings.x) / max(.001, 2*(1-settings.y)) + .5);
float3 albedo = tex * tint;
float3 fill = lerp(float3(.79,.78,.87), 1., saturate(n.z*.5+.5));
float3 c = lerp(shadowTex * shade, albedo, band) * float3(1.,.956,.905) * settings.z
 + albedo * fill * .43 + glowTex * glow;
float grazing=abs(dot(normalize(n),normalize(viewDir)));
float silhouette=1.-smoothstep(.065,.15,grazing);
return lerp(c, edge * tex, silhouette * saturate(edgeWidth/.08));
""", 0, dict(n=(node("PixelNormalWS", -900,-480),""),
         viewDir=(node("CameraVectorWS",-1020,-700),""), edge=param("Edge",650),
             edgeWidth=(node("ScalarParameter",-960,800,parameter_name="Width"),""), direction=param("Direction",-320), settings=param("Settings",-150),
         tex=(base,"RGB"), tint=param("Tint",40),
         shadowTex=(sample("ShadeMap",360),"RGB"), shade=param("Shade",240),
         glowTex=(sample("GlowMap",730),"RGB"), glow=param("Glow",440)))
    output(lit, "EMISSIVE_COLOR")
    lib.recompile_material(mat)
    u.EditorAssetLibrary.save_loaded_asset(mat)
    return mat


def studio_mesh(folder, original, light, retro):
    import math
    mesh = u.EditorAssetLibrary.duplicate_loaded_asset(original, folder + "/SK_Studio")
    if not mesh:
        raise RuntimeError("Could not create studio mesh")
    slots = list(mesh.get_editor_property("materials"))
    a, e = map(math.radians, [light["azimuth"], light["elevation"]])
    direction = u.LinearColor(math.cos(a)*math.cos(e), math.sin(a)*math.cos(e), math.sin(e), 1)
    if retro:
        a, e = map(math.radians, [light["azimuth"] - 31, light["elevation"] - 41])
        z = .68*math.cos(e) - .91*math.sin(e)
        direction = u.LinearColor(-.72*math.cos(a)+z*math.sin(a), .91*math.cos(e)+.68*math.sin(e),
                                  z*math.cos(a)+.72*math.sin(a), 1)
    masters = {}
    for j, slot in enumerate(slots):
        src = slot.get_editor_property("material_interface")
        if "MToon" not in src.get_editor_property("parent").get_name():
            continue
        def scalar(key):
            return lib.get_material_instance_scalar_parameter_value(src, "mtoon_" + key)
        def color(key):
            return lib.get_material_instance_vector_parameter_value(src, "mtoon_" + key)
        def tex(key):
            return lib.get_material_instance_texture_parameter_value(src, key)
        blend = "Translucent" in src.get_editor_property("parent").get_name()
        mode = "Blend" if blend else "Toon"
        if mode not in masters:
            masters[mode] = studio_master(folder, mode, retro)
        instance = u.AssetToolsHelpers.get_asset_tools().create_asset(
            "MI_" + mode + "_" + str(j), folder, u.MaterialInstanceConstant, u.MaterialInstanceConstantFactoryNew())
        lib.set_material_instance_parent(instance, masters[mode])
        if retro:
            name = src.get_name()
            facet, group = (.97, 0)
            if "Mazat" in name or "Rose" in name:
                group = 5
            elif "Eye" in name or "FaceBrow" in name:
                facet, group = .2, 4 if "EyeIris" in name else 3
            elif "_SKIN" in name:
                facet, group = .78, 1
            elif "_Hair" in name:
                facet, group = .86, 2
            lib.set_material_instance_vector_parameter_value(
                instance, "Kind", u.LinearColor(facet, group, light["intensity"]/100, 1))
        base = tex("gltf_tex_diffuse")
        if base:
            lib.set_material_instance_texture_parameter_value(instance, "BaseMap", base)
        settings = u.LinearColor(scalar("ShadeShift"), scalar("ShadeToony"), .589 * light["intensity"]/100, 1)
        for k,v in dict(Tint=color("Color"), Shade=color("ShadeColor"), Glow=color("EmissionColor"),
                        Settings=settings, Direction=direction).items():
            lib.set_material_instance_vector_parameter_value(instance, k, v)
        for k,v in dict(ShadeMap=tex("mtoon_tex_Shade") or base, GlowMap=tex("mtoon_tex_Emissive")).items():
            if v:
                lib.set_material_instance_texture_parameter_value(instance, k, v)
        lib.set_material_instance_vector_parameter_value(instance, "Edge", color("OutlineColor"))
        lib.set_material_instance_scalar_parameter_value(instance, "Width", scalar("OutlineWidth"))
        slot.set_editor_property("material_interface", instance)
        slots[j] = slot
        lib.update_material_instance(instance)
    mesh.modify()
    mesh.set_editor_property("materials", slots)
    u.EditorAssetLibrary.save_loaded_asset(mesh, only_if_is_dirty=False)
    if not u.EditorAssetLibrary.save_directory(folder, only_if_is_dirty=False, recursive=True):
        raise RuntimeError("Cannot save studio mesh")
    return mesh



def preview(folder, mesh, light):
    levels = u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors = u.get_editor_subsystem(u.EditorActorSubsystem)
    if not levels.new_level(folder + "/MazatPreview"):
        raise RuntimeError("Cannot create preview in " + folder)
    def spawn(kind, x, z, pitch, yaw):
        return actors.spawn_actor_from_class(kind, u.Vector(x, 0, z), u.Rotator(0, pitch, yaw))
    actor = spawn(u.SkeletalMeshActor, 0, 0, 0, -90)
    actor.get_component_by_class(u.SkeletalMeshComponent).set_skeletal_mesh_asset(mesh)
    origin, extents = actor.get_actor_bounds(False)
    height = origin.z + extents.z
    key = spawn(u.DirectionalLight, 0, 300, -light["elevation"], 180 - light["azimuth"])
    key.get_component_by_class(u.DirectionalLightComponent).set_intensity(10 * light["intensity"] / 100)
    fill = spawn(u.DirectionalLight, 0, 320, 8, -145)
    fill.get_component_by_class(u.DirectionalLightComponent).set_intensity(5)
    # A neutral, unlit backdrop keeps the preview independent of the game's sky.
    backdrop = spawn(u.StaticMeshActor, -height, height * .67, 0, 0)
    plane = backdrop.get_component_by_class(u.StaticMeshComponent)
    plane.set_static_mesh(u.load_asset("/Engine/BasicShapes/Cube"))
    plane.set_editor_property("cast_shadow", False)
    backdrop.set_actor_scale3d(u.Vector(.01, height * .025, height * .025))
    tools = u.AssetToolsHelpers.get_asset_tools()
    mat = tools.create_asset("PreviewBackground", folder, u.Material, u.MaterialFactoryNew())
    mat.set_editor_property("shading_model", u.MaterialShadingModel.MSM_UNLIT)
    lib = u.MaterialEditingLibrary
    color = lib.create_material_expression(mat, u.MaterialExpressionConstant3Vector, -200, 0)
    color.set_editor_property("constant", u.LinearColor(.235, .298, .435, 1.))
    lib.connect_material_property(color, "", u.MaterialProperty.MP_EMISSIVE_COLOR)
    lib.recompile_material(mat)
    plane.set_material(0, mat)
    u.EditorAssetLibrary.save_loaded_asset(mat)
    camera = spawn(u.CameraActor, height * 1.53, height * .67, 0, 180)
    cam = camera.get_component_by_class(u.CameraComponent)
    cam.set_editor_property("aspect_ratio", 768 / 896)
    cam.set_editor_property("constrain_aspect_ratio", True)
    cam.set_editor_property("field_of_view", 23.26)
    pp = cam.get_editor_property("post_process_settings")
    for key, value in dict(vignette_intensity=0., bloom_intensity=0., tone_curve_amount=0., blue_correction=0., expand_gamut=0., auto_exposure_bias=0.).items():
        pp.set_editor_property("override_" + key, True)
        pp.set_editor_property(key, value)
    cam.set_editor_property("post_process_settings", pp)
    if not levels.save_current_level():
        raise RuntimeError("Cannot save preview in " + folder)


for entry in models:
    name = entry["id"]
    folder = "/Game/Mazat/" + name
    if os.environ["MAZAT_PHASE"] == "import":
        # The asset list retains its destination package. Use the actual saved name.
        actor = u.VrmImporterBPFunctionLibrary.import_vrm_file_with_options(
            str(kit / "models" / (name + ".vrm")), folder + "/VA_" + name + "_VrmAssetList", opts)
        if not actor or not u.EditorAssetLibrary.save_directory(folder, only_if_is_dirty=False, recursive=True):
            raise RuntimeError("Could not save " + folder)
    else:
        actor = u.load_asset(folder + "/VA_" + name + "_VrmAssetList")
    mesh = actor.get_editor_property("skeletal_mesh")
    parents = [m.get_editor_property("parent").get_name() for m in actor.get_editor_property("materials")]
    if not mesh.get_editor_property("skeleton") or not mesh.get_editor_property("post_process_anim_blueprint"):
        raise RuntimeError("Missing rig or post-process blueprint for " + name)
    if not parents or not any("MToon" in p and "Lit" in p for p in parents):
        raise RuntimeError("Missing lit toon materials for " + name)
    if os.environ["MAZAT_PHASE"] == "import":
        preview(folder, studio_mesh(folder + "/Studio", mesh, entry["light"], entry.get("style") == "PS2"), entry["light"])
    else:
        levels = u.get_editor_subsystem(u.LevelEditorSubsystem)
        studio = u.load_asset(folder + "/Studio/SK_Studio")
        if not studio or studio.get_editor_property("skeleton") != mesh.get_editor_property("skeleton"):
            raise RuntimeError("Missing studio rig")
        if not any("/Studio/MI_" in m.get_editor_property("material_interface").get_path_name()
                   for m in studio.get_editor_property("materials")):
            raise RuntimeError("Studio materials missing")
        if not levels.load_level(folder + "/MazatPreview"):
            raise RuntimeError("Missing preview map for " + name)
        actors = u.get_editor_subsystem(u.EditorActorSubsystem).get_all_level_actors()
        if not any(isinstance(a, u.CameraActor) for a in actors) or not any(
                isinstance(a, u.SkeletalMeshActor) for a in actors):
            raise RuntimeError("Incomplete preview for " + name)
    u.log("MAZAT OK " + name + " " + mesh.get_path_name() + " " + str(sorted(set(parents))))
