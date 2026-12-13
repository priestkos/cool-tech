export type FixtureSummary = {
  id: string
  title: string
  deltaPair?: boolean
}

export function parseFixtureCatalog(fixtures: FixtureSummary[]) {
  const gallery = fixtures.filter((f) => !f.id.includes('checkout-platform.head'))
  const deltaBase = fixtures.find((f) => f.id === 'checkout-platform.base.architecture.json')
  const deltaHead = fixtures.find((f) => f.id === 'checkout-platform.head.architecture.json')
  return { gallery, deltaBase, deltaHead }
}