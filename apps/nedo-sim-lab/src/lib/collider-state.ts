import type { ColliderEntry } from '../scenes/scene-types.ts'

/** Lab-side mirror of collider on/off for UI; delegates to scene handles. */
export class ColliderToggleState {
  private entries: ColliderEntry[] = []

  setEntries(entries: ColliderEntry[]): void {
    this.entries = entries.map((e) => ({ ...e }))
  }

  list(): ColliderEntry[] {
    return this.entries.map((e) => ({
      label: e.label,
      enabled: e.enabled,
      setEnabled: e.setEnabled,
    }))
  }

  toggle(label: string, enabled: boolean): void {
    const entry = this.entries.find((c) => c.label === label)
    if (!entry) return
    entry.enabled = enabled
    entry.setEnabled(enabled)
  }
}