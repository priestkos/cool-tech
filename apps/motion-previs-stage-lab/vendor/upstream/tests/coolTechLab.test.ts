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

  it('truncates mock render prompts to 500 characters and keeps the shot object', () => {
    const shot = createDefaultShotSpec();
    const longPrompt = 'a'.repeat(600);
    const long = buildMockRenderPayload({
      engine: 'ltx-2.5',
      shotSpec: shot,
      templateId: 'lab-template',
      prompt: longPrompt,
    });
    expect(long.promptExcerpt).toHaveLength(500);
    expect(long.promptExcerpt).toBe(longPrompt.slice(0, 500));
    expect(long.mode).toBe('cool-tech-mock-comfyui');
    expect(long.shotSpec).toBe(shot);

    const exactPrompt = 'b'.repeat(500);
    const exact = buildMockRenderPayload({
      engine: 'ltx-2.5',
      shotSpec: shot,
      templateId: 'lab-template',
      prompt: exactPrompt,
    });
    expect(exact.promptExcerpt).toHaveLength(500);
    expect(exact.promptExcerpt).toBe(exactPrompt);
    expect(exact.mode).toBe('cool-tech-mock-comfyui');
    expect(exact.shotSpec).toBe(shot);

    const empty = buildMockRenderPayload({
      engine: 'ltx-2.5',
      shotSpec: shot,
      templateId: 'lab-template',
      prompt: '',
    });
    expect(empty.promptExcerpt).toBe('');
    expect(empty.mode).toBe('cool-tech-mock-comfyui');
    expect(empty.shotSpec).toBe(shot);
  });
});