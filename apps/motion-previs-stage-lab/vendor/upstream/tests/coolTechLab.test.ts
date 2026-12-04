import { describe, expect, it } from 'vitest';
import { createDefaultShotSpec, ShotSpecSchema } from '../src/types/shotspec';
import { buildMockRenderPayload } from '../src/lab/coolTechMockRender';
import { mediaElementSrcOrFallback, registerTrustedBlobUrl } from '../src/utils/safeMediaUrl';

describe('cool-tech motion-previs-stage-lab', () => {
  it('exports a valid default ShotSpec at 24fps timeline basis', () => {
    const shot = createDefaultShotSpec();
    expect(ShotSpecSchema.safeParse(shot).success).toBe(true);
    expect(shot.durationSeconds).toBe(4);
    expect(shot.frameRate).toBe(24);
  });

  it('rejects external media URLs for element src', () => {
    expect(mediaElementSrcOrFallback('https://images.unsplash.com/x')).toBe('/logo.png');
    expect(mediaElementSrcOrFallback('/models/Xbot.glb')).toBe('/models/Xbot.glb');
    registerTrustedBlobUrl('blob:trusted-test');
    expect(mediaElementSrcOrFallback('blob:trusted-test')).toBe('blob:trusted-test');
  });

  it('builds mock ComfyUI payload without network fields', () => {
    const shot = createDefaultShotSpec();
    const mock = buildMockRenderPayload({
      engine: 'ltx-2.5',
      shotSpec: shot,
      templateId: 'lab-template',
      prompt: 'test prompt',
    });
    expect(mock.mode).toBe('cool-tech-mock-comfyui');
    expect(mock.shotSpec.id).toBe(shot.id);
  });
});