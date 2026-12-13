export type DeltaModule = {
  compareArchitecture: (
    base: Record<string, unknown>,
    head: Record<string, unknown>,
    evidence?: Record<string, unknown>,
  ) => {
    changes: {
      components: unknown[]
      connections: unknown[]
      boundaries: unknown[]
    }
  }
  architectureDeltaChangeRows: (receipt: {
    changes: {
      components: unknown[]
      connections: unknown[]
      boundaries: unknown[]
    }
  }) => Array<Record<string, unknown>>
}

export async function loadArchitectureDelta(): Promise<DeltaModule> {
  // @ts-expect-error vendored ESM has no TypeScript declarations in this package
  return import('../../node_modules/archify-upstream/delta/architecture-delta.mjs')
}