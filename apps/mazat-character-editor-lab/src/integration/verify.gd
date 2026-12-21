extends SceneTree

# Instance the imported resource so the saved preview keeps its link on reimport.
func preview(id: String, actor: Node3D, light: Dictionary) -> bool:
	var file := "res://Mazat/" + id + "_Preview.tscn"
	if FileAccess.file_exists(file):
		return true
	var stage := Node3D.new()
	stage.name = "MazatPreview"
	var camera := Camera3D.new()
	camera.name = "Portrait"
	var key := DirectionalLight3D.new()
	key.name = "Key"
	for node in [actor, camera, key]:
		stage.add_child(node)
		node.owner = stage
	var height := 0.0
	for mesh in actor.find_children("*", "MeshInstance3D", true, false):
		var transform_in_stage: Transform3D = mesh.transform
		var parent = mesh.get_parent()
		while parent != stage:
			if parent is Node3D:
				transform_in_stage = parent.transform * transform_in_stage
			parent = parent.get_parent()
		height = max(height, (transform_in_stage * mesh.get_aabb()).end.y)
	key.rotation_degrees = Vector3(-light.elevation, light.azimuth, 0)
	key.light_energy = light.intensity / 100.0
	key.light_color = Color("#fffaf4")
	camera.position = Vector3(0, height * 0.67, height * 1.53)
	camera.fov = 27
	camera.environment = Environment.new()
	camera.environment.background_mode = Environment.BG_COLOR
	camera.environment.background_color = Color("#8594b0")
	camera.environment.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	camera.environment.ambient_light_color = Color.WHITE
	camera.environment.ambient_light_energy = 0.65
	var packed := PackedScene.new()
	var ok := packed.pack(stage) == OK and ResourceSaver.save(packed, file) == OK
	stage.remove_child(actor)
	stage.free()
	return ok

func _initialize():
	var failed = false
	var manifest = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("MAZAT_KIT").path_join("manifest.json")))
	for model in manifest.models:
		var id: String = model.id
		var scene = load("res://Mazat/" + id + ".vrm")
		if not scene:
			failed = true
			continue
		var actor = scene.instantiate()
		var count := 0
		var toon := 0
		var player = actor.find_child("AnimationPlayer", true, false)
		for mesh in actor.find_children("*", "MeshInstance3D", true, false):
			for i in mesh.mesh.get_surface_count():
				var mat = mesh.get_active_material(i)
				count += 1
				if mat is ShaderMaterial and mat.shader and "MToon" in mat.shader.resource_path:
					toon += 1
		var blink = player and player.has_animation("blink")
		if not actor.get("vrm_meta") or actor.find_children("*", "Skeleton3D", true, false).is_empty() or not toon or (model.blink and not blink) or not preview(id, actor, model.light):
			failed = true
		else:
			print("MAZAT OK ", id, " MToon ", toon, "/", count, " blink ", blink)
		actor.free()
	quit(1 if failed else 0)
