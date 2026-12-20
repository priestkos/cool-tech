import { useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { CompiledInspectorSnapshot } from '@/lib/lab-types'

function CodeBlock({ text }: { text: string }) {
  return (
    <ScrollArea className="h-[min(42vh,360px)] w-full rounded-md border bg-muted/40">
      <pre className="p-3 text-[11px] leading-relaxed whitespace-pre-wrap break-words font-mono">
        <code>{text || '—'}</code>
      </pre>
    </ScrollArea>
  )
}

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
      <CodeBlock text={meta ?? ''} />
      <Tabs defaultValue="wgsl">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="wgsl">WGSL surface</TabsTrigger>
          <TabsTrigger value="wgsl-vertex" disabled={!snapshot.wgslVertex}>
            WGSL vertex
          </TabsTrigger>
          <TabsTrigger value="glsl">GLSL 300 es</TabsTrigger>
          <TabsTrigger value="cpu">CPU surface</TabsTrigger>
          <TabsTrigger value="cpu-vertex" disabled={!snapshot.evalVertexCpuSource}>
            CPU vertex
          </TabsTrigger>
        </TabsList>
        <TabsContent value="wgsl">
          <CodeBlock text={snapshot.wgslSurface} />
        </TabsContent>
        <TabsContent value="wgsl-vertex">
          <CodeBlock text={snapshot.wgslVertex} />
        </TabsContent>
        <TabsContent value="glsl">
          <CodeBlock text={snapshot.glsl} />
        </TabsContent>
        <TabsContent value="cpu">
          <CodeBlock text={snapshot.cpuSource} />
        </TabsContent>
        <TabsContent value="cpu-vertex">
          <CodeBlock text={snapshot.evalVertexCpuSource} />
        </TabsContent>
      </Tabs>
    </div>
  )
}