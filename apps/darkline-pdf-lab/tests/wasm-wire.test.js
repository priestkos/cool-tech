import { describe, expect, test } from "bun:test";
import {
  WIRE_HEADER_BYTES,
  WIRE_KIND_REPLY_ERR,
  WIRE_KIND_REPLY_OK,
  WIRE_KIND_REQUEST,
  decodeWireFrame,
  encodeWireFrame,
  isValidExportName,
  isValidWasmBytes,
} from "../web/snippets/rune-2a08aefe8541a981/src/platform/web/wasm_worker.js";

const WASM = Uint8Array.from([0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00]);

describe("Darkline WASM worker wire frames", () => {
  test("round-trips a request payload", () => {
    const payload = Uint8Array.from([9, 8, 7]);
    const frame = encodeWireFrame(WIRE_KIND_REQUEST, 42, payload);
    expect(frame.byteLength).toBe(WIRE_HEADER_BYTES + payload.byteLength);
    expect(decodeWireFrame(frame, 16)).toEqual({
      ok: true,
      kind: WIRE_KIND_REQUEST,
      requestId: 42,
      payload: frame.subarray(WIRE_HEADER_BYTES),
    });
  });

  test("rejects a zero request id on encode", () => {
    expect(() => encodeWireFrame(WIRE_KIND_REPLY_OK, 0, WASM)).toThrow(RangeError);
  });

  test("rejects truncated, magic, version, kind, reserved, and id errors", () => {
    const good = encodeWireFrame(WIRE_KIND_REPLY_ERR, 7, Uint8Array.from([1]));
    expect(decodeWireFrame(good.subarray(0, 8), 16)).toEqual({ ok: false, error: "too_short" });
    expect(decodeWireFrame("RW01", 16)).toEqual({ ok: false, error: "too_short" });

    const badMagic = good.slice();
    badMagic[0] = 0;
    expect(decodeWireFrame(badMagic, 16).error).toBe("bad_magic");

    const badVersion = good.slice();
    badVersion[4] = 2;
    expect(decodeWireFrame(badVersion, 16).error).toBe("unsupported_version");

    const badKind = good.slice();
    badKind[5] = 9;
    expect(decodeWireFrame(badKind, 16).error).toBe("invalid_kind");

    const reserved = good.slice();
    reserved[6] = 1;
    expect(decodeWireFrame(reserved, 16).error).toBe("non_zero_reserved");

    const zeroId = good.slice();
    new DataView(zeroId.buffer).setUint32(8, 0, true);
    expect(decodeWireFrame(zeroId, 16).error).toBe("zero_request_id");
  });

  test("rejects a declared length that does not match the body or the cap", () => {
    const frame = encodeWireFrame(WIRE_KIND_REQUEST, 3, Uint8Array.from([1, 2, 3, 4]));
    expect(decodeWireFrame(frame, 2)).toMatchObject({
      ok: false,
      error: "payload_too_large",
      requestId: 3,
      declared: 4,
    });

    const truncated = frame.subarray(0, frame.byteLength - 1);
    expect(decodeWireFrame(truncated, 16)).toMatchObject({
      ok: false,
      error: "length_mismatch",
      declared: 4,
      actual: 3,
    });
  });

  test("accepts WASM magic within the size cap and rejects other bytes", () => {
    expect(isValidWasmBytes(WASM, 8)).toBe(true);
    expect(isValidWasmBytes(WASM, 7)).toBe(false);
    expect(isValidWasmBytes(WASM.subarray(0, 4), 8)).toBe(false);
    expect(isValidWasmBytes(Uint8Array.from([0x00, 0x61, 0x73, 0x00, 1, 0, 0, 0]), 8)).toBe(false);
    expect(isValidWasmBytes([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0], 8)).toBe(false);
  });

  test("accepts identifier export names and rejects punctuation", () => {
    expect(isValidExportName("memory")).toBe(true);
    expect(isValidExportName("_alloc")).toBe(true);
    expect(isValidExportName("$call")).toBe(true);
    expect(isValidExportName("1bad")).toBe(false);
    expect(isValidExportName("has-dash")).toBe(false);
    expect(isValidExportName("")).toBe(false);
    expect(isValidExportName("a".repeat(129))).toBe(false);
  });
});
