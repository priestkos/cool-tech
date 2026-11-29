import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { TerminalView } from "@/components/TerminalView"
import {
  ALPINE_DISTRO_URL,
  DEBIAN_DISTRO_URL,
  UNKERNEL_VERSION,
  buildCreateKernelOptions,
  execFixture,
  formatBootProgress,
  resetPersistentDisk,
  shutdownGuest,
  workerBlockerReason,
  frameFromVm,
  paintFrame,
  type BootProgressLine,
  type DistroId,
} from "@/lib/unkernel-lab"
import {
  checkSupport,
  createKernel,
  type KernelHandle,
  type Pty,
  type SupportReport,
} from "unkernel/web"

function useDebianAvailable() {
  const [ok, setOk] = useState(false)
  useEffect(() => {
    void fetch(DEBIAN_DISTRO_URL, { method: "HEAD" })
      .then((r) => setOk(r.ok))
      .catch(() => setOk(false))
  }, [])
  return ok
}

export default function App() {
  const debianAvailable = useDebianAvailable()
  const [support, setSupport] = useState<SupportReport | null>(null)
  const [vm, setVm] = useState<KernelHandle | null>(null)
  const [pty, setPty] = useState<Pty | null>(null)
  const [booting, setBooting] = useState(false)
  const [bootLog, setBootLog] = useState<BootProgressLine[]>([])
  const [bootMs, setBootMs] = useState<number | null>(null)
  const [ptyReadyMs, setPtyReadyMs] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [distro, setDistro] = useState<DistroId>("alpine")
  const [workerMode, setWorkerMode] = useState(false)
  const [safeMode, setSafeMode] = useState(false)
  const [persistentDisk, setPersistentDisk] = useState(true)
  const [displayOn, setDisplayOn] = useState(true)
  const [fixtureOut, setFixtureOut] = useState<string>("")
  const [transport, setTransport] = useState<string>("—")
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bootT0 = useRef(0)
  const frameLoop = useRef<number | null>(null)

  useEffect(() => {
    void checkSupport().then(setSupport)
  }, [])

  const appendProgress = useCallback((p: Parameters<typeof formatBootProgress>[0]) => {
    setBootLog((prev) => [
      ...prev,
      { atMs: Math.round(performance.now() - bootT0.current), label: formatBootProgress(p) },
    ])
  }, [])

  const stopFrameLoop = useCallback(() => {
    if (frameLoop.current != null) {
      cancelAnimationFrame(frameLoop.current)
      frameLoop.current = null
    }
  }, [])

  const startFrameLoop = useCallback(
    (handle: KernelHandle) => {
      stopFrameLoop()
      const canvas = canvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const tick = () => {
        const frame = frameFromVm(handle)
        if (frame) {
          canvas.width = frame.width
          canvas.height = frame.height
          paintFrame(ctx, frame.data, frame.width, frame.height)
        }
        frameLoop.current = requestAnimationFrame(tick)
      }
      frameLoop.current = requestAnimationFrame(tick)
    },
    [stopFrameLoop],
  )

  const tearDown = useCallback(async () => {
    stopFrameLoop()
    if (pty) {
      try {
        await pty.close()
      } catch {
        /* ignore */
      }
      setPty(null)
    }
    if (vm) {
      await shutdownGuest(vm)
      setVm(null)
    }
    setTransport("—")
  }, [pty, vm, stopFrameLoop])

  const boot = useCallback(async () => {
    await tearDown()
    setBooting(true)
    setBootLog([])
    setBootMs(null)
    setPtyReadyMs(null)
    setNotice(null)
    setFixtureOut("")
    bootT0.current = performance.now()

    const worker = workerMode
    const blocker = workerBlockerReason(worker)
    if (worker && blocker) {
      setNotice(`Worker mode unavailable (${blocker}); booting on page thread instead.`)
    }

    try {
      const hooks = {
        onProgress: appendProgress,
        onDisplay: () => {},
        dataDiskNotice: (msg: string) => setNotice(msg),
      }
      const opts = buildCreateKernelOptions(
        {
          distro,
          worker: worker && !blocker,
          safeMode,
          persistentDisk,
          display: displayOn,
          debianAvailable,
        },
        hooks,
      )
      const t0 = performance.now()
      const inst = await createKernel(opts)
      setBootMs(Math.round(performance.now() - t0))
      setVm(inst)
      if ("transport" in inst) {
        setTransport(String((inst as { transport: string }).transport))
      } else {
        setTransport("inline")
      }
      if (displayOn) startFrameLoop(inst)
      const sh = await inst.spawn()
      setPtyReadyMs(Math.round(performance.now() - bootT0.current))
      setPty(sh)
    } catch (e) {
      setNotice(e instanceof Error ? e.message : String(e))
    } finally {
      setBooting(false)
    }
  }, [
    appendProgress,
    debianAvailable,
    displayOn,
    distro,
    persistentDisk,
    safeMode,
    startFrameLoop,
    tearDown,
    workerMode,
  ])

  const runFixture = useCallback(
    async (kind: "uname" | "release" | "glimmer" | "glimmer-test") => {
      if (!vm) return
      if ((kind === "glimmer" || kind === "glimmer-test") && distro === "base") {
        setFixtureOut("Glimmer needs Alpine or Debian.")
        return
      }
      try {
        const out = await execFixture(vm, kind)
        setFixtureOut(out)
      } catch (e) {
        setFixtureOut(e instanceof Error ? e.message : String(e))
      }
    },
    [distro, vm],
  )

  const onResetDisk = useCallback(async () => {
    await tearDown()
    await resetPersistentDisk()
    setNotice("Persistent data disk reset. Boot again for a fresh overlay.")
  }, [tearDown])

  const supportBadges = useMemo(() => {
    if (!support) return null
    return (
      <div className="flex flex-wrap gap-2">
        <Badge variant={support.ok ? "default" : "destructive"}>
          {support.ok ? "Engine OK" : "Engine blocked"}
        </Badge>
        <Badge variant="outline">wasm {support.wasm ? "yes" : "no"}</Badge>
        <Badge variant="outline">bigint {support.bigint ? "yes" : "no"}</Badge>
        <Badge variant="outline">jspi {support.jspi ? "yes" : "no"}</Badge>
      </div>
    )
  }, [support])

  const distroUrl = distro === "debian" ? DEBIAN_DISTRO_URL : distro === "alpine" ? ALPINE_DISTRO_URL : "(base shell)"

  return (
    <div className="bg-background text-foreground min-h-dvh">
      <header className="border-b px-4 py-3">
        <h1 className="text-lg font-semibold tracking-tight">Unkernel Shell Lab</h1>
        <p className="text-muted-foreground text-sm">
          Real Linux in WebAssembly — unkernel@{UNKERNEL_VERSION}
        </p>
      </header>

      <main className="mx-auto grid max-w-6xl gap-4 p-4 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Support</CardTitle>
              <CardDescription>checkSupport() before boot</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {supportBadges}
              {support && !support.ok && (
                <ul className="text-destructive list-inside list-disc text-xs">
                  {support.problems.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Boot</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="space-y-2">
                <Label htmlFor="distro-select">Distro image</Label>
                <select
                  id="distro-select"
                  className="border-input bg-background w-full rounded-md border px-2 py-1.5 text-sm"
                  value={distro}
                  onChange={(e) => setDistro(e.target.value as DistroId)}
                  aria-label="Distro image"
                >
                  <option value="alpine">Alpine 3.24 (~3.9 MB)</option>
                  <option value="base">Base shell (no distro)</option>
                  <option value="debian" disabled={!debianAvailable}>
                    Debian 13.7 (~77.8 MB){debianAvailable ? "" : " — not cached"}
                  </option>
                </select>
                <p className="text-muted-foreground text-xs break-all">{distroUrl}</p>
              </div>

              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="worker-switch">Worker mode</Label>
                <Switch
                  id="worker-switch"
                  checked={workerMode}
                  onCheckedChange={setWorkerMode}
                  aria-label="Worker mode"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="safe-switch">Safe mode (kw.root=initramfs)</Label>
                <Switch
                  id="safe-switch"
                  checked={safeMode}
                  onCheckedChange={setSafeMode}
                  aria-label="Safe mode"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="disk-switch">Persistent data disk</Label>
                <Switch
                  id="disk-switch"
                  checked={persistentDisk}
                  onCheckedChange={setPersistentDisk}
                  aria-label="Persistent data disk"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="display-switch">Display / glimmer</Label>
                <Switch
                  id="display-switch"
                  checked={displayOn}
                  onCheckedChange={setDisplayOn}
                  aria-label="Display framebuffer"
                />
              </div>

              <Button
                className="w-full"
                onClick={() => void boot()}
                disabled={booting || (support != null && !support.ok)}
                aria-label="Boot kernel"
              >
                {booting ? "Booting…" : "Boot"}
              </Button>
              <Button
                variant="outline"
                className="w-full"
                onClick={() => void tearDown()}
                disabled={!vm}
                aria-label="Power off guest"
              >
                Power off
              </Button>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => void onResetDisk()}
                aria-label="Reset persistent disk"
              >
                Reset data disk
              </Button>

              {notice && (
                <p className="text-amber-600 dark:text-amber-400 text-xs" role="status">
                  {notice}
                </p>
              )}
              <p className="text-muted-foreground text-xs">Transport: {transport}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Fixtures</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-2">
              <Button size="sm" variant="outline" onClick={() => void runFixture("uname")}>
                uname -a
              </Button>
              <Button size="sm" variant="outline" onClick={() => void runFixture("release")}>
                cat /etc/alpine-release
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={distro === "base"}
                onClick={() => void runFixture("glimmer")}
              >
                glimmer
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={distro === "base"}
                onClick={() => void runFixture("glimmer-test")}
              >
                glimmer --test
              </Button>
            </CardContent>
          </Card>
        </aside>

        <section className="space-y-4 min-w-0">
          <Tabs defaultValue="terminal">
            <TabsList aria-label="Lab panels">
              <TabsTrigger value="terminal">Terminal</TabsTrigger>
              <TabsTrigger value="boot">Boot trace</TabsTrigger>
              <TabsTrigger value="display">Display</TabsTrigger>
              <TabsTrigger value="about">About</TabsTrigger>
            </TabsList>

            <TabsContent value="terminal" className="space-y-3">
              <TerminalView
                key={pty?.pts ?? "idle"}
                pty={pty}
                label="Guest shell (pty)"
                onResize={(cols, rows) => vm?.resize(cols, rows)}
              />
              {fixtureOut && (
                <pre
                  className="max-h-48 overflow-auto rounded-md border bg-muted/30 p-3 text-xs"
                  aria-live="polite"
                >
                  {fixtureOut}
                </pre>
              )}
            </TabsContent>

            <TabsContent value="boot">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Boot timing</CardTitle>
                  <CardDescription>
                    createKernel → start: {bootMs ?? "—"} ms · pty ready: {ptyReadyMs ?? "—"} ms
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-64 rounded-md border p-2">
                    <ul className="font-mono text-xs space-y-1">
                      {bootLog.map((line, i) => (
                        <li key={`${line.atMs}-${i}`}>
                          <span className="text-muted-foreground">{line.atMs}ms</span> {line.label}
                        </li>
                      ))}
                      {bootLog.length === 0 && (
                        <li className="text-muted-foreground">Boot to see stages.</li>
                      )}
                    </ul>
                  </ScrollArea>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="display">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Framebuffer</CardTitle>
                  <CardDescription>/dev/fb0 via vm.frame()</CardDescription>
                </CardHeader>
                <CardContent>
                  <canvas
                    ref={canvasRef}
                    className="max-w-full border bg-black"
                    aria-label="Guest framebuffer"
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="about">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Credits</CardTitle>
                  <CardDescription>Independent demo — not official</CardDescription>
                </CardHeader>
                <CardContent className="text-sm space-y-2">
                  <p>
                    <a
                      className="text-primary underline"
                      href="https://github.com/pithings/unkernel"
                      target="_blank"
                      rel="noreferrer"
                    >
                      unkernel
                    </a>
                    {" · "}
                    <a
                      className="text-primary underline"
                      href="https://unkernel.dev"
                      target="_blank"
                      rel="noreferrer"
                    >
                      unkernel.dev
                    </a>
                    {" · Pooya Parsa "}
                    <a
                      className="text-primary underline"
                      href="https://x.com/_pi0_"
                      target="_blank"
                      rel="noreferrer"
                    >
                      @_pi0_
                    </a>
                  </p>
                  <p className="text-muted-foreground text-xs">
                    Source post:{" "}
                    <a
                      className="underline"
                      href="https://x.com/rauchg/status/2126416223592473046"
                      target="_blank"
                      rel="noreferrer"
                    >
                      @rauchg
                    </a>
                  </p>
                  <Separator />
                  <p className="text-xs">
                    JS SDK: MIT. Shipped kernel wasm: GPL-2.0. See THIRD_PARTY_LICENSES.md and
                    licenses/ in this app.
                  </p>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </section>
      </main>
    </div>
  )
}