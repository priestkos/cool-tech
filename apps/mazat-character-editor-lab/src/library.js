import { t } from "./i18n.js";
import { download } from "./projects.js";
export function libraryBrowser(library, bytes) {
  const $ = (id) => document.getElementById(id);
  const stockBase = document.documentElement.dataset.stock;
  const url = path => (stockBase && path.startsWith("stock/data/") ? stockBase : "./library/") + path;
  // Browsers ignore the download attribute on cross-origin links.
  $("items").onclick = async event => {
    const link = event.target.closest("a[download]");
    if (!stockBase || !link?.href.startsWith(stockBase)) return;
    event.preventDefault();
    if (link.ariaBusy === "true") return;
    link.ariaBusy = "true";
    try {
      const response = await fetch(link.href);
      if (!response.ok) throw Error("Missing resource");
      download(await response.blob(), link.download);
    } catch {
      $("count").textContent = "Download failed. Check your connection and try again.";
    } finally {
      link.ariaBusy = "false";
    }
  };
  let limit = 48,
    stock = null,
    listRevision = 0;
  async function showItems() {
    const revision = ++listRevision;
    const factory = $("collection").value === "stock";
    if (factory && !stock) {
      try {
        stock = JSON.parse(
          new TextDecoder().decode(await bytes("stock/index.json")),
        );
      } catch {
        if (revision === listRevision) {
          $("count").textContent =
            "Import a local Studio data bundle to browse factory resources.";
          $("items").replaceChildren();
          $("more").hidden = true;
        }
        return;
      }
    }
    if (revision !== listRevision) return;
    const query = $("filter").value.trim().toLowerCase();
    $("items").replaceChildren();
    const matches = (factory ? stock : library.items).filter((x) =>
      (x.label + " " + x.category + " " + x.source)
        .toLowerCase()
        .includes(query),
    );
    $("count").textContent =
      matches.length +
      " · " +
      t(
        factory
          ? "Select a resource to download its source data."
          : "Select an item to download it for Studio.",
      );
    $("more").hidden = matches.length <= limit;
    for (const item of matches.slice(0, limit)) {
      const link = document.createElement("a");
      link.href = url(item.file);
      if (factory) {
        link.download = item.file.split("/").pop();
      } else {
        const id = item.id.slice(0, 8);
        const name = /^[A-Za-z0-9 -]+$/.test(item.label) ? item.label : "Item";
        const stem = name.endsWith(" - " + id) ? name : name + " - " + id;
        link.download = stem + ".vroidcustomitem";
      }
      if (item.thumbnail) {
        const img = document.createElement("img");
        img.loading = "lazy";
        img.alt = "";
        img.src = url(item.thumbnail);
        link.append(img);
      }
      const kind = document.createElement("small");
      kind.textContent = item.category;
      link.append(kind, document.createTextNode(item.label));
      $("items").append(link);
      if (item.images?.length) {
        const group = document.createElement("div");
        link.replaceWith(group);
        group.append(link);
        item.images.forEach((path, i) => {
          const imageLink = document.createElement("a");
          imageLink.href = url(path);
          imageLink.download = path.split("/").pop();
          imageLink.textContent = t("PNG layer") + " " + (i + 1);
          group.append(imageLink);
        });
      }
    }
  }
  $("close").onclick = () => $("library").close();
  $("filter").oninput = $("collection").onchange = () => {
    limit = 48;
    showItems();
  };
  $("more").onclick = () => {
    limit += 48;
    showItems();
  };
  return () => {
    showItems();
    $("library").showModal();
  };
}
