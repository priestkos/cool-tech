import "./hero.css";

// Share the same carousel between the browser and offline editors.
const pack = import.meta.glob(
  [
    "../site/media/{Harvest,Monsoon,First-Snow,Ink}.mp4",
    "../site/media/{Harvest,Monsoon,First-Snow,Ink}-small.webp",
  ],
  { eager: true, query: "?url", import: "default" },
);
const scenes = ["Harvest", "Monsoon", "First-Snow", "Ink"]
  .map((name) => {
    const path = "../site/media/" + name;
    return {
      name: name.replace("-", " "),
      src: pack[path + ".mp4"],
      poster: pack[path + "-small.webp"],
    };
  })
  .filter((scene) => scene.poster)
  .map((scene) => ({ ...scene, src: scene.src ?? null }));

export const hasHero = scenes.length > 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let preference;
try {
  preference = localStorage.getItem("mazat-hero");
} catch {}
const videoScenes = scenes.some((scene) => scene.src);
export const heroMode = () =>
  ["images", "videos"].includes(preference)
    ? preference
    : reduced.matches || !videoScenes
      ? "images"
      : "videos";
const changes = new EventTarget();
export function setHeroMode(mode) {
  preference = mode;
  try {
    localStorage.setItem("mazat-hero", mode);
  } catch {}
  changes.dispatchEvent(new Event("change"));
}

export function initHero() {
  if (!hasHero) return false;
  const mural = document.querySelector(".mural");
  const landing = document.getElementById("landing");
  const hero = mural.parentElement;
  hero.classList.add("cinema");
  const controls = document.createElement("div");
  controls.className = "scenes";
  controls.setAttribute("role", "group");
  controls.setAttribute("aria-label", "Marigold scenes");
  if (scenes.length > 1) hero.append(controls);
  // Preload over the first poster while the entry animation and gallery settle.
  let opening = heroMode() === "videos";
  let active = 0,
    current,
    timer,
    visible = true;
  const showing = () => !landing.hidden && !document.hidden && visible;
  function next() {
    show((active + 1) % scenes.length);
  }
  function sync() {
    clearTimeout(timer);
    if (current instanceof HTMLImageElement) {
      if (showing() && !reduced.matches && scenes.length > 1)
        timer = setTimeout(next, 6000);
      return;
    }
    if (!showing()) return current.pause();
    if (current.ended) return next();
    if (!current.hasAttribute("src")) current.src = scenes[active].src;
    if (opening) return;
    const video = current;
    video.play().catch((error) => {
      if (current === video && error.name !== "AbortError") show(active, true);
    });
  }
  function show(index, fallback = false) {
    const scene = scenes[index];
    const previous = current;
    if (previous) opening = false;
    active = index;
    if (previous instanceof HTMLVideoElement) {
      previous.onended = null;
      previous.pause();
    }
    if (heroMode() === "images" || fallback || !scene.src) {
      current = new Image();
      current.alt = "";
      current.src = scene.poster;
    } else {
      current = document.createElement("video");
      current.preload = "auto";
      current.muted = true;
      current.playsInline = true;
      current.poster = scene.poster;
      current.onended = () => {
        if (showing()) next();
      };
    }
    current.dataset.scene = scene.name;
    for (const [i, button] of Array.from(controls.children).entries())
      button.setAttribute("aria-pressed", String(i === index));
    // Preserve the outgoing frame until its replacement is decoded.
    // A mode switch removes the video immediately, even on a slow connection.
    if (previous && !reduced.matches && previous.dataset.scene !== scene.name) {
      const incoming = current;
      mural.replaceChildren(incoming, previous);
      const fade = () => {
        if (current !== incoming || !previous.isConnected) return;
        previous.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 460,
          fill: "forwards",
        }).onfinish = () => previous.remove();
      };
      if (incoming instanceof HTMLImageElement)
        incoming.decode().then(fade, fade);
      else incoming.addEventListener("loadeddata", fade, { once: true });
    } else mural.replaceChildren(current);
    sync();
  }
  for (const [i, scene] of scenes.entries()) {
    const button = document.createElement("button");
    button.title = scene.name;
    button.setAttribute("aria-label", scene.name);
    button.onclick = () => show(i);
    controls.append(button);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(hero);
  new MutationObserver(sync).observe(landing, {
    attributes: true,
    attributeFilter: ["hidden"],
  });
  document.addEventListener("visibilitychange", sync);
  reduced.addEventListener("change", () => show(active));
  changes.addEventListener("change", () => show(active));
  show(0);
  if (opening)
    setTimeout(() => {
      if (!opening) return;
      opening = false;
      sync();
    }, 950);
  return true;
}
