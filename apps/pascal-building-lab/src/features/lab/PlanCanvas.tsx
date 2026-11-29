import type { AnyNode, AnyNodeId } from '@pascal-app/core'
import { useScene } from '@pascal-app/core'
import { useCallback, useMemo, useRef, useState } from 'react'

import { GRID_STEP, snapPoint } from '@/pascal/scene-utils'

const VIEW = 24
const PAD = 1

export type LabTool = 'select' | 'wall' | 'door' | 'window'

type Props = {
  tool: LabTool
  selectedWallId: string | null
  onSelectWall: (id: string | null) => void
  onWallSegment: (start: [number, number], end: [number, number]) => void
  onOpening: (wallId: string, point: [number, number]) => void
}

export function PlanCanvas({
  tool,
  selectedWallId,
  onSelectWall,
  onWallSegment,
  onOpening,
}: Props) {
  const nodes = useScene((s) => s.nodes)
  const walls = useMemo(
    () =>
      Object.values(nodes).filter(
        (n): n is AnyNode & { type: 'wall'; id: string; start: [number, number]; end: [number, number] } =>
          n.type === 'wall',
      ),
    [nodes],
  )
  const openings = useMemo(
    () =>
      Object.values(nodes).filter(
        (n): n is AnyNode & { type: 'door' | 'window'; id: string; wallId?: string; position?: [number, number, number] } =>
          n.type === 'door' || n.type === 'window',
      ),
    [nodes],
  )

  const [draftStart, setDraftStart] = useState<[number, number] | null>(null)
  const [cursor, setCursor] = useState<[number, number] | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)

  const worldFromEvent = useCallback((clientX: number, clientY: number): [number, number] | null => {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    const w = rect.width
    const h = rect.height
    const scale = Math.min(w, h) / VIEW
    const x = (clientX - rect.left - PAD * scale) / scale
    const z = (h - (clientY - rect.top) - PAD * scale) / scale
    return snapPoint(x, z)
  }, [])

  const handlePointer = (clientX: number, clientY: number) => {
    const pt = worldFromEvent(clientX, clientY)
    if (!pt) return
    setCursor(pt)

    if (tool === 'wall') {
      if (!draftStart) {
        setDraftStart(pt)
        return
      }
      onWallSegment(draftStart, pt)
      setDraftStart(null)
      return
    }

    if (tool === 'select') {
      const hit = walls.find((wall) => {
        const dx = wall.end[0] - wall.start[0]
        const dz = wall.end[1] - wall.start[1]
        const len = Math.hypot(dx, dz)
        if (len < 1e-6) return false
        const t = ((pt[0] - wall.start[0]) * dx + (pt[1] - wall.start[1]) * dz) / (len * len)
        if (t < 0 || t > 1) return false
        const px = wall.start[0] + t * dx
        const pz = wall.start[1] + t * dz
        return Math.hypot(px - pt[0], pz - pt[1]) < 0.35
      })
      onSelectWall(hit?.id ?? null)
      return
    }

    if ((tool === 'door' || tool === 'window') && selectedWallId) {
      onOpening(selectedWallId, pt)
    }
  }

  const gridLines = []
  for (let i = 0; i <= VIEW; i += GRID_STEP) {
    gridLines.push(i)
  }

  return (
    <svg
      ref={svgRef}
      className="h-full w-full touch-none bg-muted/30"
      role="img"
      aria-label="2D floor plan grid"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        handlePointer(e.clientX, e.clientY)
      }}
      onPointerMove={(e) => {
        const pt = worldFromEvent(e.clientX, e.clientY)
        if (pt) setCursor(pt)
      }}
    >
      <defs>
        <pattern id="minorGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeOpacity="0.08" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#minorGrid)" className="text-border" />
      {gridLines.map((g) => (
        <g key={g}>
          <line x1={`${(g / VIEW) * 100}%`} y1="0" x2={`${(g / VIEW) * 100}%`} y2="100%" stroke="currentColor" strokeOpacity="0.06" />
          <line x1="0" y1={`${(g / VIEW) * 100}%`} x2="100%" y2={`${(g / VIEW) * 100}%`} stroke="currentColor" strokeOpacity="0.06" />
        </g>
      ))}
      {walls.map((wall) => {
        const selected = wall.id === selectedWallId
        return (
          <line
            key={wall.id}
            x1={`${(wall.start[0] / VIEW) * 100}%`}
            y1={`${100 - (wall.start[1] / VIEW) * 100}%`}
            x2={`${(wall.end[0] / VIEW) * 100}%`}
            y2={`${100 - (wall.end[1] / VIEW) * 100}%`}
            stroke={selected ? 'var(--primary)' : 'var(--foreground)'}
            strokeWidth={selected ? 4 : 3}
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            aria-hidden
          />
        )
      })}
      {openings.map((node) => {
        const host = node.wallId ? nodes[node.wallId as AnyNodeId] : undefined
        if (!host || host.type !== 'wall') return null
        const along = node.position?.[0] ?? 0
        const dx = host.end[0] - host.start[0]
        const dz = host.end[1] - host.start[1]
        const len = Math.hypot(dx, dz)
        const t = len > 0 ? along / len : 0
        const wx = host.start[0] + dx * t
        const wz = host.start[1] + dz * t
        return (
          <circle
            key={node.id}
            cx={`${(wx / VIEW) * 100}%`}
            cy={`${100 - (wz / VIEW) * 100}%`}
            r={6}
            fill={node.type === 'door' ? 'var(--accent)' : 'var(--primary)'}
            vectorEffect="non-scaling-stroke"
            aria-hidden
          />
        )
      })}
      {draftStart && cursor && tool === 'wall' && (
        <line
          x1={`${(draftStart[0] / VIEW) * 100}%`}
          y1={`${100 - (draftStart[1] / VIEW) * 100}%`}
          x2={`${(cursor[0] / VIEW) * 100}%`}
          y2={`${100 - (cursor[1] / VIEW) * 100}%`}
          stroke="var(--primary)"
          strokeDasharray="6 4"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
        />
      )}
    </svg>
  )
}