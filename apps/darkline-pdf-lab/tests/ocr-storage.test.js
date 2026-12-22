import { describe, expect, test } from "bun:test";
import { packBytes, resolvePack } from "../web/ocr/ocr-storage.js";

describe("OCR model packs", () => {
  test("resolves the tiny pack to hashed model URLs", () => {
    const pack = resolvePack();
    expect(pack.files).toHaveLength(4);
    expect(pack.det.onnx.url).toContain(pack.det.onnx.sha256);
    expect(pack.det.onnx.url).toContain(pack.det.onnx.filename);
    expect(packBytes()).toBe(927431 + 883 + 2253959 + 55571);
  });

  test("adds Arabic and orientation files without dropping the base pair", () => {
    const arabic = resolvePack({ extraPacks: ["arabic"] });
    expect(arabic.extra).toHaveLength(1);
    expect(arabic.extra[0].languages).toContain("ar");
    expect(arabic.files.length).toBeGreaterThan(4);

    const oriented = resolvePack({ orientation: true });
    expect(oriented.orientation.filename).toContain("doc_ori");
    expect(packBytes({ pack: "cjk" })).toBeGreaterThan(packBytes());
  });

  test("rejects unknown packs and incomplete custom manifests", () => {
    expect(() => resolvePack({ pack: "huge" })).toThrow("unknown model pack huge");
    expect(() => resolvePack({ extraPacks: ["nope"] })).toThrow("unknown model pack nope");
    expect(() =>
      resolvePack({
        files: [
          { use: "det", filename: "d.onnx", sha256: "aa", bytes: 1 },
          { use: "det-yml", filename: "d.yml", sha256: "bb", bytes: 1 },
        ],
      }),
    ).toThrow("a model set needs a detection and a recognition model, with their YAML");
    expect(() => resolvePack({ files: [{ use: "sidecar", filename: "x", sha256: "cc", bytes: 1 }] })).toThrow(
      "unknown file use sidecar",
    );
  });

  test("builds a custom pack from a flat file list", () => {
    const pack = resolvePack({
      files: [
        { use: "det", filename: "d.onnx", sha256: "aa", bytes: 10 },
        { use: "det-yml", filename: "d.yml", sha256: "bb", bytes: 2 },
        { use: "rec", filename: "r.onnx", sha256: "cc", bytes: 20 },
        { use: "rec-yml", filename: "r.yml", sha256: "dd", bytes: 3 },
      ],
      baseUrl: "https://models.test/ocr",
    });
    expect(pack.files).toHaveLength(4);
    expect(pack.det.onnx.url).toBe("https://models.test/ocr/aa/d.onnx");
    expect(packBytes({
      files: [
        { use: "det", filename: "d.onnx", sha256: "aa", bytes: 10 },
        { use: "det-yml", filename: "d.yml", sha256: "bb", bytes: 2 },
        { use: "rec", filename: "r.onnx", sha256: "cc", bytes: 20 },
        { use: "rec-yml", filename: "r.yml", sha256: "dd", bytes: 3 },
      ],
    })).toBe(35);
  });
});
