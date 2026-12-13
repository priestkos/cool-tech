import { Suspense, useEffect, useRef, useState, type ReactNode } from "react"

/** Mount heavy demo trees only when scrolled near viewport (limits live WebGL contexts). */
export function LazyDemoMount({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const el = host.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true)
          io.disconnect()
        }
      },
      { rootMargin: "240px 0px" },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div ref={host} className="lab-demo-lazy-host">
      {visible ? (
        <Suspense fallback={<p className="lab-missing">Loading demo…</p>}>{children}</Suspense>
      ) : (
        <p className="lab-missing lab-missing--placeholder">Scroll to load preview…</p>
      )}
    </div>
  )
}