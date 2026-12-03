import { describe, expect, it } from 'vitest';
import { coolTechLabFetch } from '../src/lab/coolTechLabGuards';

const LAB_ORIGIN = 'https://lab.example';

function fakeFetch() {
  const calls: Array<RequestInfo | URL> = [];
  const originalFetch = (async (input: RequestInfo | URL) => {
    calls.push(input);
    return new Response('orig', { status: 201 });
  }) as typeof fetch;
  return { calls, originalFetch };
}

async function call(
  input: RequestInfo | URL,
  origin = LAB_ORIGIN,
): Promise<{ response: Response; calls: Array<RequestInfo | URL> }> {
  const { calls, originalFetch } = fakeFetch();
  const response = await coolTechLabFetch(originalFetch, input, undefined, origin);
  return { response, calls };
}

describe('coolTechLabFetch', () => {
  it('passes blob and data URLs through to the original fetch', async () => {
    for (const href of ['blob:abc', 'data:image/png;base64,aaaa']) {
      const { response, calls } = await call(href);
      expect(calls).toEqual([href]);
      expect(response.status).toBe(201);
      expect(await response.text()).toBe('orig');
    }
  });

  it('stubs comfy workflow sync without calling fetch', async () => {
    const { calls, originalFetch } = fakeFetch();
    const response = await coolTechLabFetch(
      originalFetch,
      'https://lab.example/api/comfy-sync-workflows',
      undefined,
      LAB_ORIGIN,
    );
    expect(calls).toHaveLength(0);
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      syncedCount: 0,
      allPresent: true,
    });
  });

  it('stubs load-project with empty project fields', async () => {
    for (const href of [
      '/api/studio-storage/load-project',
      '/api/studio-storage/load-project?x=1',
    ]) {
      const { calls, originalFetch } = fakeFetch();
      const response = await coolTechLabFetch(originalFetch, href, undefined, LAB_ORIGIN);
      expect(calls).toHaveLength(0);
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toMatchObject({
        hasSavedProject: false,
        scenes: null,
        shotsById: null,
        castPool: null,
        customLibraryAssets: null,
        updatedAt: null,
      });
    }
  });

  it('stubs save and status without a scenes key', async () => {
    for (const path of ['save-project', 'save-model', 'status']) {
      const { calls, originalFetch } = fakeFetch();
      const response = await coolTechLabFetch(
        originalFetch,
        `/api/studio-storage/${path}`,
        undefined,
        LAB_ORIGIN,
      );
      expect(calls).toHaveLength(0);
      expect(response.status).toBe(200);
      const body = (await response.json()) as Record<string, unknown>;
      expect(body.hasSavedProject).toBe(false);
      expect(Object.prototype.hasOwnProperty.call(body, 'scenes')).toBe(false);
    }
  });

  it('rejects other studio-storage paths', async () => {
    for (const href of ['/api/studio-storage/load-project/extra', '/api/studio-storage/other']) {
      const { calls, originalFetch } = fakeFetch();
      const response = await coolTechLabFetch(originalFetch, href, undefined, LAB_ORIGIN);
      expect(calls).toHaveLength(0);
      expect(response.status).toBe(200);
      await expect(response.json()).resolves.toEqual({
        ok: false,
        error: 'studio-storage disabled in lab',
      });
    }
  });

  it('blocks external http(s) URLs and a case-different scheme', async () => {
    for (const href of [
      'https://evil.test/models/x.glb',
      'http://evil.test/x',
      'HTTPS://lab.example/models/a.glb',
    ]) {
      const { calls, originalFetch } = fakeFetch();
      const pending = coolTechLabFetch(originalFetch, href, undefined, LAB_ORIGIN);
      await expect(pending).rejects.toBeInstanceOf(Error);
      await expect(pending).rejects.toHaveProperty(
        'message',
        `cool-tech lab: blocked external fetch ${href}`,
      );
      expect(calls).toHaveLength(0);
    }
  });

  it('calls fetch for same-origin, prefix-sibling, userinfo, protocol-relative, and relative URLs', async () => {
    const hrefs = [
      'https://lab.example/models/a.glb',
      'https://lab.example.evil/models/x',
      'https://lab.example@evil.com/models/x',
      '//evil.com/models/x.glb',
      '/assets/local.png',
    ];
    for (const href of hrefs) {
      const { response, calls } = await call(href);
      expect(calls).toEqual([href]);
      expect(response.status).toBe(201);
      expect(await response.text()).toBe('orig');
    }
  });

  it('reads href from a URL and url from a Request', async () => {
    const blobUrl = new URL('blob:abc');
    const blob = await call(blobUrl);
    expect(blob.calls).toEqual([blobUrl]);
    expect(blob.response.status).toBe(201);
    expect(await blob.response.text()).toBe('orig');

    const request = new Request('https://evil.test/models/x.glb');
    const { calls, originalFetch } = fakeFetch();
    const pending = coolTechLabFetch(originalFetch, request, undefined, LAB_ORIGIN);
    await expect(pending).rejects.toHaveProperty(
      'message',
      `cool-tech lab: blocked external fetch ${request.url}`,
    );
    expect(calls).toHaveLength(0);
  });
});
