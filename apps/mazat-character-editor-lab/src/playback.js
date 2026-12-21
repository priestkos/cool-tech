import { t } from "./i18n.js";
import { Quaternion } from "three";
import { still } from "./motion.js";
const maleIdle = "studio-243"; // Change wait m
const automatic = ["relaxed", "happy", "surprised", "sad", "angry"];
const catalog = globalThis.document?.documentElement?.matches("[data-import-only]")
  ? Promise.resolve([])
  : fetch("./library/motion/index.json")
      .then((r) => r.json())
      .catch(() => []);
const q = new Quaternion(),
  neutral = new Quaternion();
export function playback() {
  let model,
    clip,
    track = [],
    morphs = [],
    rest,
    compact = false,
    paused = false,
    tPose = false,
    seq = 0,
    selected,
    face,
    blink,
    time = 0,
    elapsed = 0,
    next = 4,
    activeMorph;
  function resetPose() {
    if (!model) return;
    model.humanoid.resetNormalizedPose();
    model.expressionManager?.resetValues();
    clearMorph();
    for (const side of ["left", "right"]) {
      const arm = model.humanoid.getNormalizedBoneNode(side + "UpperArm");
      if (arm) arm.rotation.z = tPose ? 0 : (side === "left" ? -1 : 1) * 0.86;
    }
    model.humanoid.update();
    model.expressionManager?.update();
    model.scene.updateMatrixWorld(true);
    model.springBoneManager?.reset();
  }
  function clearMorph() {
    if (activeMorph)
      for (const [obj, i] of activeMorph) obj.morphTargetInfluences[i] = 0;
    activeMorph = null;
  }
  function bind() {
    track =
      clip?.bones.map((k) => model?.humanoid.getNormalizedBoneNode(k)) || [];
  }
  async function load(id) {
    const token = ++seq;
    selected = id;
    const entry = (await catalog).find((x) => x.id === id);
    if (token !== seq) return;
    if (!entry) return id === maleIdle ? load("kawaii-idle-01") : undefined;
    try {
      const r = await fetch("./library/motion/" + entry.id + ".bin");
      if (!r.ok) throw Error("Missing motion file");
      const data = new Float32Array(await r.arrayBuffer());
      if (token !== seq) return;
      if (
        data.length !==
        entry.frames * (entry.bones.length + Number(entry.offset)) * 4
      )
        throw Error("Invalid motion");
      clip = { ...entry, data };
      time = 0;
      bind();
      resetPose();
    } catch (e) {
      console.warn(e);
      if (token === seq) clip = null;
    }
  }
  function setModel(value, chibi = false) {
    compact = chibi;
    model = value;
    morphs = new Map();
    activeMorph = null;
    if (!model) {
      track = [];
      return;
    }
    model.scene.traverse((o) => {
      for (const [name, i] of Object.entries(o.morphTargetDictionary || {})) {
        if (!name.startsWith("Fcl_")) continue;
        if (!morphs.has(name)) morphs.set(name, []);
        morphs.get(name).push([o, i]);
      }
    });
    rest = model.humanoid.getNormalizedBoneNode("hips")?.position.clone();
    bind();
    resetPose();
  }
  function frame(dt) {
    if (!model || paused || tPose) return;
    time += dt;
    elapsed += dt;
    if (clip) {
      const stride = (track.length + Number(clip.offset)) * 4;
      const f = clip.duration
        ? ((time % clip.duration) / clip.duration) * (clip.frames - 1)
        : 0;
      const a = Math.floor(f) * stride,
        b = Math.min(a + stride, clip.data.length - stride),
        u = f % 1;
      for (let i = 0; i < track.length; i++) {
        const joint = track[i];
        if (joint) {
          joint.quaternion
            .fromArray(clip.data, a + i * 4)
            .slerp(q.fromArray(clip.data, b + i * 4), u);
          // The default crossed stance closes the gap between oversized shoes.
          // Ease back to parallel legs and leave the sleeves a little clearance.
          if (compact && clip.id === "kawaii-idle-01") {
            const bone = clip.bones[i];
            const side = bone.startsWith("left") ? 1 : -1;
            if (/Leg$|Foot$|Toes$/.test(bone))
              joint.quaternion.slerp(neutral, 0.67);
            if (bone.endsWith("UpperArm")) joint.rotation.z += side * 0.104;
            if (bone.endsWith("Hand")) joint.rotateX(-0.38);
          }
        }
      }
      if (clip.offset && rest && clip.bones[0] === "hips") {
        const j = track.length * 4 + 1;
        track[0].position.y =
          rest.y +
          (compact ? 0.68 : 1) *
            (clip.data[a + j] * (1 - u) + clip.data[b + j] * u);
      }
    }
    const ex = model.expressionManager;
    clearMorph();
    if (ex) {
      ex.resetValues();
      const phase = elapsed % 30;
      const available = automatic.filter((k) => ex.getExpression(k));
      if (face === "auto" && available.length && elapsed >= 30 && phase < 3) {
        const weight = Math.min(1, phase / 0.45, (3 - phase) / 0.55);
        ex.setValue(
          available[(Math.floor(elapsed / 30) - 1) % available.length],
          weight,
        );
      } else if (face !== "auto" && ex.getExpression(face))
        ex.setValue(face, 1);
      if (elapsed > next + 0.21) next = elapsed + 3 + Math.random() * 3;
      if (
        blink &&
        elapsed > next &&
        !/blink|EYE_Close/.test(face) &&
        ex.getExpression("blink")
      )
        ex.setValue("blink", Math.sin((Math.PI * (elapsed - next)) / 0.21));
    }
    model.update(Math.min(dt, 0.05));
    if (morphs.has(face)) {
      activeMorph = morphs.get(face);
      for (const [o, i] of activeMorph) o.morphTargetInfluences[i] = 1;
    }
  }
  function reset(body) {
    elapsed = 0;
    next = 3.6;
    face = "auto";
    blink = true;
    paused = still();
    tPose = false;
    clip = null;
    resetPose();
    load(body === "Male" ? maleIdle : "kawaii-idle-01");
  }
  function panel(el, sync) {
    el.replaceChildren();
    function resume() {
      paused = tPose = false;
      sync();
    }
    function select(label, items, current, choose) {
      const h = document.createElement("h3");
      h.textContent = t(label);
      const s = document.createElement("select");
      s.className = "material";
      s.setAttribute("aria-label", t(label));
      const groups = new Map();
      for (const [id, text, group] of items) {
        let root = s;
        if (group) {
          if (!groups.has(group)) {
            const g = document.createElement("optgroup");
            g.label = group;
            groups.set(group, g);
            s.append(g);
          }
          root = groups.get(group);
        }
        root.append(new Option(t(text), id));
      }
      s.value = current;
      s.onchange = () => {
        choose(s.value);
        resume();
      };
      el.append(h, s);
    }
    catalog.then((rows) => {
      if (!h.isConnected) return;
      const names = new Map();
      const motions = rows.map((x) => {
        const name = x.label
          .replaceAll("_", " ")
          .replace(/([a-z])([A-Z])/g, "$1 $2")
          .replace(/^./, (c) => c.toUpperCase());
        const n = (names.get(name) || 0) + 1;
        names.set(name, n);
        const group = x.id.startsWith("kawaii")
          ? "Kawaii"
          : /Hand /.test(name) && name.startsWith("L ")
            ? "Hand poses"
            : x.id.startsWith("rpg-") || /Idle|Wait|Standby|Idling/i.test(name)
              ? "Idle"
              : /spot|shot|pose/i.test(name)
                ? "Poses"
                : /walk|run|stroll/i.test(name)
                  ? "Locomotion"
                  : "Studio";
        return [x.id, name + (n > 1 ? " · " + n : ""), group];
      });
      if (motions.length) select("Animation", motions, selected, load);
      const presets = (model?.expressionManager?.expressions || []).map((e) => [
        e.expressionName,
        e.expressionName.replace(/^./, (c) => c.toUpperCase()),
        "Expressions",
      ]);
      const labels = {
        HA: "Teeth",
        ALL: "Full face",
        BRW: "Brows",
        EYE: "Eyes",
        MTH: "Mouth",
      };
      const details = [...morphs.keys()].map((k) => [
        k,
        k.split("_").slice(2).join(" "),
        labels[k.split("_")[1]] || "Other",
      ]);
      select(
        "Expression",
        [["auto", "Automatic · every 30s"], ...presets, ...details],
        face,
        (v) => (face = v),
      );
      const toggle = document.createElement("label");
      toggle.className = "range";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.checked = blink;
      input.onchange = () => {
        blink = input.checked;
        resume();
      };
      toggle.append(t("Blink"), input);
      el.append(toggle);
    });
    const h = document.createElement("p");
    h.textContent = t("Preview only");
    el.append(h);
  }
  return {
    setModel,
    frame,
    panel,
    reset,
    paused: () => paused || tPose,
    tpose: () => tPose,
    toggle() {
      paused = !(paused || tPose);
      tPose = false;
      resetPose();
    },
    pose() {
      tPose = !tPose;
      resetPose();
      return tPose;
    },
  };
}
