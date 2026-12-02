import { ForgeLab } from "@/features/forge/ForgeLab"
import { useForge } from "@/features/forge/useForge"

export default function App() {
  const api = useForge()

  return (
    <div className="mx-auto flex min-h-svh max-w-[1520px] flex-col gap-3 p-3 md:gap-4 md:p-4">
      <header className="space-y-1">
        <h1 className="text-lg font-semibold tracking-tight md:text-xl">Svgt Component Forge</h1>
        <p className="max-w-3xl text-xs text-muted-foreground">
          Client-side lab around real <code className="text-[10px]">@svgt/core@0.1.0</code> (pheralb/svgt, MIT). Paste
          or drop SVG, tune transform options, and copy framework components — React, Vue, Svelte, Angular, Astro, Web
          Components.
        </p>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <ForgeLab api={api} />
      </main>
    </div>
  )
}