import { BuildingLabApp } from '@/features/lab/BuildingLabApp'

export default function App() {
  return (
    <main className="bg-background text-foreground mx-auto flex h-dvh max-w-[1440px] flex-col overflow-hidden">
      <BuildingLabApp />
    </main>
  )
}