import { describe, expect, test } from "bun:test";

globalThis.navigator = { languages: ["en-US"] };
globalThis.document = { documentElement: { lang: "" }, title: "" };
globalThis.localStorage = {
  getItem() {
    return null;
  },
  setItem() {},
};

const { resolveLanguage } = await import("../src/i18n.js");

describe("language resolution", () => {
  test("maps Portuguese and simplified Chinese, and falls back to English", () => {
    expect(resolveLanguage(["pt-PT", "en"])).toBe("pt-BR");
    expect(resolveLanguage(["zh-CN"])).toBe("zh-Hans");
    expect(resolveLanguage(["zh-Hans-CN"])).toBe("zh-Hans");
    expect(resolveLanguage(["ja-JP"])).toBe("ja");
    expect(resolveLanguage(["ko"])).toBe("ko");
    expect(resolveLanguage(["fr-FR", "de"])).toBe("en");
    expect(resolveLanguage([])).toBe("en");
  });

  test("does not treat Traditional Chinese tags as simplified Chinese", () => {
    expect(resolveLanguage(["zh-TW"])).toBe("en");
    expect(resolveLanguage(["zh-HK", "ja"])).toBe("ja");
    expect(resolveLanguage(["zh-Hant", "es"])).toBe("es");
  });
});
