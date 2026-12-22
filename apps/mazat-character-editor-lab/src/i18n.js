export const languages = {
  en: "English",
  ja: "日本語",
  "zh-Hans": "简体中文",
  es: "Español",
  "pt-BR": "Português (Brasil)",
  ko: "한국어",
  tr: "Türkçe",
};
const tables = import.meta.glob("./locales/*.json", {
  eager: true,
  import: "default",
});
export function resolveLanguage(locales) {
  for (const tag of locales) {
    const code = tag.split("-")[0].toLowerCase();
    if (code === "pt") return "pt-BR";
    if (code === "zh" && !/-(Hant|TW|HK|MO)\b/i.test(tag)) return "zh-Hans";
    if (Object.hasOwn(languages, code)) return code;
  }
  return "en";
}
let choice = "system";
try {
  choice = localStorage.getItem("mazat-language") || choice;
} catch {}
if (!Object.hasOwn(languages, choice)) choice = "system";
export const languageChoice = () => choice;
let messages;
export function t(key) {
  return Object.hasOwn(messages, key) ? messages[key] : key;
}
function apply() {
  const lang =
    choice === "system" ? resolveLanguage(navigator.languages) : choice;
  messages = tables["./locales/" + lang + ".json"] ?? {};
  document.documentElement.lang = lang;
  document.title = "Mazat · " + t("Character Studio");
}
apply();
export function setLanguage(value) {
  if (value !== "system" && !Object.hasOwn(languages, value)) return;
  choice = value;
  try {
    localStorage.setItem("mazat-language", value);
  } catch {}
  apply();
}
// Capture only the app's static labels before populating projects and asset names.
// Reapply these bindings in place so switching languages preserves edits and focus.
export function bindLabels(root) {
  const bindings = [];
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.nodeType === Node.TEXT_NODE) {
      const key = n.data.trim();
      if (key && !n.parentElement.matches("script,style,textarea"))
        bindings.push(() => {
          n.data = t(key);
        });
    } else {
      for (const attr of ["title", "aria-label", "placeholder"]) {
        const key = n.getAttribute(attr);
        if (key) {
          const hotkey = key.match(/^(Undo|Redo)( \(Ctrl.*\))$/);
          bindings.push(() =>
            n.setAttribute(attr, hotkey ? t(hotkey[1]) + hotkey[2] : t(key)),
          );
        }
      }
    }
  }
  const update = () => {
    for (const fn of bindings) fn();
  };
  update();
  return update;
}
