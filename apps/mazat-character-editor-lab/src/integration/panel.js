import { t } from "../i18n.js";
import { recent, download } from "../projects.js";
import { templates, fromTemplate } from "../templates.js";
import { targets, buildKit, handoff } from "./kit.js";
import "./panel.css";

export async function integration(dialog, lib) {
  const saved = await recent().catch(() => []);
  dialog(
    "Integrate with agent",
    `
 <form id="integration">
 <fieldset><legend>Game engine</legend>
 <div class="engine-list"></div>
 <a class="engine-docs" target="_blank" rel="noopener noreferrer"></a>
 </fieldset>
 <div class="model-head"><strong>Models</strong><button class="outline" type="button" id="add-model"><i data-lucide="plus"></i>Add files</button></div>
 <input type="file" id="engine-files" multiple accept=".vrm,.avatar.json,.json" hidden>
 <section class="model-list"></section>
 <footer><span role="status"></span><button class="primary" type="submit" disabled><i data-lucide="download"></i>Get integration kit</button></footer>
 <div class="handoff" hidden><p></p><textarea rows="4" readonly aria-label="Agent instructions"></textarea><button type="button" class="outline"><i data-lucide="copy"></i>Copy instructions</button></div>
 </form>`,
    "integrate",
  );
  const form = document.getElementById("integration");
  const get = (q) => form.querySelector(q);
  const status = get("[role=status]"),
    action = get("[type=submit]"),
    files = get("#engine-files"),
    list = get(".model-list"),
    result = get(".handoff");
  let engine = "godot",
    busy = false;
  const items = new Set();
  function refresh() {
    result.hidden = true;
    status.textContent = items.size
      ? t("Models") + " · " + items.size
      : ".vrm  /  .avatar.json";
    action.disabled = busy || !items.size;
  }
  function choose(key) {
    engine = key;
    for (const b of get(".engine-list").children)
      b.setAttribute("aria-pressed", String(key === b.dataset.engine));
    const link = get(".engine-docs");
    link.href = targets[key].link;
    link.textContent = targets[key].dependency + " ↗";
    refresh();
  }
  for (const [key, info] of Object.entries(targets)) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.engine = key;
    button.innerHTML = "<strong></strong><small></small>";
    button.firstChild.textContent = info.name;
    button.lastChild.textContent = info.version;
    button.onclick = () => choose(key);
    get(".engine-list").append(button);
  }
  function model(item, selected = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "model-item";
    const label = document.createElement("span");
    label.textContent = item.name;
    button.title = item.name;
    const image = item.portrait ? new Image() : document.createElement("b");
    if (item.portrait) {
      image.alt = "";
      image.src = item.portrait;
    } else image.textContent = item.file ? "VRM" : "JSON";
    button.append(image, label);
    function toggle() {
      if (items.has(item)) items.delete(item);
      else items.add(item);
      button.setAttribute("aria-pressed", String(items.has(item)));
      refresh();
    }
    button.setAttribute("aria-pressed", "false");
    button.onclick = toggle;
    if (selected) {
      list.prepend(button);
      toggle();
    } else list.append(button);
  }
  get("#add-model").onclick = () => files.click();
  files.onchange = async () => {
    const additions = [...files.files];
    files.value = "";
    try {
      for (const file of additions) {
        if (/\.vrm$/i.test(file.name))
          model({ name: file.name.slice(0, -4), file }, true);
        else {
          const recipe = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
          if (
            !recipe ||
            typeof recipe.name !== "string" ||
            recipe.version !== 1
          )
            throw Error();
          model({ name: recipe.name, recipe }, true);
        }
      }
      list.scrollTop = 0;
    } catch {
      status.textContent = t("Choose a VRM 1.0 or .avatar.json project.");
    }
  };
  function heading(key) {
    const h = document.createElement("h3");
    h.textContent = t(key);
    list.append(h);
  }
  if (saved.length) {
    heading("Recent characters");
    for (const { recipe, portrait } of saved)
      model({ name: recipe.name, recipe, portrait });
  }
  if (!lib.importOnly) {
    heading("Templates");
    for (const m of templates)
      model({
        name: m.name,
        recipe: fromTemplate(m.id),
        portrait: "./library/templates/" + m.id + ".webp",
      });
  }
  choose(engine);
  const area = get(".handoff textarea");
  async function copy() {
    try {
      await navigator.clipboard.writeText(area.value);
      get(".handoff p").textContent = t(
        "Instructions copied. Paste them into your agent chat.",
      );
    } catch {
      area.focus();
      area.select();
      get(".handoff p").textContent = t("Press Ctrl+C or ⌘C to copy");
    }
  }
  get(".handoff button").onclick = copy;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (busy || !items.size) return;
    busy = true;
    result.hidden = true;
    const buttons = [...form.querySelectorAll("button")];
    buttons.forEach((b) => (b.disabled = true));
    try {
      const zip = await buildKit(engine, [...items], (i) => {
        status.textContent =
          t("Preparing models…") + " " + i + "/" + items.size;
      });
      if (!form.isConnected || !form.closest("dialog")?.open) return;
      const filename =
        "Mazat-" + engine + "-" + crypto.randomUUID().slice(0, 8) + ".zip";
      download(zip, filename);
      status.textContent = filename;
      area.value = handoff(filename, engine);
      result.hidden = false;
      await copy();
      result.scrollIntoView({ block: "nearest" });
    } catch (err) {
      status.textContent =
        err.message || t("Choose a VRM 1.0 or .avatar.json project.");
    } finally {
      busy = false;
      buttons.forEach((b) => (b.disabled = false));
    }
  };
}
