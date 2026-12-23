import { afterEach, describe, expect, test } from "bun:test";
import { clearStorage, loadFile, seedMemory } from "../web/ocr/ocr-storage.js";

const payload = new TextEncoder().encode("darkline-ocr-fixture");

async function sha256(bytes) {
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function fileFor(bytes, sha, extras = {}) {
  return {
    filename: "fixture.onnx",
    bytes: bytes.byteLength,
    sha256: sha,
    key: `${sha}-fixture.onnx`,
    url: "https://models.test/fixture.onnx",
    ...extras,
  };
}

afterEach(async () => {
  await clearStorage();
});

describe("OCR model download verification", () => {
  test("returns a verified memory copy without fetching", async () => {
    const sha = await sha256(payload);
    const file = fileFor(payload, sha);
    seedMemory({ [file.key]: payload });
    const original = globalThis.fetch;
    globalThis.fetch = () => {
      throw new Error("fetch should not run for a verified cache hit");
    };
    try {
      const loaded = await loadFile(file);
      expect([...loaded]).toEqual([...payload]);
    } finally {
      globalThis.fetch = original;
    }
  });

  test("rejects a truncated body and a SHA-256 mismatch", async () => {
    const sha = await sha256(payload);
    const original = globalThis.fetch;
    try {
      globalThis.fetch = async () => new Response(payload.subarray(0, 4));
      await expect(loadFile(fileFor(payload, sha))).rejects.toMatchObject({ code: "corrupt" });

      const other = new TextEncoder().encode("darkline-ocr-fixturf");
      globalThis.fetch = async () => new Response(other);
      await expect(loadFile(fileFor(other, sha))).rejects.toMatchObject({ code: "corrupt" });
    } finally {
      globalThis.fetch = original;
    }
  });

  test("maps HTTP failures and keeps an abort as AbortError", async () => {
    const sha = await sha256(payload);
    const original = globalThis.fetch;
    try {
      globalThis.fetch = async () => new Response("missing", { status: 404, statusText: "Not Found" });
      await expect(loadFile(fileFor(payload, sha))).rejects.toMatchObject({ code: "http" });

      globalThis.fetch = async () => {
        const error = new Error("aborted");
        error.name = "AbortError";
        throw error;
      };
      await expect(loadFile(fileFor(payload, sha))).rejects.toMatchObject({ name: "AbortError" });
    } finally {
      globalThis.fetch = original;
    }
  });
});
