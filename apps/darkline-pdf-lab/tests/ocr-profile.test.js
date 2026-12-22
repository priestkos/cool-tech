import { afterEach, describe, expect, test } from "bun:test";
import { detectProfile } from "../web/ocr/ocr-bridge.js";

const originalNavigator = globalThis.navigator;
const originalMatchMedia = globalThis.matchMedia;

afterEach(() => {
  Object.defineProperty(globalThis, "navigator", { value: originalNavigator, configurable: true });
  globalThis.matchMedia = originalMatchMedia;
});

function stub({ ua, cores, memory, touch = 0, coarse = false }) {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { userAgent: ua, hardwareConcurrency: cores, deviceMemory: memory, maxTouchPoints: touch },
  });
  globalThis.matchMedia = () => ({ matches: coarse });
}

describe("OCR device profile", () => {
  test("gives a phone one worker and a smaller page budget", () => {
    stub({ ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", cores: 6, memory: 8 });
    const profile = detectProfile();
    expect(profile.mobile).toBe(true);
    expect(profile.maxWorkers).toBe(1);
    expect(profile.maxPixels).toBe(6_000_000);
  });

  test("treats a touch Mac and a coarse pointer as mobile", () => {
    stub({ ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", cores: 10, memory: 16, touch: 5 });
    expect(detectProfile().mobile).toBe(true);
    stub({ ua: "Mozilla/5.0 (X11; Linux x86_64)", cores: 16, memory: 16, coarse: true });
    expect(detectProfile().mobile).toBe(true);
  });

  test("lets a desktop use two or three workers", () => {
    stub({ ua: "Mozilla/5.0 (X11; Linux x86_64)", cores: 8, memory: 16 });
    const eight = detectProfile();
    expect(eight.mobile).toBe(false);
    expect(eight.maxWorkers).toBe(3);
    stub({ ua: "Mozilla/5.0 (X11; Linux x86_64)", cores: 6, memory: 8 });
    expect(detectProfile().maxWorkers).toBe(3);
    stub({ ua: "Mozilla/5.0 (X11; Linux x86_64)", cores: 4, memory: 16 });
    expect(detectProfile().mobile).toBe(true);
  });
});
