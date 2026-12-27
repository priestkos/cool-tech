/** Minimal WASM exports needed for JSON entrypoint dispatch (cool-tech security patch). */

export type JsonFnName =
  | "export2_inspect"
  | "export2_process"
  | "export2_diff"
  | "export2_atlas"
  | "export2_contact_sheet"
  | "export2_gif"
  | "export2_apng"
  | "export2_check"
  | "export2_bundle_zip"
  | "export2_compile_nl"
  | "export2_explode";

export interface JsonWasmEntrypoints {
  export2_inspect(ptr: number, len: number): void;
  export2_process(ptr: number, len: number): void;
  export2_diff(ptr: number, len: number): void;
  export2_atlas(ptr: number, len: number): void;
  export2_contact_sheet(ptr: number, len: number): void;
  export2_gif(ptr: number, len: number): void;
  export2_apng(ptr: number, len: number): void;
  export2_check(ptr: number, len: number): void;
  export2_bundle_zip(ptr: number, len: number): void;
  export2_compile_nl(ptr: number, len: number): void;
  export2_explode(ptr: number, len: number): void;
}

export function invokeJsonWasmFn(
  ex: JsonWasmEntrypoints,
  fnName: JsonFnName,
  ptr: number,
  len: number,
): void {
  switch (fnName) {
    case "export2_inspect":
      ex.export2_inspect(ptr, len);
      break;
    case "export2_process":
      ex.export2_process(ptr, len);
      break;
    case "export2_diff":
      ex.export2_diff(ptr, len);
      break;
    case "export2_atlas":
      ex.export2_atlas(ptr, len);
      break;
    case "export2_contact_sheet":
      ex.export2_contact_sheet(ptr, len);
      break;
    case "export2_gif":
      ex.export2_gif(ptr, len);
      break;
    case "export2_apng":
      ex.export2_apng(ptr, len);
      break;
    case "export2_check":
      ex.export2_check(ptr, len);
      break;
    case "export2_bundle_zip":
      ex.export2_bundle_zip(ptr, len);
      break;
    case "export2_compile_nl":
      ex.export2_compile_nl(ptr, len);
      break;
    case "export2_explode":
      ex.export2_explode(ptr, len);
      break;
    default: {
      const unreachable: never = fnName;
      throw new Error(`unsupported export2 json fn: ${unreachable}`);
    }
  }
}