import { traits, enabled, earDefaults } from "./traits.js";
import {
  builds,
  buildLabel,
  usesSculpt,
  bodyKeys,
  sculptGroups,
  sculptLabels,
  physiques,
  sculptSettings,
} from "./physiques.js";
import { bald, defaultScalp, hairRack, hairColors } from "./hair.js";
import { t } from "./i18n.js";
import {
  tintAll,
  channelNames,
  rackEntries,
  finishes,
  cutName,
  dyeOptions,
  garmentName,
  materialTitle,
  activeMaterials,
  fabrics,
} from "./wardrobe.js";
import { shadingFor, presets, ranges, shadowColors } from "./shading.js";
import { selectPiece, clothes, styles } from "./pieces.js";
import {
  cast,
  features,
  findModel,
  brows,
  irises,
  naturalLip,
  fantasyTones,
  skinFor,
} from "./catalog.js";
const eyeTones = [
  "#3f2922",
  "#7c4731",
  "#c67e24",
  "#e1b445",
  "#76b783",
  "#2ea8ab",
  "#629eee",
  "#535ad0",
  "#9858cf",
  "#f06596",
  "#ce3f48",
  "#a0acbe",
];
export const groups = {
  Face: [
    "eyeSize",
    "spacing",
    "tilt",
    "browHeight",
    "browAngle",
    "jaw",
    "chin",
    "nose",
    "mouth",
  ],
  Hair: ["hairLength", "hairVolume"],
  Body: bodyKeys,
  Clothes: [],
};
export function resetSection(p, initial, tab) {
  if (tab === "Shading") {
    if (initial.shading) p.shading = structuredClone(initial.shading);
    else delete p.shading;
    return;
  }
  const keys = {
    Face: [
      "ears",
      "earColors",
      "facePaint",
      "facialHair",
      "iris",
      "eyeColor",
      "lip",
      "brow",
      "browColor",
    ],
    Hair: ["style", "hair", "locks"],
    Body: ["tone", "build"],
    Clothes: ["earrings", "toenails", "outfit", "wear", "textures", "tints"],
  };
  for (const k of keys[tab])
    if (initial[k] === undefined) delete p[k];
    else p[k] = structuredClone(initial[k]);
  if (tab === "Clothes") {
    if (initial.nipples) p.nipples = true;
    else delete p.nipples;
  }
  for (const k of groups[tab]) delete p.values[k];
  if (tab === "Body") {
    if (initial.sculpt) p.sculpt = structuredClone(initial.sculpt);
    else delete p.sculpt;
    if (usesSculpt(initial.build))
      for (const key of bodyKeys)
        if (Object.hasOwn(initial.values, key))
          p.values[key] = initial.values[key];
  }
}
function node(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text) el.textContent = t(text);
  return el;
}
export function panel(root, tab, p, lib, parts, change, upload) {
  const scroll = root.scrollTop;
  const lastRack = root.querySelector(".rack");
  const oldScroll = lastRack?.scrollTop;
  root.replaceChildren();
  function heading(label, detail) {
    const el = node("h3", "", label);
    if (detail) el.append(node("small", "", detail));
    root.append(el);
  }
  function options(list, active, choose, cls = "swatches", parent = root) {
    const grid = node("div", cls);
    for (const { label, value, color, img, background } of list) {
      const btn = node("button", "option");
      btn.setAttribute("aria-label", t(label));
      btn.title = t(label);
      btn.setAttribute("aria-pressed", active === value);
      if (color) btn.style.setProperty("--color", color);
      if (img) {
        const image = node("img", "");
        image.alt = "";
        image.loading = "lazy";
        image.src = "./library/" + img;
        btn.append(image);
        if (background) image.style.backgroundColor = background;
      }
      if (cls === "looks" || cls === "trait-grid" || (!img && !color))
        btn.append(node("span", "", label));
      btn.onclick = () => choose(value);
      grid.append(btn);
    }
    parent.append(grid);
  }
  function sliders(keys, sculpt) {
    const labels = sculpt ? sculptLabels : features;
    for (const k of keys) {
      const label = node("label", "range", labels[k]),
        output = node("output", "");
      const input = node("input", "");
      input.type = "range";
      input.min = -100;
      input.max = 100;
      input.value = (sculpt?.values ?? p.values)[k] || 0;
      input.setAttribute("aria-label", t(labels[k]));
      const update = () => {
        output.textContent = input.value;
        input.style.setProperty("--pct", 50 + Number(input.value) / 2 + "%");
      };
      update();
      input.oninput = () => {
        update();
        change(
          (q) => {
            if (sculpt) {
              q.sculpt ??= { preset: sculpt.preset };
              q.sculpt.values ??= {};
              q.sculpt.values[k] = Number(input.value);
            } else q.values[k] = Number(input.value);
          },
          sculpt ? "sculpt." + k : k,
        );
      };
      input.ondblclick = () =>
        change(
          (q) => (sculpt ? delete q.sculpt?.values?.[k] : delete q.values[k]),
          sculpt ? "sculpt.preset" : null,
        );
      label.append(output, input);
      root.append(label);
    }
  }
  const set = (k) => (value) => change((q) => (q[k] = value));
  const colors = (list) =>
    list.map((color) => ({ value: color, color, label: color }));
  const stock = findModel(p.base);
  function colorPicker(label, hexLabel, tint, applyTint, base) {
    const swatches = Object.entries(fabrics).map(([label, color]) => ({
      label,
      color,
      value: color,
    }));
    // Each column is a hue family, dark to light.
    const rows = swatches.splice(0);
    for (let i = 0; i < rows.length; i++)
      swatches.push(rows[(i % 9) * 7 + Math.floor(i / 9)]);
    heading(
      label,
      swatches.find((x) => x.color === tint)?.label ?? tint ?? "Base",
    );
    options(
      [{ label: "Base", value: undefined }, ...swatches],
      tint,
      applyTint,
      "swatches fabric-colors",
    );
    root.lastElementChild.firstElementChild.after(
      hexInput(hexLabel, tint ?? base, applyTint),
    );
  }
  function hexInput(hexLabel, tint, applyTint) {
    const hex = node("input", "fabric-hex");
    hex.type = "text";
    hex.maxLength = 7;
    hex.placeholder = "#RRGGBB";
    hex.spellcheck = false;
    hex.setAttribute("aria-label", t(hexLabel));
    hex.value = tint ?? "";
    hex.oninput = () => {
      hex.setCustomValidity("");
    };
    hex.onchange = () => {
      const color = hex.value.trim().replace(/^#/, "");
      if (!color) applyTint();
      else if (/^[\da-f]{6}$/i.test(color))
        applyTint("#" + color.toLowerCase());
      else {
        hex.setCustomValidity(t("Enter six hex digits, like #3F6092."));
        hex.reportValidity();
      }
    };
    hex.onkeydown = (e) => {
      if (e.key === "Enter") hex.blur();
    };
    return hex;
  }
  function browPalette() {
    const hair = lib.hair.find((h) => h.label === p.hair);
    const active = p.browColor || "";
    const tint = active === "hair" ? hair?.color : active;
    const choose = (value = "") => set("browColor")(value);
    const swatches = hairColors(lib.hair).map(({ label, color }) => ({
      label, color, value: color,
    }));
    const modes = [{ label: "Base", value: "" }];
    if (hair) modes.push({ label: "Match hair", value: "hair" });
    heading(
      "Eyebrow color",
      swatches.find((x) => x.value === tint)?.label || tint || "Base",
    );
    options(
      [...modes, ...swatches],
      active,
      choose,
      "swatches hair-colors brow-colors",
    );
    root.lastElementChild.children[modes.length - 1].after(
      hexInput("Custom eyebrow hex color", tint, choose),
    );
  }
  function earPalette() {
    const channels = Object.keys(earDefaults);
    const active = root.dataset.earChannel || channels[0];
    const strip = node("div", "dye-tabs");
    for (const [index, key] of channels.entries()) {
      const button = node("button", "", channelNames[index]);
      button.style.setProperty(
        "--sample",
        p.earColors?.[key] ?? earDefaults[key],
      );
      button.setAttribute("aria-pressed", String(active === key));
      button.onclick = () => {
        root.dataset.earChannel = key;
        panel(root, tab, p, lib, parts, change, upload);
      };
      strip.append(button);
    }
    root.append(strip);
    colorPicker(
      "Ear color",
      "Custom ear hex color",
      p.earColors?.[active],
      (value) =>
        change((q) => {
          if (value && value !== earDefaults[active])
            (q.earColors ??= {})[active] = value;
          else if (q.earColors) {
            delete q.earColors[active];
            if (!Object.keys(q.earColors).length) delete q.earColors;
          }
        }),
      earDefaults[active],
    );
  }
  function traitPicker(key) {
    const labels = { none: "None", ...traits[key] };
    options(
      Object.entries(labels).map(([value, label]) => ({
        label,
        value,
        img:
          lib.traitPreviews && value !== "none"
            ? "pieces/" + key + "-" + value + ".webp"
            : null,
      })),
      p[key] || "none",
      (value) =>
        change((q) => {
          if (value === "none") delete q[key];
          else q[key] = value;
        }),
      "trait-grid",
    );
  }
  function rack(hair) {
    const tabs = hair ? styles : { ...clothes, Earrings: "Earrings" },
      field = hair ? "locks" : "wear",
      defaultSlot = hair ? "AllHair" : "Tops";
    const shaved = hair && p.locks?.AllHair === bald;
    const slot = shaved && root.dataset[field] === "Base"
      ? defaultSlot : root.dataset[field] || defaultSlot;
    root.dataset[field] = slot;
    const chosen = p[field] || {};
    const row = node("div", "slot-tabs");
    const order = Object.entries(tabs).filter(([key]) => key !== "Onepiece");
    if (!hair) order.push(["Onepiece", tabs.Onepiece]);
    for (const [key, label] of order) {
      if (shaved && key === "Base") continue;
      if (
        key !== "Earrings" &&
        key !== defaultSlot &&
        !lib.pieces?.some((x) => x.slot === key)
      )
        continue;
      const b = node(
        "button",
        chosen[key] || (key === "Earrings" && enabled(p.earrings))
          ? "filled"
          : "",
        label,
      );
      b.setAttribute("aria-pressed", slot === key);
      b.onclick = () => {
        delete root.dataset.material;
        root.dataset[field] = key;
        root.scrollTop = 0;
        panel(root, tab, p, lib, parts, change, upload);
      };
      row.append(b);
    }
    root.append(row);
    if (slot === "Earrings") {
      heading("Earrings");
      traitPicker("earrings");
      return;
    }
    if (slot === "Onepiece")
      root.append(
        node(
          "p",
          "outfit-note",
          chosen.AccessoryWaist
            ? "Putting on an outfit will replace your top and bottom and remove your belt."
            : "Putting on an outfit will override your top and bottom choices.",
        ),
      );
    if (slot === "InnerTop" && p.build !== "Chibi") {
      const toggle = node("label", "skin-detail", "Nipples");
      const input = node("input", "");
      input.type = "checkbox";
      input.checked = !!p.nipples;
      input.onchange = () =>
        change((q) => {
          if (input.checked) q.nipples = true;
          else delete q.nipples;
        });
      toggle.append(input);
      root.append(toggle);
    }
    const entries = rackEntries(
      lib.pieces || [],
      slot,
      stock.body,
      chosen[slot],
    );
    let tiles = entries.map((x) => ({
      label: hair
        ? x.label
        : x.id === "InnerTop-003" && stock.body === "Male"
          ? "Ribbed tank"
          : cutName(x),
      id: x.id,
      value: x.id,
      img:
        "pieces/" +
        x.id +
        (x.id === "InnerTop-003" && stock.body === "Male" ? "-male" : "") +
        ".webp",
    }));
    // A rig supplies a hairstyle, but its bundled costume is only for
    // reopening legacy projects. The clothing rack uses fitted pieces.
    if (hair && slot === defaultSlot) {
      tiles.unshift(
        ...cast
          .filter((m) => lib.rigs?.[m.id])
          .map((m) => ({
            id: m.id,
            value: m.id,
            label: m.style,
            img: "pieces/" + m.id + ".webp",
          })),
      );
    }
    if (hair) tiles = hairRack(tiles, chosen[slot]);
    if (slot === "AllHair") tiles.unshift({ label: bald, value: bald });
    if (!hair || !["Front", "Back", "AllHair", "Base"].includes(slot)) {
      tiles.unshift({ label: "None", value: "" });
    }
    const selected =
      chosen[slot] ||
      (slot === "Base" ? defaultScalp : "") ||
      (hair && !chosen.Front && !chosen.Back && slot === defaultSlot
        ? p.style
        : "");
    heading(
      tabs[slot],
      tiles.find((x) => x.value === selected)?.label ||
        tiles.length + " options",
    );
    if (hair) {
      const groups = [...new Set(tiles.map((x) => x.group).filter(Boolean))];
      if (groups.length > 1) {
        const filter = node("select", "hair-filter");
        filter.setAttribute("aria-label", t("Style group"));
        filter.add(
          new Option(
            t("All") + " · " + tiles.filter((x) => x.value).length,
            "",
          ),
        );
        for (const group of groups)
          filter.add(
            new Option(
              t(group) + " · " + tiles.filter((x) => x.group === group).length,
              group,
            ),
          );
        filter.value =
          root.dataset.groupSlot === slot ? root.dataset.hairGroup || "" : "";
        filter.onchange = () => {
          root.dataset.groupSlot = slot;
          root.dataset.hairGroup = filter.value;
          panel(root, tab, p, lib, parts, change, upload);
        };
        if (filter.value)
          tiles = tiles.filter((x) => !x.group || x.group === filter.value);
        root.lastElementChild.replaceChild(
          filter,
          root.lastElementChild.lastElementChild,
        );
      }
    }
    options(
      tiles,
      selected,
      (value) => {
        delete root.dataset.material;
        change((q) => {
          if (hair && findModel(value)) {
            q.locks = chosen.Base ? { Base: chosen.Base } : {};
            q.style = value;
          } else if (
            value ||
            chosen[slot] ||
            (!hair && slot === "Onepiece" && !Object.keys(chosen).length)
          )
            selectPiece(q, slot, value, lib.pieces);
        });
      },
      "looks rack",
    );
    const grid = root.lastElementChild;
    if (hair) {
      grid.classList.add("hair-rack");
      grid.dataset.group =
        root.dataset.groupSlot === slot ? root.dataset.hairGroup || "" : "";
      tiles.forEach((tile, i) => {
        if (!tile.group) return;
        const button = grid.children[i];
        button.append(node("strong", "hair-caption", tile.label));
        button.title = t(tile.group) + " · " + t(tile.label);
        button.dataset.group = tile.group;
      });
    } else {
      const byId = new Map(entries.map((item) => [item.id, item]));
      tiles.forEach((tile, i) => {
        const count = finishes(
          lib.pieces || [],
          byId.get(tile.value),
          stock.body,
        ).length;
        if (count > 1) {
          const badge = node("small", "finish-count");
          badge.textContent = count;
          badge.setAttribute("aria-hidden", "true");
          grid.children[i].append(badge);
        }
      });
    }
    if (slot === "Shoes") {
      heading("Toenail polish");
      options(
        [
          { label: "None", value: "none" },
          ...colors([
            "#fff5eb",
            "#deaca2",
            "#ea6381",
            "#b91f39",
            "#630e30",
            "#c06541",
            "#dd9c38",
            "#26716a",
            "#384994",
            "#8a5099",
            "#251d27",
          ]),
        ],
        p.toenails || "none",
        (value) =>
          change((q) => {
            if (value === "none") delete q.toenails;
            else q.toenails = value;
          }),
      );
    }
    grid.dataset.slot = slot;
    if (
      lastRack?.dataset.slot === slot &&
      lastRack.dataset.group === grid.dataset.group
    )
      grid.scrollTop = oldScroll;
    else if (hair) {
      const active = grid.querySelector("[aria-pressed=true]");
      if (active && active.offsetTop > grid.clientHeight - active.offsetHeight)
        grid.scrollTop = active.offsetTop - active.offsetHeight;
    }
  }
  if (tab === "Shading") {
    const retro = p.build === "PS2" || (p.base === "import" && parts.ps2);
    const current =
      shadingFor(p) ?? (retro ? { ...presets.Anime, preset: "Anime" } : null);
    if (retro) heading("PS2 Style");
    else {
      const buttons = node("div", "shade-presets");
      for (const preset of Object.keys(presets)) {
        const b = node("button", "shade-card");
        b.dataset.preset = preset;
        b.append(node("i", "shade-orb"), node("span", "", preset));
        b.setAttribute("aria-pressed", current?.preset === preset);
        b.onclick = () =>
          change((q) => {
            // Keep the light fixed to make side-by-side style comparisons useful.
            const prev = shadingFor(q);
            q.shading = { preset };
            for (const key of ["azimuth", "elevation", "intensity"])
              if (prev && prev[key] !== presets[preset][key])
                q.shading[key] = prev[key];
          });
        buttons.append(b);
      }
      root.append(buttons);
    }
    if (!retro && p.base === "import") {
      const restore = node(
        "button",
        "quiet wide",
        current ? "Restore imported materials" : "Using imported materials",
      );
      restore.disabled = !current;
      restore.onclick = () => change((q) => delete q.shading);
      root.append(restore);
    }
    if (current || retro) {
      function row(key, scene = false) {
        const [title, min, max, suffix = "%"] = ranges[key];
        const label = node("label", "range shade-range", title);
        const n = node("output", "");
        const slider = node("input", "");
        slider.type = "range";
        slider.min = min;
        slider.max = max;
        slider.value = current[key];
        slider.setAttribute("aria-label", t(title));
        const update = () => {
          n.textContent = slider.value + suffix;
          slider.setAttribute("aria-valuetext", n.textContent);
          slider.style.setProperty(
            "--pct",
            (100 * (Number(slider.value) - min)) / (max - min) + "%",
          );
        };
        update();
        slider.oninput = () => {
          update();
          change(
            (q) => {
              (q.shading ??= { preset: "Anime" })[key] = Number(slider.value);
            },
            (scene ? "light." : "shade.") + key,
          );
        };
        slider.ondblclick = () => {
          slider.value = presets[current.preset][key];
          slider.oninput();
        };
        label.append(n, slider);
        root.append(label);
      }
      if (!retro) {
        heading("Shadow intensity");
        for (const key of ["skin", "hair", "clothing"]) row(key);
        if (current.preset !== "Manga") {
          heading(
            "Shadow color",
            Object.keys(shadowColors).find(
              (k) => shadowColors[k] === current.color,
            ) ?? current.color,
          );
          options(
            Object.entries(shadowColors).map(([label, color]) => ({
              label,
              color,
              value: color,
            })),
            current.color,
            (color) =>
              change((q) => {
                (q.shading ??= { preset: "Anime" }).color = color;
              }),
            "swatches shade-colors",
          );
          row("warmth");
        }
        row("threshold");
        row("outline");
      }
      heading("Scene light", "Preview only");
      for (const key of ["azimuth", "elevation", "intensity"]) row(key, true);
    }
  } else if (tab === "Face" && parts.face) {
    if (stock && !lib.importOnly) {
      const section = root.dataset.detail || "features",
        tabs = node("div", "slot-tabs");
      for (const [key, label] of Object.entries({
        features: "Features",
        ears: "Ears",
        facePaint: "Face paint",
        facialHair: "Facial hair",
      })) {
        const b = node("button", enabled(p[key]) ? "filled" : "", label);
        b.setAttribute("aria-pressed", section === key);
        b.onclick = () => {
          root.dataset.detail = key;
          root.scrollTop = 0;
          panel(root, tab, p, lib, parts, change, upload);
        };
        tabs.append(b);
      }
      root.append(tabs);
      if (section !== "features") {
        traitPicker(section);
        if (section === "ears" && enabled(p.ears)) earPalette();
        root.scrollTop = scroll;
        return;
      }
    }
    if (!lib.importOnly) {
      heading("Iris style", p.iris || "Original");
      options(
        [
          { label: "Base", value: "" },
          ...irises.map((name) => ({
            value: name,
            label: name,
            img: "features/iris-" + name + ".png",
          })),
        ],
        p.iris,
        set("iris"),
        "patterns irises",
      );
    }
    heading("Eye color");
    options(colors(eyeTones), p.eyeColor, set("eyeColor"));
    sliders(["eyeSize", "spacing", "tilt"]);
    heading("Eyebrows");
    if (!lib.importOnly)
      options(
        brows.map((n) => ({
          value: n,
          label: "Brow " + n,
          img: "features/brow-" + n + ".png",
        })),
        p.brow,
        set("brow"),
        "patterns",
      );
    if (parts.brows) browPalette();
    sliders(["browHeight", "browAngle"]);
    heading("Face shape");
    sliders(["jaw", "chin", "nose", "mouth"]);
    if (p.tone && stock) {
      heading("Lip color");
      options(
        [
          { label: "Base", value: "" },
          ...colors([
            naturalLip,
            "#381f22",
            "#ad474b",
            "#c57068",
            "#b63151",
            "#dc6377",
            "#ea9777",
            "#d63929",
            "#a74372",
            "#803b66",
            "#6a3054",
          ]),
        ],
        p.lip,
        set("lip"),
      );
    }
  } else if (tab === "Hair" && (stock || parts.hair)) {
    if (stock) rack(true);
    const shaved = p.locks?.AllHair === bald;
    if (!lib.importOnly && (!shaved || enabled(p.facialHair))) {
      heading("Hair color", p.hair || "Original");
      options(
        hairColors(lib.hair).map((x) => ({ ...x, value: x.label })),
        p.hair,
        set("hair"),
        "swatches hair-colors",
      );
    }
    if (parts.face && !shaved) sliders(groups.Hair);
  } else if (tab === "Body" && (parts.skin || (parts.face && parts.body))) {
    if (stock) {
      heading("Style");
      options(
        builds.map((value) => ({ value, label: buildLabel(value) })),
        p.build ?? "Hoyo-like",
        set("build"),
        "build-options",
      );
    }
    const sculptEnabled =
      stock && usesSculpt(p.build) && parts.face && parts.body;
    if (sculptEnabled) {
      const sculpt = sculptSettings(stock.body, p.sculpt);
      heading("Physique");
      const grid = node("div", "physique-grid");
      for (const preset of Object.keys(physiques[stock.body])) {
        const btn = node("button", "physique");
        btn.setAttribute("aria-pressed", preset === sculpt.preset);
        const img = node("img", "");
        img.alt = "";
        img.onerror = () => img.remove();
        img.src =
          "./library/models/sculpt-" + stock.body + "-" + preset + ".webp";
        btn.append(img, node("span", "", preset));
        btn.onclick = () =>
          change((q) => (q.sculpt = { preset }), "sculpt.preset");
        grid.append(btn);
      }
      root.append(grid);
      for (const [group, keys] of Object.entries(sculptGroups(stock.body))) {
        heading(group);
        sliders(keys, sculpt);
      }
    }
    if (parts.skin && !lib.importOnly) {
      const selected = skinFor(lib, p.tone);
      heading("Skin tone", selected?.label || "Original");
      const palette = node("select", "wide");
      palette.setAttribute("aria-label", t("Skin palette"));
      palette.add(new Option(t("Human"), "human"));
      if (lib.skins[7]) palette.add(new Option(t("Fantasy"), "fantasy"));
      palette.value = selected?.fantasy ? "fantasy" : "human";
      const tones = node("div", "tone-tiles");
      root.append(palette, tones);
      palette.onchange = () => {
        tones.replaceChildren();
        options(
          palette.value === "fantasy"
            ? fantasyTones
            : lib.skins.map((x, i) => ({ ...x, value: i + 1 })),
          p.tone,
          set("tone"),
          "swatches",
          tones,
        );
      };
      palette.onchange();
    }
    if (!sculptEnabled && parts.face && parts.body) {
      heading("Proportions");
      sliders(groups.Body);
    }
  } else if (tab === "Clothes") {
    if (stock) rack(false);
    const slot = root.dataset.wear;
    if (slot === "Earrings") return;
    const selected = stock && lib.pieces?.find((r) => r.id === p.wear?.[slot]);
    const variants = finishes(lib.pieces || [], selected, stock?.body);
    if (variants.length > 1) {
      heading("Material", garmentName(selected));
      options(
        variants.map((r) => ({
          value: r.id,
          label: garmentName(r),
          img: "pieces/" + r.id + ".webp",
        })),
        selected.id,
        (id) => {
          delete root.dataset.material;
          if (id !== selected.id)
            change((q) => selectPiece(q, slot, id, lib.pieces));
        },
        "finish-options",
      );
    }
    if (
      stock &&
      (parts.build !== p.build ||
        parts.outfit !== p.outfit ||
        parts.wear !== JSON.stringify(p.wear))
    ) {
      heading("Loading materials…");
      return;
    }
    const fitted =
      stock && (p.outfit === "none" || Object.keys(p.wear || {}).length);
    const materials = (
      stock || parts.garments.length ? parts.garments : parts.all
    ).map((m) => {
      const i = stock ? (m.originalIndex ?? m.i) : m.i;
      return {
        label: materialTitle({ ...m, i }, p.outfit),
        slot: m.fabric?.slot,
        key: (stock && m.fabric?.key) || String(i),
        index: String(i),
      };
    });
    if (fitted)
      materials.push(
        ...activeMaterials(p, lib.pieces || [])
          .filter((m) => m.layer && !materials.some((v) => v.key === m.key))
          .map((m) =>
            stock.body === "Male" && m.key === "InnerTop-003.layer"
              ? { ...m, label: "Ribbed tank" }
              : m,
          ),
      );
    if (!materials.length) return;
    const order = Object.keys(clothes);
    materials.sort((a, b) => order.indexOf(a.slot) - order.indexOf(b.slot));
    let current;
    const chooseMaterial = (key) => {
      root.dataset.material = key;
      panel(root, tab, p, lib, parts, change, upload);
    };
    if (fitted && selected?.dyes?.length) {
      const channels = dyeOptions(selected).map((d) => {
        const m = materials.find((x) => x.key === d.key);
        return { ...m, ...d, label: t(d.label) };
      });
      const targets = materials.filter((m) => m.slot === slot);
      if (channels.length > 1 && targets.length)
        channels.unshift({
          ...targets[0],
          key: "all/" + selected.id,
          label: t("All"),
          all: targets,
        });
      current =
        channels.find((m) => m.key === root.dataset.material) ?? channels[0];
      if (channels.length > 1) {
        const strip = node("div", "dye-tabs");
        for (const m of channels.slice(0, 4)) {
          const button = node("button", "", m.label);
          const base =
            selected.zone && m.key.startsWith(selected.zone.key + ".")
              ? p.tints[selected.zone.key]
              : null;
          if (m.all) button.className = "dye-all";
          button.style.setProperty(
            "--sample",
            p.tints[m.key] ?? p.tints[m.index] ?? base ?? m.color ?? "#888888",
          );
          button.setAttribute("aria-pressed", String(m === current));
          button.title =
            materials.find((x) => x.key === m.key)?.label ?? m.label;
          button.onclick = () => chooseMaterial(m.key);
          strip.append(button);
        }
        root.append(strip);
      }
      if (channels.length > 4) {
        const extra = node("select", "material surface-picker");
        extra.setAttribute("aria-label", t("Surface"));
        for (const entry of channels)
          extra.add(new Option(entry.label, entry.key));
        extra.value = current.key;
        extra.onchange = () => chooseMaterial(extra.value);
        root.append(extra);
      }
    } else {
      if (fitted && !selected) return;
      heading("Material");
      const select = node("select", "material");
      select.setAttribute("aria-label", t("Material"));
      const duplicates = new Map();
      for (const { key, label } of materials) {
        const n = (duplicates.get(label) || 0) + 1;
        duplicates.set(label, n);
        select.add(
          new Option(n === 1 ? label : label + " · Variant " + n, key),
        );
      }
      current =
        materials.find((m) => m.key === root.dataset.material) ??
        materials.find((m) => m.slot === slot) ??
        materials[0];
      select.value = current.key;
      select.onchange = () => chooseMaterial(select.value);
      root.append(select);
    }
    const { key: i, index } = current.all?.[0] ?? current;
    const first = p.tints[i] ?? p.tints[index];
    const tint =
      current.all &&
      (current.all.some(
        (m) => (p.tints[m.key] ?? p.tints[m.index]) !== first,
      ) ||
        selected.dyes.some(
          (d) => d.key.split(".").length > 2 && p.tints[d.key],
        ))
        ? undefined
        : first;
    const texture = p.textures[i] ?? p.textures[index];
    const applyTint = (value) =>
      change((q) => {
        if (current.all) return tintAll(q, selected, current.all, value);
        if (index) delete q.tints[index];
        if (value) q.tints[i] = value;
        else delete q.tints[i];
      });
    colorPicker("Fabric color", "Custom fabric hex color", tint, applyTint);
    if (current.all?.length > 1) return;
    const button = node(
      "button",
      "outline wide",
      texture ? "Replace custom PNG" : "Apply PNG texture",
    );
    button.onclick = () => upload(i, index);
    root.append(button);
    if (texture) {
      const remove = node("button", "quiet wide", "Restore original texture");
      remove.onclick = () =>
        change((q) => {
          delete q.textures[i];
          if (index) delete q.textures[index];
        });
      root.append(remove);
    }
  } else
    root.append(
      node(
        "p",
        "",
        "This VRM uses a different material layout. Open Clothes to edit its available textures.",
      ),
    );
  root.scrollTop = scroll;
}
