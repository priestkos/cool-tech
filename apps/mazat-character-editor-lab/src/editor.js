import { version as appVersion } from "../package.json" with { type: "json" };
import { normalizeHair } from "./hair.js";
import { normalizeOutfit, wardrobeCatalog } from "./wardrobe.js";
import {
  t,
  bindLabels,
  languages,
  setLanguage,
  languageChoice,
} from "./i18n.js";
import { heroMode, setHeroMode, hasHero } from "./hero.js";
import { shadingFor } from "./shading.js";
import "@fontsource-variable/inter";
import "@fontsource/cinzel/latin-600.css";
import "@fontsource-variable/cormorant-garamond";
import "./style.css";
import "./studio.css";
import { initLabChrome } from "./lab.js";
import { initMotion, animateIn } from "./motion.js";
import {
  createIcons,
  Settings,
  Activity,
  Eclipse,
  Sun,
  Sunset,
  MoonStar,
  Sparkles,
  Library,
  Boxes,
  Pause,
  Play,
  Plus,
  FolderOpen,
  ArrowRight,
  Copy,
  ChevronRight,
  X,
  Undo2,
  Redo2,
  Download,
  Save,
  Pencil,
  Scan,
  PersonStanding,
  Rotate3d,
  RotateCcw,
  Smile,
  Wind,
  Shirt,
  ArrowLeft,
  Check,
  LockKeyhole,
} from "lucide";
import { templates as characters, fromTemplate } from "./templates.js";
import { builds, buildLabel, usesSculpt } from "./physiques.js";
import { findModel, project, validate, sculptStarter } from "./catalog.js";
import { readAvatar, packAvatar, projectSource } from "./avatar.js";
import { editableParts, fromBase64 } from "./compose.js";
import { preview } from "./preview.js";
import { libraryBrowser } from "./library.js";
import { panel, resetSection } from "./controls.js";
import { recent, remember, download, encoded, forget } from "./projects.js";
const icons = {
  Settings,
  Activity,
  Eclipse,
  Sun,
  Sunset,
  MoonStar,
  Sparkles,
  Library,
  Boxes,
  Pause,
  Play,
  Plus,
  FolderOpen,
  ArrowRight,
  Copy,
  ChevronRight,
  X,
  Undo2,
  Redo2,
  Download,
  Save,
  Pencil,
  Scan,
  PersonStanding,
  Rotate3d,
  RotateCcw,
  Smile,
  Wind,
  Shirt,
  ArrowLeft,
  Check,
  LockKeyhole,
};
const webSamples = document.documentElement.dataset.samples;
const decorate = () => createIcons({ icons });
const $ = (id) => document.getElementById(id);
$("app-version").textContent = "v " + appVersion;
const bind = (id, fn) => ($(id).onclick = fn);
initMotion();
initLabChrome();
const modal = $("modal"),
  content = $("content");
let toastTimer;
function notify(message) {
  $("notice").textContent = t(message);
  $("notice").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("notice").hidden = true), 4500);
}
function dialog(title, html, kind = "") {
  $("title").textContent = t(title);
  content.innerHTML = html;
  bindLabels(content);
  modal.className = kind;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  animateIn(content);
  decorate();
}
const device = matchMedia("(prefers-color-scheme: light)");
let mode = "system";
try {
  mode = localStorage.getItem("mazat-theme") || mode;
} catch {}
let chosenBackground = false;
function theme() {
  const light = mode === "light" || (mode === "system" && device.matches);
  document.documentElement.dataset.theme = light ? "light" : "dark";
  if (!chosenBackground) {
    $("stage").dataset.bg = light ? "pearl" : "slate";
    for (const choice of document.querySelectorAll(".backgrounds button"))
      choice.setAttribute(
        "aria-pressed",
        choice.dataset.bg === $("stage").dataset.bg,
      );
  }
  document.querySelector('meta[name="theme-color"]').content = light
    ? "#f4f3f0"
    : "#07141b";
}
device.addEventListener("change", theme);
theme();
function settings() {
  function segment(label, key, values) {
    return (
      "<fieldset><legend>" +
      label +
      '</legend><div class="themes">' +
      values
        .map(
          (value) =>
            '<button type="button" class="outline" data-' +
            key +
            '="' +
            value.toLowerCase() +
            '">' +
            value +
            "</button>",
        )
        .join("") +
      "</div></fieldset>"
    );
  }
  dialog(
    "Settings",
    '<label for="language">Language</label><select id="language"></select>' +
      segment("Appearance", "mode", ["System", "Light", "Dark"]) +
      (hasHero ? segment("Home carousel", "hero", ["Videos", "Images"]) : ""),
    "starter preferences",
  );
  const select = $("language");
  for (const [code, name] of Object.entries({
    system: t("System"),
    ...languages,
  }))
    select.add(new Option(name, code));
  select.value = languageChoice();
  select.onchange = () => {
    setLanguage(select.value);
    updateLabels();
    if (lib?.importOnly) $("open").lastChild.textContent = t("Open VRM or project");
    if ($("try-sample")) $("try-sample").textContent = t("Try a sample");
    if (recipe) {
      syncPlayback();
      if (loaded) refreshPanel();
      else $("heading").textContent = t(tab);
    } else if (lib) showRecent();
    if (lib && !lib.importOnly) templates($("gallery"));
    settings();
    $("language").focus();
  };
  function mark() {
    for (const button of content.querySelectorAll(".themes button")) {
      const { mode: themeChoice, hero } = button.dataset;
      button.setAttribute(
        "aria-pressed",
        hero ? hero === heroMode() : themeChoice === mode,
      );
    }
  }
  mark();
  for (const b of content.querySelectorAll("[data-mode]"))
    b.onclick = () => {
      mode = b.dataset.mode;
      theme();
      mark();
      try {
        localStorage.setItem("mazat-theme", mode);
      } catch {}
    };
  for (const b of content.querySelectorAll("[data-hero]"))
    b.onclick = () => {
      setHeroMode(b.dataset.hero);
      mark();
    };
}
bind("settings", settings);
bind("dismiss", () => modal.close());
function card(label, url, background, fn) {
  const el = document.createElement("button");
  el.className = "card";
  el.style.setProperty("--bg", background);
  el.innerHTML =
    '<div class="picture"><img alt=""></div><div class="caption"><strong></strong><i data-lucide="arrow-right"></i></div>';
  el.querySelector("strong").textContent = label;
  el.querySelector("img").src = url;
  el.onclick = fn;
  return el;
}
function templates(root, full = false) {
  root.replaceChildren();
  for (const [i, m] of characters.entries()) {
    const item = card(
      m.name,
      "./library/templates/" + m.id + (full ? "-full" : "") + ".webp",
      m.background,
      () => openProject(fromTemplate(m.id)),
    );
    const body = t(findModel(m.recipe.base).body);
    item.title = [m.name, body, buildLabel(m.recipe.build ?? "Sculpt")].join(
      " · ",
    );
    item.setAttribute("aria-label", item.title);
    item.style.setProperty("--idx", i);
    root.append(item);
  }
  decorate();
}
function openTemplates() {
  dialog(
    "Choose a template",
    '<div id="template-grid" class="cards"></div>',
    "large",
  );
  templates($("template-grid"), true);
}
bind("all-templates", openTemplates);
function styles() {
  dialog(
    "Choose a style",
    '<div class="choices">' +
      builds
        .map((build) => {
          const id = build.toLowerCase();
          return `<button class="style ${id}" id="${id}"><strong>${buildLabel(build)} <i data-lucide="arrow-right"></i></strong></button>`;
        })
        .join("") +
      "</div>",
    "style-chooser",
  );
  for (const build of builds)
    bind(build.toLowerCase(), () => {
      dialog(
        "Choose a body",
        '<div id="starters" class="cards"></div><button id="back" class="quiet"><i data-lucide="arrow-left"></i>Styles</button>',
        "starter",
      );
      for (const id of ["Yvette-Proto"]) {
        const m = findModel(id);
        $("starters").append(
          card(
            t(m.body),
            "./library/models/" + build.toLowerCase() + "-" + id + "-full.webp",
            m.background,
            () =>
              openProject({
                ...(usesSculpt(build) ? sculptStarter(id) : project(id, true)),
                build,
              }),
          ),
        );
      }
      decorate();
      bind("back", styles);
    });
}
bind("create", styles);
let brief = "", openLibrary;
async function instructions() {
  let root = "the Mazat project directory";
  try {
    if (
      !webSamples &&
      ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname)
    ) {
      const response = await fetch("/workspace.json");
      if (response.ok) root = (await response.json()).root;
    }
  } catch {}
  if (lib?.importOnly) {
    brief = [
      "Help me edit a self-contained VRM 1.0 character in Mazat. Ask for the file and the changes if needed.",
      "Project directory: " + root,
      "Read " +
        root +
        "/.agents/skills/edit-avatar-item/SKILL.md. Inspect the model before choosing materials.",
      "Use " +
        root +
        "/tools/mcp.js or node tools/create.mjs with an inputVrm recipe. Keep the source intact and verify the new files under exports.",
    ].join("\n");
    return;
  }
  brief = [
    "Build an editable anime avatar for me in Mazat. Use the description or reference images I provide. If I have not included either, ask for them.",
    webSamples ? "Use a local Mazat checkout. If needed, clone https://github.com/maravillalabs/mazat.git and run npm ci." : "Project directory: " + root,
    "Read " +
      root +
      "/.agents/skills/create-avatar/SKILL.md and " +
      root +
      "/.agents/skills/edit-avatar-item/SKILL.md.",
    "Use " +
      root +
      "/public/library/index.json and the available templates. Use the local MCP server at " +
      root +
      "/tools/mcp.js or run node tools/create.mjs from the project directory.",
    "Search fitted parts with list_pieces. Use list_items or search_stock for source files only. Without MCP, read public/library/pieces/index.json and src/hairstyles.json. Use locks.AllHair = Bald for no hair.",
    "Use build Sculpt for Anime, PS2 for low-poly retro characters, or Chibi for compact proportions. Anime and PS2 default to Athletic. Match the visible shape, face, hair, outfit and palette using the closest available parts. Keep MToon and choose paired SkinColor textures. Export a new .avatar.json project and .vrm under exports. Verify both, give me the paths, and describe any approximations.",
  ].join("\n");
}
function agentDialog() {
  dialog(
    "Build with an agent",
    '<p>Paste into your agent chat with a description or reference photo.</p><textarea id="brief" readonly aria-label="Agent instructions"></textarea><div class="agent-actions"><button id="copy-brief" class="primary"><i data-lucide="copy"></i>Copy instructions</button>' +
      (openLibrary ? '<button class="quiet" id="open-library"><i data-lucide="library"></i>Asset library</button>' : '') +
      '</div>',
  );
  $("brief").value = brief;
  bind("copy-brief", copyBrief);
  if (openLibrary) bind("open-library", openLibrary);
}
async function copyBrief() {
  try {
    await navigator.clipboard.writeText(brief);
    modal.close();
    notify(
      "Instructions copied. Paste into your agent chat with a description or photo.",
    );
  } catch {
    agentDialog();
    $("brief").select();
    $("copy-brief").textContent = t("Press Ctrl+C or ⌘C to copy");
  }
}
bind("agent", agentDialog);
bind("integrate", async () => {
  try {
    const { integration } = await import("./integration/panel.js");
    await integration(dialog, lib);
  } catch (error) {
    notify(error.message);
  }
});
bind("copy-agent", copyBrief);
let lib,
  recipe,
  initial,
  viewer,
  parts,
  output,
  tab,
  session,
  loaded = false,
  dirty = false;
let undo = [],
  redo = [],
  sequence = 0,
  updateTimer,
  lastControl = null;
const worker = new Worker(new URL("./worker.js", import.meta.url), {
  type: "module",
});
async function bytes(file) {
  const r = await fetch("./library/" + file);
  if (!r.ok) throw Error("Missing local library file: " + file);
  return new Uint8Array(await r.arrayBuffer());
}
const parseJSON = (b) => JSON.parse(new TextDecoder().decode(b));
function refreshPanel() {
  if (recipe.base === "import" && loaded) {
    // Only expose tools that can operate on this VRM's materials and rig.
    const available = {
      Face: parts.face,
      Hair: parts.face && parts.hair,
      Body: parts.face && parts.body,
      Clothes: parts.all.length > 0,
      Shading: true,
      Motion: true,
    };
    for (const btn of $("categories").children)
      btn.hidden = !available[btn.dataset.tab];
    if (!available[tab]) tab = available.Clothes ? "Clothes" : "Shading";
  }
  $("heading").textContent = t(tab);
  for (const btn of $("categories").children)
    btn.setAttribute("aria-pressed", btn.dataset.tab === tab);
  if (tab === "Motion") {
    viewer.panel($("controls"), syncPlayback);
    return;
  }
  panel($("controls"), tab, recipe, lib, parts, change, upload);
}
function switching(category) {
  const changed = tab !== category;
  tab = category;
  $("controls").scrollTop = 0;
  refreshPanel();
  if (changed) animateIn($("controls"));
  if (category !== "Shading")
    viewer.cameraView(["Face", "Hair"].includes(category) ? "face" : "full");
}
for (const [name, icon] of Object.entries({
  Face: "smile",
  Hair: "wind",
  Body: "person-standing",
  Clothes: "shirt",
  Shading: "eclipse",
  Motion: "activity",
})) {
  const btn = document.createElement("button");
  btn.innerHTML = '<i data-lucide="' + icon + '"></i>' + name;
  btn.dataset.tab = name;
  btn.title = name;
  btn.setAttribute("aria-label", name);
  btn.onclick = () => switching(name);
  $("categories").append(btn);
}
const updateLabels = bindLabels(document.body);
function actions() {
  $("undo").disabled = !undo.length;
  $("redo").disabled = !redo.length;
  $("reset").disabled = !loaded;
  $("save").disabled = $("export").disabled = !output || !recipe.name.trim();
}
function rebuild(delay = 0) {
  const ticket = ++sequence;
  clearTimeout(updateTimer);
  output = null;
  actions();
  $("loading").hidden = false;
  $("loading").textContent = loaded ? "" : t("Loading…");
  $("loading").classList.toggle("updating", loaded);
  updateTimer = setTimeout(
    () =>
      worker.postMessage({
        ticket,
        recipe: { ...recipe, name: recipe.name.trim() || "Untitled character" },
      }),
    delay,
  );
}
worker.onmessage = async ({
  data: { ticket, bytes: result, error, source },
}) => {
  if (ticket !== sequence) return;
  try {
    if (error) throw Error(error);
    const editable = readAvatar(result);
    const nextParts = editableParts(editable.doc);
    await viewer.show(
      result,
      !loaded,
      () => ticket === sequence,
      editable,
      source,
    );
    if (ticket !== sequence) return;
    const wear = JSON.stringify(recipe.wear);
    const update =
      !loaded ||
      parts.build !== recipe.build ||
      parts.outfit !== recipe.outfit ||
      parts.wear !== wear;
    parts = { ...nextParts, wear, build: recipe.build, outfit: recipe.outfit };
    $("workspace").classList.remove("pending");
    output = editable;
    loaded = true;
    $("loading").hidden = true;
    actions();
    if (update) {
      delete $("controls").dataset.material;
      refreshPanel();
    }
  } catch (e) {
    if (ticket !== sequence) return;
    $("loading").hidden = true;
    notify(e.message);
    if (!loaded) goHome();
    else if (undo.length) history(-1);
  }
};
worker.onerror = (e) => {
  notify(e.message || "Could not build this character.");
  $("loading").hidden = true;
};
function change(apply, control = null) {
  if (!recipe) return;
  const now = performance.now();
  if (
    !control ||
    control === "sculpt.preset" ||
    lastControl?.id !== control ||
    now - lastControl.time > 800
  ) {
    undo.push(recipe);
    if (undo.length > 45) undo.shift();
  }
  lastControl = { id: control, time: now };
  redo = [];
  const next = structuredClone(recipe);
  apply(next);
  recipe = next;
  dirty = true;
  if (control === "name") {
    actions();
    return;
  }
  if (!control || control === "sculpt.preset") refreshPanel();
  if (
    control?.startsWith("sculpt.") &&
    output &&
    recipe.build === "Sculpt" &&
    viewer.reshape(findModel(recipe.base).body, recipe.sculpt)
  ) {
    actions();
    return;
  }
  if (tab === "Shading") {
    viewer.shade(shadingFor(recipe));
    if (control?.startsWith("light.")) return;
    rebuild(control ? 220 : 0);
    return;
  }
  rebuild(control ? 115 : 0);
}
function history(direction) {
  const [from, to] = direction === -1 ? [undo, redo] : [redo, undo];
  if (!from.length) return;
  to.push(recipe);
  recipe = from.pop();
  lastControl = null;
  dirty = true;
  $("name").value = recipe.name;
  viewer.shade(shadingFor(recipe));
  refreshPanel();
  rebuild();
}
bind("undo", () => history(-1));
bind("redo", () => history(1));
bind("reset", () =>
  tab === "Motion"
    ? (viewer.reset(findModel(recipe.base)?.body),
      syncPlayback(),
      refreshPanel())
    : change((q) => resetSection(q, initial, tab)),
);
$("name").oninput = () => change((q) => (q.name = $("name").value), "name");
$("name").onblur = () => {
  if (!recipe?.name.trim() && recipe) {
    $("name").value = "Untitled character";
    change((q) => (q.name = $("name").value), "name");
  }
};
function upload(i, index) {
  const targetSession = session,
    outfit = recipe.outfit;
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/png";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      const png = await encoded(file);
      if (!png.startsWith("iVBORw0KGgo")) throw Error();
      if (!recipe || targetSession !== session || outfit !== recipe.outfit)
        return;
      $("notice").hidden = true;
      change((q) => {
        if (index) {
          delete q.textures[index];
          delete q.tints[index];
        }
        q.textures[i] = png;
        delete q.tints[i];
      });
    } catch {
      notify("Choose a valid PNG file.");
    }
  };
  input.click();
}
function openProject(p, id = crypto.randomUUID()) {
  try {
    if (!lib)
      throw Error(
        "The local library is unavailable. Check public/library/index.json.",
      );
    if (
      lib.importOnly &&
      (p.base !== "import" || p.tone || p.hair || p.brow || p.iris)
    )
      throw Error(
        "This project needs its original asset library. Open the exported VRM instead.",
      );
    p = normalizeHair(normalizeOutfit(p));
    validate(p, lib);
    viewer ??= preview(document.querySelector("canvas"));
    $("notice").hidden = true;
    modal.close();
    content.replaceChildren();
    recipe = p;
    viewer.shade(shadingFor(p));
    initial = structuredClone(p);
    for (const key of [
      "locks",
      "wear",
      "material",
      "hairGroup",
      "groupSlot",
      "detail",
    ])
      delete $("controls").dataset[key];
    viewer.reset(findModel(p.base)?.body);
    syncPlayback();
    session = id;
    dirty = false;
    loaded = false;
    tab = p.base === "import" ? "Clothes" : usesSculpt(p.build) ? "Body" : "Face";
    for (const btn of $("categories").children) {
      btn.hidden = false;
      btn.setAttribute("aria-pressed", btn.dataset.tab === tab);
    }
    $("workspace").classList.add("pending");
    undo = [];
    redo = [];
    lastControl = null;
    parts = { all: [], garments: [] };
    $("landing").hidden = $("home-actions").hidden = true;
    $("editor-actions").hidden = $("workspace").hidden = false;
    $("name").value = p.name;
    $("heading").textContent = t(tab);
    $("controls").replaceChildren();
    $("saved").replaceChildren();
    $("all-recent").onclick = null;
    $("controls").scrollTop = 0;
    window.scrollTo(0, 0);
    rebuild();
  } catch (e) {
    notify(e.message);
  }
}
function recentCards(entries) {
  return entries.map((row) => {
    const container = document.createElement("div");
    container.className = "recent-card";
    const open = card(row.recipe.name, row.portrait, "#cbc7eb", () =>
      openProject(row.recipe, row.id),
    );
    const remove = document.createElement("button");
    remove.className = "remove-recent icon";
    remove.title = t("Remove from recent characters");
    remove.setAttribute(
      "aria-label",
      t("Remove {name} from recents").replace("{name}", () => row.recipe.name),
    );
    remove.innerHTML = '<i data-lucide="x"></i>';
    remove.onclick = () => {
      dialog(
        "Remove from recent characters?",
        '<p id="remove-info"></p><div class="row"><button class="outline" id="cancel-remove">Cancel</button><button class="primary" id="confirm-remove">Remove</button></div>',
        "starter",
      );
      $("remove-info").textContent = t(
        "This removes “{name}” from this browser. Downloaded files stay on disk.",
      ).replace("{name}", () => row.recipe.name);
      bind("cancel-remove", () => modal.close());
      bind("confirm-remove", async () => {
        try {
          await forget(row.id);
          modal.close();
          showRecent();
        } catch {
          modal.close();
          notify("Could not update recent characters.");
        }
      });
    };
    container.append(open, remove);
    return container;
  });
}
async function showRecent() {
  try {
    const entries = await recent();
    if (recipe) return;
    $("recent").hidden = !entries.length;
    $("saved").replaceChildren(...recentCards(entries.slice(0, 6)));
    $("all-recent").hidden = entries.length <= 6;
    bind("all-recent", () => {
      dialog(
        "Recent characters",
        '<div id="recent-grid" class="cards"></div>',
        "large",
      );
      $("recent-grid").replaceChildren(
        ...entries.map((row) =>
          card(row.recipe.name, row.portrait, "#cbc7eb", () =>
            openProject(row.recipe, row.id),
          ),
        ),
      );
      decorate();
    });
    decorate();
  } catch {
    notify(
      "Recent characters are unavailable in this browser. Project files still work.",
    );
  }
}
function goHome() {
  sequence++;
  clearTimeout(updateTimer);
  viewer?.close();
  recipe = null;
  initial = null;
  output = null;
  undo = [];
  redo = [];
  dirty = false;
  loaded = false;
  $("controls").replaceChildren();
  $("editor-actions").hidden = $("workspace").hidden = true;
  $("landing").hidden = $("home-actions").hidden = false;
  window.scrollTo(0, 0);
  $("pose").setAttribute("aria-pressed", "false");
  $("turn").setAttribute("aria-pressed", "false");
  showRecent();
}
bind("home", () => {
  if (!recipe) return;
  if (!dirty) return goHome();
  dialog(
    "Leave the editor?",
    '<p>You have unsaved changes. Save a project to keep editing later.</p><div class="row"><button class="outline" id="discard">Discard changes</button><button class="primary" id="keep">Save and leave</button></div>',
    "starter",
  );
  bind("discard", () => {
    modal.close();
    goHome();
  });
  $("keep").disabled = !output;
  bind("keep", async () => {
    await save();
    modal.close();
    goHome();
  });
});
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
bind("open", () => $("file").click());
async function openFile(file) {
  if (!file) return;
  try {
    if (/\.vrm$/i.test(file.name)) {
      const model = readAvatar(new Uint8Array(await file.arrayBuffer()));
      if (
        model.doc.images?.some((img) => img.uri && !img.uri.startsWith("data:"))
      )
        throw Error("Open a self-contained VRM with embedded textures.");
      const p = project("import");
      p.name = file.name.slice(0, -4).slice(0, 70);
      p.source = await encoded(file);
      openProject(p);
    } else openProject(JSON.parse((await file.text()).replace(/^\uFEFF/, "")));
  } catch (e) {
    notify(
      e instanceof SyntaxError
        ? "Choose a VRM 1.0 or .avatar.json project."
        : e.message,
    );
  }
}
$("file").onchange = (e) => {
  openFile(e.target.files[0]);
  e.target.value = "";
};
window.ondragover = (e) => {
  e.preventDefault();
};
window.ondrop = (e) => {
  e.preventDefault();
  if (!recipe && !modal.open) openFile(e.dataTransfer.files[0]);
};
async function save() {
  if (!output || !recipe.name.trim()) return;
  const saved = recipe;
  if (saved.base === "import") {
    const bytes = fromBase64(saved.source);
    const source = projectSource(bytes);
    if (source !== bytes) {
      const cleaned = await encoded(new Blob([source]));
      if (recipe !== saved) return;
      saved.source = cleaned;
    }
  }
  download(JSON.stringify(saved), saved.name.trim() + ".avatar.json");
  dirty = false;
  try {
    await remember(session, saved, viewer.portrait());
    notify("Project saved and downloaded.");
  } catch {
    notify("Project downloaded. Browser storage is unavailable.");
  }
}
bind("save", save);
bind("export", () => {
  if (!output) return;
  const { doc, binary } = output;
  doc.extensions.VRMC_vrm.meta.name = recipe.name.trim();
  const portrait =
    recipe.base === "import" ||
    doc.extensions.VRMC_vrm.meta.thumbnailImage != null
      ? undefined
      : fromBase64(viewer.portrait(true).split(",")[1]);
  download(
    packAvatar(doc, [binary], binary.length, portrait),
    recipe.name.trim() + ".vrm",
  );
});
for (const b of document.querySelectorAll(".backgrounds button"))
  b.onclick = () => {
    chosenBackground = true;
    $("stage").dataset.bg = b.dataset.bg;
    viewer?.background(b.dataset.bg);
    for (const choice of b.parentNode.children)
      choice.setAttribute("aria-pressed", choice === b);
  };
bind("reset-view", () => viewer.cameraView("full"));
bind("turn", () => $("turn").setAttribute("aria-pressed", viewer.rotate()));
function syncPlayback() {
  const button = $("playback"),
    paused = viewer.paused();
  button.title = t(paused ? "Play animation" : "Pause animation");
  button.setAttribute("aria-label", button.title);
  button.innerHTML =
    '<i data-lucide="' + (paused ? "play" : "pause") + '"></i>';
  $("pose").setAttribute("aria-pressed", viewer.tpose());
  decorate();
}
bind("playback", () => {
  viewer.toggle();
  syncPlayback();
});
bind("pose", () => {
  viewer.pose();
  syncPlayback();
});
for (const b of $("camera").children)
  b.onclick = () => viewer.cameraView(b.dataset.camera);
window.onkeydown = (e) => {
  if (
    !recipe ||
    modal.open ||
    e.target.matches("input,textarea,select") ||
    !(e.ctrlKey || e.metaKey)
  )
    return;
  if (e.key.toLowerCase() === "z") {
    e.preventDefault();
    history(e.shiftKey ? 1 : -1);
  }
  if (e.key.toLowerCase() === "s") {
    e.preventDefault();
    save();
  }
};
decorate();
$("copy-agent").disabled = $("agent").disabled = true;

async function loadCatalog() {
  if (document.documentElement.hasAttribute("data-import-only")) return null;
  return bytes("index.json");
}
function offerSamples(names) {
  const tryButton = document.createElement("button");
  tryButton.className = "glass";
  tryButton.id = "try-sample";
  tryButton.textContent = t("Try a sample");
  if (lib.importOnly) $("open").after(tryButton);
  else {
    tryButton.className = "quiet";
    $("gallery").after(tryButton);
  }
  tryButton.onclick = () => {
    dialog(
      "Sample characters",
      '<div class="row" id="sample-row"></div>',
      "starter",
    );
    for (const name of names.split(" ")) {
      const button = document.createElement("button");
      button.className = "outline";
      button.textContent = name;
      button.onclick = async () => {
        const row = button.parentElement;
        for (const child of row.children) child.disabled = true;
        try {
          const file = name + ".vrm";
          const response = await fetch("./" + file);
          if (!response.ok) throw new Error();
          const data = await response.blob();
          if (modal.open && row.isConnected)
            await openFile(new File([data], file));
        } catch {
          notify("Could not load the sample. Try again.");
        } finally {
          for (const child of row.children) child.disabled = false;
        }
      };
      $("sample-row").append(button);
    }
  };
}
function importOnly() {
  lib = { skins: [], hair: [], importOnly: true };
  for (const id of ["create", "templates"]) $(id).hidden = true;
  $("open").className = "primary";
  $("open").lastChild.textContent = t("Open VRM or project");
  if (webSamples) offerSamples(webSamples);
  showRecent();
}
loadCatalog()
  .then(async (b) => {
    if (!b) return importOnly();
    const catalog = parseJSON(b);
    catalog.pieces = wardrobeCatalog(parseJSON(await bytes("pieces/index.json")));
    lib = catalog;
    if (lib.items?.length) openLibrary = libraryBrowser(lib, bytes);
    templates($("gallery"));
    if (webSamples) offerSamples(webSamples);
    showRecent();
  })
  .catch((error) => {
    console.error(error);
    importOnly();
    notify("Could not load the character library. Reload to try again.");
  })
  .finally(async () => {
    $("integrate").disabled = false;
    await instructions();
    $("copy-agent").disabled = $("agent").disabled = false;
  });
