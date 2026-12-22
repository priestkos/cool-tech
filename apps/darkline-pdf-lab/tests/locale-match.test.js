import { describe, expect, test } from "bun:test";
import { matchTag, preferredLocale, storedLanguage } from "../web/locale-match.js";

function install({ stored, languages, language, href = "https://example.test/apps/darkline-pdf-lab/" } = {}) {
  const data = new Map(Object.entries(stored ?? {}));
  globalThis.localStorage = {
    get length() {
      return data.size;
    },
    key(index) {
      return [...data.keys()][index] ?? null;
    },
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
  };
  globalThis.document = { baseURI: href };
  globalThis.location = { href };
  globalThis.navigator = { languages, language };
}

describe("Darkline locale matching", () => {
  test("maps browser tags onto shipped locale files", () => {
    expect(matchTag("en-US")).toBe("en");
    expect(matchTag("pt-PT")).toBe("pt-BR");
    expect(matchTag("in")).toBe("id");
    expect(matchTag("zh")).toBe("zh-Hans");
    expect(matchTag("zh-CN")).toBe("zh-Hans");
    expect(matchTag("zh-Hans")).toBe("zh-Hans");
    expect(matchTag("zh-TW")).toBe("zh-Hant");
    expect(matchTag("zh-HK")).toBe("zh-Hant");
    expect(matchTag("zh-Hant-TW")).toBe("zh-Hant");
    expect(matchTag("de-DE")).toBe("de");
    expect(matchTag("ja_JP.UTF-8")).toBe("ja");
  });

  test("rejects empty, POSIX, unknown, and non-string tags", () => {
    expect(matchTag("")).toBe(null);
    expect(matchTag("C")).toBe(null);
    expect(matchTag("POSIX")).toBe(null);
    expect(matchTag("xx-YY")).toBe(null);
    expect(matchTag(null)).toBe(null);
    expect(matchTag(12)).toBe(null);
  });

  test("prefers the stored language and treats English as no locale file", () => {
    install({
      stored: { "reader-app:/apps/darkline-pdf-lab/:settings:v1": 'language = "zh-TW"\n' },
      languages: ["de"],
    });
    expect(storedLanguage()).toBe("zh-TW");
    expect(preferredLocale()).toBe("zh-Hant");

    install({
      stored: { "reader-app:/apps/darkline-pdf-lab/:settings:v1": 'language = "en"\n' },
      languages: ["de"],
    });
    expect(preferredLocale()).toBe(null);
  });

  test("falls back to the first matching browser language", () => {
    install({ stored: {}, languages: ["xx", "pt-PT", "de"] });
    expect(preferredLocale()).toBe("pt-BR");
    install({ stored: {}, languages: ["en-GB", "de"] });
    expect(preferredLocale()).toBe(null);
  });
});
