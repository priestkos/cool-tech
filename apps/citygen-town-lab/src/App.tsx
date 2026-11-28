import { useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { AboutCredits } from "@/features/citylab/AboutCredits"
import { CityViewport, type CityViewportHandle } from "@/features/citylab/CityViewport"
import { ControlPanel } from "@/features/citylab/ControlPanel"
import { DataPanel } from "@/features/citylab/DataPanel"
import { useCityLab } from "@/features/citylab/useCityLab"

export default function App() {
  const lab = useCityLab()
  const viewportRef = useRef<CityViewportHandle>(null)
  const [flyActive, setFlyActive] = useState(false)

  return (
    <div className="min-h-dvh bg-background text-foreground">
      <a
        href="#lab-main"
        className="focus:bg-primary sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:px-3 focus:py-2 focus:text-primary-foreground"
      >
        Skip to controls
      </a>

      <header className="border-b border-border/60 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                Citygen Town Lab
              </h1>
              <Badge variant="outline">citygen 0.1.0</Badge>
              <Badge variant="secondary">three 0.169.0</Badge>
            </div>
            <p className="text-muted-foreground max-w-2xl text-xs sm:text-sm">
              Procedural towns from the real MIT npm package — fully offline at runtime.
            </p>
          </div>
          <AboutCredits />
        </div>
      </header>

      <main
        id="lab-main"
        className="mx-auto grid w-full max-w-7xl gap-4 px-4 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,22rem)] lg:gap-6 lg:py-6"
      >
        <Card className="overflow-hidden border-border/70 lg:row-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Town preview</CardTitle>
            <CardDescription className="text-xs">
              WebGL meshes from <code className="text-xs">buildCityMeshes</code> layers
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <CityViewport
              ref={viewportRef}
              city={lab.city}
              mesh={lab.settings.mesh}
              trees={lab.settings.trees}
              showZoning={lab.settings.showZoning}
            />
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Generate</CardTitle>
            <CardDescription className="text-xs">Seed, character, size, density, mesh toggles</CardDescription>
          </CardHeader>
          <CardContent>
            <ScrollArea className="max-h-[min(70vh,640px)] pr-3">
              <ControlPanel
                lab={lab}
                flyActive={flyActive}
                onCamera={(p) => viewportRef.current?.applyPreset(p)}
                onFlyStart={() => {
                  setFlyActive(true)
                  viewportRef.current?.startFlyThrough()
                }}
                onFlyStop={() => {
                  setFlyActive(false)
                  viewportRef.current?.stopFlyThrough()
                }}
              />
            </ScrollArea>
          </CardContent>
        </Card>

        <Card className="border-border/70 bg-card/95 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Data</CardTitle>
            <CardDescription className="text-xs">Counts, minimap, export & share</CardDescription>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="stats">
              <TabsList className="mb-3 w-full">
                <TabsTrigger value="stats" className="flex-1">
                  Stats
                </TabsTrigger>
                <TabsTrigger value="export" className="flex-1">
                  Export
                </TabsTrigger>
              </TabsList>
              <TabsContent value="stats">
                <DataPanel lab={lab} viewportRef={viewportRef} />
              </TabsContent>
              <TabsContent value="export">
                <DataPanel lab={lab} viewportRef={viewportRef} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </main>
    </div>
  )
}