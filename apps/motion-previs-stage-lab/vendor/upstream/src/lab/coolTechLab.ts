/** Static cool-tech demo: no ComfyUI, no outbound network at runtime. */
export const isCoolTechLab =
  typeof import.meta !== 'undefined' &&
  (import.meta as ImportMeta & { env?: { VITE_COOL_TECH_LAB?: string } }).env?.VITE_COOL_TECH_LAB ===
    'true';