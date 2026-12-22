@tool
extends EditorPlugin

# Supply defaults to the importer in memory only. Never re-save the source VRM.
class MazatDefaults extends GLTFDocumentExtension:
	func _import_preflight(state: GLTFState, extensions: PackedStringArray) -> Error:
		if not extensions.has("VRMC_vrm") or not state.json.get("extensions", {}).has("VRMC_vrm"):
			return ERR_SKIP
		state.set_additional_data(&"vrm/already_processed", null)
		var meta: Dictionary = state.json.extensions.VRMC_vrm.get("meta", {})
		if not meta.has("modification"):
			meta["modification"] = "prohibited"
		return OK

var defaults := MazatDefaults.new()

func _enter_tree() -> void:
	GLTFDocument.register_gltf_document_extension(defaults, true)

func _exit_tree() -> void:
	GLTFDocument.unregister_gltf_document_extension(defaults)
