const cardIntensity = new Map<string, number>()

export function setCardIntensity(cardId: string, value: number): void {
  cardIntensity.set(cardId, value)
}

export function getCardIntensity(cardId: string): number {
  return cardIntensity.get(cardId) ?? 1
}

export function applyIntensityForCard(cardId: string): void {
  const fx = window.SakugaFX
  if (!fx) return
  fx.tune.fxScale = getCardIntensity(cardId)
  fx.applyTune()
}

export function installIntensityCapture(card: HTMLElement, cardId: string): void {
  const apply = () => applyIntensityForCard(cardId)
  card.addEventListener('pointerdown', apply, true)
  card.addEventListener('focusin', apply, true)
  card.addEventListener('keydown', apply, true)
}