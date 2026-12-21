import { initHero } from "./hero.js";
const media = matchMedia("(prefers-reduced-motion: reduce)");
export const still = () => document.documentElement.dataset.motion === "off";
export function animateIn(element) {
  if (still()) return;
  element.getAnimations().forEach((a) => a.cancel());
  element.animate(
    [
      { opacity: 0, transform: "translateY(9px)" },
      { opacity: 1, transform: "translateY(0)" },
    ],
    { duration: 330, easing: "cubic-bezier(.16,1,.3,1)" },
  );
}
export function initMotion() {
  const preference = () => {
    document.documentElement.dataset.motion = media.matches ? "off" : "on";
  };
  preference();
  media.addEventListener("change", preference);
  if (initHero()) return;
  const embers = document.getElementById("embers");
  for (let i = 0; i < 44; i++) {
    const el = document.createElement("i");
    const petal = i % 6 === 0;
    if (petal) el.className = "petal";
    const size = petal ? 8 + (i % 7) : 1 + (i % 3);
    el.style.cssText =
      "left:" +
      ((i * 61) % 105) +
      "%;width:" +
      size +
      "px;--dx:" +
      (-58 - ((i * 83) % 280)) +
      "px;animation-delay:-" +
      i * 2.23 +
      "s;animation-duration:" +
      (petal ? 12 + (i % 7) : 7 + (i % 10)) +
      "s";
    embers.append(el);
  }
}
