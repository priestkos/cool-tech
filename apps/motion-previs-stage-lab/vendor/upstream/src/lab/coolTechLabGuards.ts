import { isCoolTechLab } from './coolTechLab';

/** Block outbound HTTP and stub studio-storage API for static Pages demo. */
export async function coolTechLabFetch(
  originalFetch: typeof fetch,
  input: RequestInfo | URL,
  init: RequestInit | undefined,
  origin: string,
): Promise<Response> {
  const href =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url;

  if (href.startsWith('blob:') || href.startsWith('data:')) {
    return originalFetch(input, init);
  }

  if (href.includes('/api/comfy-sync-workflows')) {
    return new Response(
      JSON.stringify({
        ok: true,
        comfyWorkflowsDir: '(static lab)',
        syncedCount: 0,
        totalCount: 0,
        allPresent: true,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }

  if (href.includes('/api/studio-storage/')) {
    const path = href.split('/api/studio-storage/')[1]?.split('?')[0] ?? '';
    const emptyStatus = {
      ok: true,
      storageDir: '(browser lab)',
      defaultStorageDir: '(browser lab)',
      subfolders: { models: '', scenes: '', references: '', renders: '' },
      stats: {
        modelsCount: 0,
        modelsBytes: 0,
        scenesCount: 0,
        shotsCount: 0,
        scenesBytes: 0,
        referencesCount: 0,
        referencesBytes: 0,
        rendersCount: 0,
        rendersBytes: 0,
        totalBytes: 0,
        lastSyncedAt: null,
      },
    };
    if (path === 'load-project') {
      return new Response(
        JSON.stringify({
          ...emptyStatus,
          hasSavedProject: false,
          scenes: null,
          shotsById: null,
          castPool: null,
          customLibraryAssets: null,
          updatedAt: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (path === 'save-project' || path === 'save-model' || path === 'status') {
      return new Response(JSON.stringify({ ...emptyStatus, hasSavedProject: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: false, error: 'studio-storage disabled in lab' }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (/^https?:\/\//i.test(href)) {
    if (!href.startsWith(origin)) {
      return Promise.reject(new Error(`cool-tech lab: blocked external fetch ${href}`));
    }
  }

  return originalFetch(input, init);
}

/** Block outbound HTTP and stub studio-storage API for static Pages demo. */
export function installCoolTechLabGuards(): void {
  if (!isCoolTechLab || typeof window === 'undefined' || typeof window.fetch !== 'function') {
    return;
  }

  const originalFetch = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    return coolTechLabFetch(originalFetch, input, init, window.location.origin);
  };
}
