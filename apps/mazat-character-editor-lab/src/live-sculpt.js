import { resculpt, bindMatrices, pivots } from "./sculpt.js";
import { stream } from "./fit.js";

// Keep the editor's export model and the loaded Three.js attributes in sync.
// When a loader changes the mapping, fall back to the normal worker rebuild.
export function liveSculpt(gltf, model, source) {
  const { doc } = model,
    vrm = gltf.userData.vrm;
  const body = doc.nodes.find((n) => n.name === "Body");
  const parts = doc.meshes[body.mesh].primitives;
  const geometry = new Map(),
    skeletons = new Map();
  vrm.scene.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    const link = gltf.parser.associations.get(mesh);
    if (link?.meshes === body.mesh && parts[link.primitives])
      geometry.set(mesh.geometry, parts[link.primitives].attributes);
    const skin = doc.nodes.find(
      (n) => n.mesh === link?.meshes && n.skin != null,
    )?.skin;
    if (skin != null) skeletons.set(mesh.skeleton, doc.skins[skin]);
  });
  if (geometry.size !== parts.length || !skeletons.size) return;
  for (const [skel, skin] of skeletons)
    if (skel.boneInverses.length !== skin.joints.length) return;
  return (bodyType, settings) => {
    resculpt(model, source, bodyType, settings);
    for (const [g, a] of geometry) {
      const { position, normal } = g.attributes;
      position.array.set(stream(model, a.POSITION));
      normal.array.set(stream(model, a.NORMAL));
      position.needsUpdate = normal.needsUpdate = true;
      g.computeBoundingBox();
      g.computeBoundingSphere();
    }
    for (const k of pivots) {
      const bone = doc.extensions.VRMC_vrm.humanoid.humanBones[k];
      vrm.humanoid
        .getRawBoneNode(k)
        .position.fromArray(doc.nodes[bone.node].translation);
    }
    for (const [skel, skin] of skeletons) {
      const data = bindMatrices(model, skin);
      skel.boneInverses.forEach((m, i) => m.fromArray(data, i * 16));
    }
    vrm.scene.updateMatrixWorld(true);
    return true;
  };
}
