import { useCallback, useState } from "react"

type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue }

function preview(value: JsonValue): string {
  if (value === null) return "null"
  if (typeof value === "string") {
    const trimmed = value.length > 48 ? `${value.slice(0, 45)}…` : value
    return JSON.stringify(trimmed)
  }
  if (typeof value === "number" || typeof value === "boolean") return String(value)
  if (Array.isArray(value)) return `Array(${value.length})`
  return `Object(${Object.keys(value).length})`
}

function TreeNode({ name, value, depth }: { name: string; value: JsonValue; depth: number }) {
  const [open, setOpen] = useState(depth < 2)
  const isBranch = value !== null && typeof value === "object"

  const toggle = useCallback(() => {
    if (isBranch) setOpen((o) => !o)
  }, [isBranch])

  if (!isBranch) {
    return (
      <div className="json-row" style={{ paddingLeft: depth * 14 }}>
        <span className="json-key">{name}</span>
        <span className="json-colon">:</span>
        <span className="json-leaf">{preview(value)}</span>
      </div>
    )
  }

  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value)

  return (
    <div className="json-branch">
      <button
        type="button"
        className="json-row json-toggle"
        style={{ paddingLeft: depth * 14 }}
        onClick={toggle}
        aria-expanded={open}
      >
        <span className="json-caret">{open ? "▼" : "▶"}</span>
        <span className="json-key">{name}</span>
        <span className="json-colon">:</span>
        <span className="json-summary">{preview(value)}</span>
      </button>
      {open
        ? entries.map(([childName, childValue]) => (
            <TreeNode key={`${name}-${childName}`} name={childName} value={childValue as JsonValue} depth={depth + 1} />
          ))
        : null}
    </div>
  )
}

export function JsonTree({ data, label = "model" }: { data: unknown; label?: string }) {
  if (data === undefined) {
    return <p className="muted">No model loaded.</p>
  }
  const json = JSON.parse(JSON.stringify(data)) as JsonValue
  return (
    <div className="json-tree" aria-label="Structured model inspector">
      <TreeNode name={label} value={json} depth={0} />
    </div>
  )
}