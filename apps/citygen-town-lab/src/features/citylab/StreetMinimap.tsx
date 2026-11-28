import type { CityData } from "citygen"

interface Props {
  city: CityData
  className?: string
}

export function StreetMinimap({ city, className }: Props) {
  const { minX, maxX, minZ, maxZ } = city.bounds
  const w = maxX - minX || 1
  const h = maxZ - minZ || 1
  const pad = 8
  const vw = 200
  const vh = 140

  const toSvg = (x: number, z: number) => {
    const sx = pad + ((x - minX) / w) * (vw - pad * 2)
    const sy = pad + ((z - minZ) / h) * (vh - pad * 2)
    return [sx, sy] as const
  }

  const roadLines = city.layout.roads.map((r, i) => {
    const pts = r.samples.map((s) => toSvg(s.x, s.z))
    const d =
      pts.length > 0
        ? `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)} ` +
          pts
            .slice(1)
            .map((p) => `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
            .join(" ")
        : ""
  return (
      <path
        key={i}
        d={d}
        fill="none"
        stroke={r.road.class === "main" ? "#1d4ed8" : "#64748b"}
        strokeWidth={r.road.class === "main" ? 2.2 : 1}
        strokeLinecap="round"
      />
    )
  })

  const junctions = city.layout.junctions.map((j, i) => {
    const [sx, sy] = toSvg(j.node.x, j.node.z)
    return <circle key={i} cx={sx} cy={sy} r={2.5} fill="#0f172a" />
  })

  return (
    <svg
      viewBox={`0 0 ${vw} ${vh}`}
      className={className}
      role="img"
      aria-label="Street network minimap"
    >
      <rect x={0} y={0} width={vw} height={vh} rx={6} fill="#e2e8f0" />
      {roadLines}
      {junctions}
    </svg>
  )
}