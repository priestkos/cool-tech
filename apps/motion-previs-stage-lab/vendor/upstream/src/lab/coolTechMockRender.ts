import type { ShotSpec } from '../types/shotspec';

export interface CoolTechMockRenderPayload {
  mode: 'cool-tech-mock-comfyui';
  engine: string;
  shotSpec: ShotSpec;
  templateId: string;
  promptExcerpt: string;
  note: string;
}

export function buildMockRenderPayload(input: {
  engine: string;
  shotSpec: ShotSpec;
  templateId: string;
  prompt: string;
}): CoolTechMockRenderPayload {
  return {
    mode: 'cool-tech-mock-comfyui',
    engine: input.engine,
    shotSpec: input.shotSpec,
    templateId: input.templateId,
    promptExcerpt: input.prompt.slice(0, 500),
    note:
      'Mock render only — no ComfyUI server. This JSON is what the studio would queue in a local ComfyUI session.',
  };
}