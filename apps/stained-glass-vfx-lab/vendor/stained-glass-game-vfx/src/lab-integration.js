// Cool-tech lab: per-effect visibility after each beats() tick. Does not replace upstream VFX logic.

export const LAB = {
  glass: true,
  shards: true,
  spikes: true,
  dustShafts: true,
  bloom: true,
  muted: false,
};

export function applyLabEffects(ctx) {
  const { windows, shards, spikes, motes, fxDust, shafts, sword, smear, crescent, fxBursts, fxFlash, shock } =
    ctx.sceneRefs;

  if (!LAB.glass) {
    if (windows) {
      windows.glassL.visible = false;
      windows.glassR.visible = false;
      windows.roseMesh.visible = false;
    }
    if (ctx.swordWasOn && sword?.group) sword.group.visible = false;
    if (smear?.mesh) smear.mesh.visible = false;
    if (crescent?.group) crescent.group.visible = false;
    if (crescent?.edge) crescent.edge.visible = false;
  }
  if (!LAB.shards && shards) shards.mesh.visible = false;
  if (!LAB.spikes && spikes?.meshes) {
    for (const m of spikes.meshes) m.visible = false;
  }
  if (!LAB.dustShafts) {
    if (motes) motes.mesh.visible = false;
    if (fxDust) fxDust.mesh.visible = false;
    if (shafts?.U?.power) shafts.U.power.value = 0;
    if (fxBursts?.U?.power) fxBursts.U.power.value = 0;
    if (fxFlash?.U?.power) fxFlash.U.power.value = 0;
    if (shock?.meshes) shock.meshes.forEach((m) => { m.visible = false; });
  }
  if (ctx.uBloomOn) ctx.uBloomOn.value = LAB.bloom ? 1 : 0;
  if (LAB.muted && ctx.audio?.on) ctx.audio.disable();
}