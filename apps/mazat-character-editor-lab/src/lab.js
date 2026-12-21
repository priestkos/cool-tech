import "./lab.css";

/** Cool-tech lab chrome (DOM-safe; no innerHTML from user input). */
export function initLabChrome() {
  const bar = document.createElement("aside");
  bar.className = "lab-chrome";
  bar.setAttribute("aria-label", "Mazat Character Editor Lab");

  const title = document.createElement("strong");
  title.textContent = "Mazat Character Editor Lab";

  const note = document.createElement("p");
  note.textContent =
    "Vendored maravillalabs/mazat at commit 235ef9f — curated slim asset library.";

  const links = document.createElement("p");
  links.className = "lab-links";
  for (const [label, href] of [
    ["Upstream repo", "https://github.com/maravillalabs/mazat"],
    ["Live editor (full library)", "https://mazat.maravilla.fun/studio/"],
  ]) {
    const a = document.createElement("a");
    a.href = href;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = label;
    links.append(a, " · ");
  }
  links.lastChild?.remove();

  bar.append(title, note, links);
  document.body.prepend(bar);
}