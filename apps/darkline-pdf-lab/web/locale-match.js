// The tags with a locale file beside the page; English has none (crates/i18n/build.rs).
export const LOCALES = ["ar", "de", "es", "fr", "hi", "id", "it", "ja", "ko", "pt-BR", "ru", "tr", "zh-Hans", "zh-Hant"];

/** The tag one of our files uses for a browser or stored tag, or null (`reader_i18n::pick`'s
 *  rules: a script or region tells the Chinese, `pt` is Brazilian, Java's `in` is `id`). */
export function matchTag(tag) {
  if (typeof tag !== "string") return null;
  const bare = tag.split(/[.@]/)[0];
  const parts = bare.split(/[-_]/);
  const language = (parts.shift() ?? "").toLowerCase();
  if (language === "" || language === "c" || language === "posix") return null;
  const rest = parts.map((p) => p.toLowerCase());
  const script = rest.find((p) => p.length === 4);
  const region = rest.find((p) => p.length === 2 || (p.length === 3 && /^[0-9]+$/.test(p)));
  if (language === "en") return "en";
  let want = language;
  if (language === "zh") want = script === "hant" || (!script && ["tw", "hk", "mo"].includes(region)) ? "zh-Hant" : "zh-Hans";
  else if (language === "pt") want = "pt-BR";
  else if (language === "in") want = "id";
  return LOCALES.find((entry) => entry.toLowerCase() === want.toLowerCase()) ?? null;
}

/** Settings' language, from `localStorage["reader-app:<scope>:settings:v1"]` (src/store/web.rs). */
export function storedLanguage() {
  try {
    const storage = globalThis.localStorage;
    if (!storage) return null;
    const base = globalThis.document?.baseURI || globalThis.location?.href;
    const scope = base ? new URL("./", base).pathname : "/";
    let text = storage.getItem(`reader-app:${scope}:settings:v1`);
    if (text == null) {
      // The site moved: the last stored settings entry has the choice.
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key?.startsWith("reader-app:") && key.endsWith(":settings:v1")) {
          text = storage.getItem(key);
          break;
        }
      }
    }
    const found = text && /^\s*language\s*=\s*"([^"]*)"/m.exec(text);
    return found ? found[1] : null;
  } catch {
    return null;
  }
}

/** The locale file to fetch: Settings' choice, else the first of the browser's languages we
 *  have; null for English. */
export function preferredLocale() {
  const chosen = storedLanguage();
  const tags = chosen ? [chosen] : Array.isArray(navigator?.languages) && navigator.languages.length > 0 ? navigator.languages : [navigator?.language];
  for (const tag of tags) {
    const match = matchTag(tag);
    if (match !== null) return match === "en" ? null : match;
  }
  return null;
}
