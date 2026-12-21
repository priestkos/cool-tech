import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { CompiledInspectorSnapshot } from '@/lib/lab-types'

function CodeBlock({ text, tight }: { text: string; tight?: boolean }) {
  if (tight) {
    return (
      <pre className="w-full rounded-md border bg-muted/40 p-2 text-[11px] leading-snug whitespace-pre-wrap break-words font-mono">
        <code>{text || '—'}</code>
      </pre>
    )
  }
  return (
    <ScrollArea className="h-[min(36vh,320px)] w-full rounded-md border bg-muted/40">
      <pre className="p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-words font-mono">
        <code>{text || '—'}</code>
      </pre>
    </ScrollArea>
  )
}

const tabTriggerClass =
  'flex-none flex-initial shrink-0 px-2 py-1 h-auto min-h-7 whitespace-normal text-center leading-tight'

export function CodeInspector({ snapshot }: { snapshot: CompiledInspectorSnapshot | null }) {
  const meta = useMemo(() => {
    if (!snapshot) return null
    return [
      `hasVertexStage: ${snapshot.hasVertexStage}`,
      `maxDisplacement: ${snapshot.maxDisplacement}`,
      `hash: ${snapshot.hash || '—'}`,
      `usedInputs: ${snapshot.usedInputs.join(', ') || '—'}`,
      `uniforms: ${snapshot.uniforms.map((u) => `${u.name}:${u.type}`).join(', ') || '—'}`,
    ].join('\n')
  }, [snapshot])

  if (!snapshot) {
    return (
      <p className="text-sm text-muted-foreground">Compile a material preset to inspect generated code.</p>
    )
  }

  return (
    <div className="space-y-3" data-testid="code-inspector">
      <div className="flex flex-wrap gap-2">
        {snapshot.hasVertexStage ? <Badge>Vertex stage</Badge> : <Badge variant="outline">Surface only</Badge>}
        {snapshot.cpuStripped ? (
          <Badge variant="destructive">CPU source minified</Badge>
        ) : (
          <Badge variant="secondary">CPU via fn.toString()</Badge>
        )}
      </div>
      <CodeBlock text={meta ?? ''} tight />
      <Tabs defaultValue="wgsl" className="gap-3">
        <TabsList className="!h-auto !min-h-0 w-full max-w-full grid grid-cols-2 gap-1.5 p-2 sm:grid-cols-3 lg:grid-cols-5">
          <TabsTrigger value="wgsl" className={tabTriggerClass}>
            WGSL surface
          </TabsTrigger>
          <TabsTrigger value="wgsl-vertex" className={tabTriggerClass} disabled={!snapshot.wgslVertex}>
            WGSL vertex
          </TabsTrigger>
          <TabsTrigger value="glsl" className={tabTriggerClass}>
            GLSL 300 es
          </TabsTrigger>
          <TabsTrigger value="cpu" className={tabTriggerClass}>
            CPU surface
          </TabsTrigger>
          <TabsTrigger value="cpu-vertex" className={tabTriggerClass} disabled={!snapshot.evalVertexCpuSource}>
            CPU vertex
          </TabsTrigger>
        </TabsList>
        <div className="pt-1">
          <TabsContent value="wgsl" className="mt-0">
            <CodeBlock text={snapshot.wgslSurface} />
          </TabsContent>
          <TabsContent value="wgsl-vertex" className="mt-0">
            <CodeBlock text={snapshot.wgslVertex} />
          </TabsContent>
          <TabsContent value="glsl" className="mt-0">
            <CodeBlock text={snapshot.glsl} />
          </TabsContent>
          <TabsContent value="cpu" className="mt-0">
            <CodeBlock text={snapshot.cpuSource} />
          </TabsContent>
          <TabsContent value="cpu-vertex" className="mt-0">
            <CodeBlock text={snapshot.evalVertexCpuSource} />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  )
}