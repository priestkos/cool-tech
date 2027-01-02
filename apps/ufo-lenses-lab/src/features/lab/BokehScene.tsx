import { OrbitControls } from "@react-three/drei"
import { Canvas, useThree } from "@react-three/fiber"
import { Lens } from "ufo-lenses/r3f"
import { useLayoutEffect, useMemo, useRef } from "react"
import type { PerspectiveCamera } from "three"
import { Color, Vector3 } from "three"
import type { LensKey } from "./lens-catalog"
import { LENS_BY_KEY } from "./lens-catalog"
import { axialFocusMeters } from "./focus-math"

const SCENE_SUBJECTS = [
  { id: "sphere", depth: 0.425, position: [-0.55, 0.22, -0.425] as const, geometry: "sphere" as const, color: "#ff6b4a" },
  { id: "cube", depth: 0.565, position: [0, 0.18, -0.565] as const, geometry: "box" as const, color: "#5ec8ff" },
  { id: "torus", depth: 0.835, position: [0.62, 0.2, -0.835] as const, geometry: "torus" as const, color: "#c4f572" },
] as const

type BokehSceneProps = {
  lensKey: LensKey
  focus: number
  fNumber: number
  compareAt: number
  onFocusPick: (metres: number, subjectId: string) => void
  onReady: () => void
}

function ReadyMarker({ onReady }: { onReady: () => void }) {
  const reported = useRef(false)
  useLayoutEffect(() => {
    if (reported.current) return
    reported.current = true
    queueMicrotask(() => onReady())
  }, [onReady])
  return null
}

function LensEffect({
  lensKey,
  focus,
  fNumber,
  compareAt,
}: Pick<BokehSceneProps, "lensKey" | "focus" | "fNumber" | "compareAt">) {
  const lens = LENS_BY_KEY[lensKey]
  return (
    <Lens
      lens={lens}
      focus={focus}
      fNumber={fNumber}
      compareAt={compareAt}
      quality="high"
      grain={0.08}
      occlusion="single"
      opticalFraming
    />
  )
}

function ClickableSubject({
  id,
  position,
  color,
  geometry,
  onPick,
}: {
  id: string
  position: readonly [number, number, number]
  color: string
  geometry: "sphere" | "box" | "torus"
  onPick: (metres: number, subjectId: string) => void
}) {
  const { camera } = useThree()
  const viewDir = useMemo(() => new Vector3(), [])

  return (
    <mesh
      position={position}
      name={id}
      onClick={(event) => {
        event.stopPropagation()
        const cam = camera as PerspectiveCamera
        cam.getWorldDirection(viewDir)
        const metres = axialFocusMeters(cam.position, event.point, viewDir)
        onPick(metres, id)
      }}
    >
      {geometry === "sphere" ? <sphereGeometry args={[0.11, 48, 48]} /> : null}
      {geometry === "box" ? <boxGeometry args={[0.17, 0.17, 0.17]} /> : null}
      {geometry === "torus" ? <torusGeometry args={[0.13, 0.045, 24, 56]} /> : null}
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55} roughness={0.35} metalness={0.05} />
    </mesh>
  )
}

function SceneContents({ onFocusPick }: { onFocusPick: BokehSceneProps["onFocusPick"] }) {
  return (
    <>
      <color attach="background" args={["#0b0d12"]} />
      <fog attach="fog" args={["#0b0d12", 2.4, 6.5]} />
      <ambientLight intensity={0.08} />
      <pointLight position={[-0.8, 1.1, -0.35]} intensity={42} color={new Color("#ffd9a8")} distance={3} decay={2} />
      <pointLight position={[0.9, 0.6, -0.7]} intensity={36} color={new Color("#9fd0ff")} distance={3.5} decay={2} />
      <pointLight position={[0.1, 1.4, -1.1]} intensity={28} color={new Color("#ff98d8")} distance={4} decay={2} />

      <mesh position={[0, -0.02, -1.05]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[6, 6]} />
        <meshStandardMaterial color="#12151c" roughness={0.92} metalness={0.04} />
      </mesh>

      {SCENE_SUBJECTS.map((subject) => (
        <ClickableSubject key={subject.id} {...subject} onPick={onFocusPick} />
      ))}

      {SCENE_SUBJECTS.map((subject) => (
        <mesh key={`${subject.id}-bokeh-orb`} position={[subject.position[0], subject.position[1] + 0.55, subject.position[2]]}>
          <sphereGeometry args={[0.028, 16, 16]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      ))}
    </>
  )
}

export function BokehScene({ lensKey, focus, fNumber, compareAt, onFocusPick, onReady }: BokehSceneProps) {
  return (
    <Canvas
      className="h-full w-full touch-none"
      dpr={[1, 1.5]}
      gl={{
        antialias: false,
        alpha: false,
        powerPreference: "high-performance",
        stencil: false,
      }}
      camera={{ position: [0, 0.42, 0], fov: 50, near: 0.05, far: 20 }}
      onCreated={({ gl }) => {
        gl.domElement.dataset.renderer = "webgl2"
      }}
    >
      <OrbitControls makeDefault target={[0, 0.22, -0.62]} minDistance={0.25} maxDistance={4} enablePan={false} />
      <SceneContents onFocusPick={onFocusPick} />
      <LensEffect lensKey={lensKey} focus={focus} fNumber={fNumber} compareAt={compareAt} />
      <ReadyMarker onReady={onReady} />
    </Canvas>
  )
}