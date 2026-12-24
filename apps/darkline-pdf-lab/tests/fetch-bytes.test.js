import { afterEach, describe, expect, test } from "bun:test";
import { fetchBytes } from "../web/snippets/rune-2a08aefe8541a981/src/platform/web/platform.js";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Darkline fetchBytes size and abort gates", () => {
  test("returns a body that stays within the cap", async () => {
    const payload = new TextEncoder().encode("darkline");
    globalThis.fetch = async () => new Response(payload);
    const bytes = await fetchBytes("https://reader.test/font.bin", 32, 1000);
    expect([...bytes]).toEqual([...payload]);
  });

  test("rejects an invalid cap or timeout before fetching", async () => {
    globalThis.fetch = () => {
      throw new Error("fetch should not run");
    };
    await expect(fetchBytes("https://reader.test/a", -1, 1000)).rejects.toBeInstanceOf(RangeError);
    await expect(fetchBytes("https://reader.test/a", Number.NaN, 1000)).rejects.toBeInstanceOf(RangeError);
    await expect(fetchBytes("https://reader.test/a", 8, 0)).rejects.toBeInstanceOf(RangeError);
  });

  test("rejects a Content-Length above the cap without reading the body", async () => {
    let cancelled = false;
    globalThis.fetch = async () => {
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(new Uint8Array(4));
        },
        cancel() {
          cancelled = true;
        },
      });
      return new Response(stream, { headers: { "Content-Length": "64" } });
    };
    await expect(fetchBytes("https://reader.test/big.bin", 16, 1000)).rejects.toMatchObject({
      runeLimit: true,
    });
    expect(cancelled).toBe(true);
  });

  test("rejects a streamed body that grows past the cap", async () => {
    globalThis.fetch = async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(new Uint8Array(12));
            controller.enqueue(new Uint8Array(12));
            controller.close();
          },
        }),
      );
    await expect(fetchBytes("https://reader.test/stream.bin", 16, 1000)).rejects.toMatchObject({
      runeLimit: true,
    });
  });

  test("surfaces HTTP errors and an already-aborted signal", async () => {
    globalThis.fetch = async () => new Response("nope", { status: 404 });
    await expect(fetchBytes("https://reader.test/missing.bin", 32, 1000)).rejects.toThrow("HTTP 404");

    const signal = AbortSignal.abort("stopped");
    globalThis.fetch = () => {
      throw new Error("fetch should not run after abort");
    };
    await expect(fetchBytes("https://reader.test/a", 8, 1000, signal)).rejects.toMatchObject({
      name: "AbortError",
    });
  });
});
