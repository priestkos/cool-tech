import { EvaShell } from '@components/evangelion/shell'
import { useState } from 'react'
import type { EvaTheme } from '@components/evangelion/theme'
import { ControlRoomDashboard } from '@/components/ControlRoomDashboard'

export default function App() {
  const [theme, setTheme] = useState<EvaTheme>('original')

  return (
    <div className="lab-chrome min-h-dvh bg-zinc-950 text-zinc-100" data-testid="lab-shell">
      <header className="border-b border-zinc-800 px-4 py-2 text-xs tracking-wide text-zinc-400">
        Cool Tech Lab · Evangelion UI Control Room · static demo (MIT registry snapshot)
      </header>
      <EvaShell theme={theme} postProcessing={false} className="control-room-shell">
        <ControlRoomDashboard theme={theme} onThemeChange={setTheme} />
      </EvaShell>
    </div>
  )
}