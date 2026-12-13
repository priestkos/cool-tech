import { useMemo, useState } from 'react'
import { SveditLabShell } from '@/components/SveditLabShell.tsx'
import { Button } from '@/components/ui/button.tsx'
import { getPresetDocument, listPresets, type LabPresetId } from '@/lib/presets.ts'

export function App() {
  const presets = useMemo(() => listPresets(), [])
  const [presetId, setPresetId] = useState<LabPresetId>('intro')
  const [shellKey, setShellKey] = useState('intro-0')

  function loadPreset(id: LabPresetId) {
    setPresetId(id)
    setShellKey(`${id}-${Date.now()}`)
  }

  const initialDocument = useMemo(() => getPresetDocument(presetId), [presetId, shellKey])

  return (
    <div className="lab-root">
      <header className="lab-header">
        <div>
          <p className="font-semibold text-sm tracking-tight">Svedit Canvas Lab</p>
          <p className="text-muted-foreground text-xs">@svedit/react 0.16.0 — in-place canvas editing</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {presets.map((preset) => (
            <Button
              key={preset.id}
              type="button"
              size="sm"
              variant={preset.id === presetId ? 'default' : 'outline'}
              data-testid={`preset-${preset.id}`}
              onClick={() => loadPreset(preset.id)}
            >
              {preset.label}
            </Button>
          ))}
        </div>
      </header>
      <main className="lab-main">
        <SveditLabShell key={shellKey} initialDocument={initialDocument} />
      </main>
    </div>
  )
}