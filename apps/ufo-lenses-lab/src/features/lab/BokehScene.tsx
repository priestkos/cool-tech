import { OrbitControls } from "@react-three/drei"
import { Canvas, useThree } from "@react-three/fiber"
import { Lens } from "ufo-lenses/r3f"
import { useLayoutEffect, useMemo, useRef } from "react"
import type { PerspectiveCamera } from "three"
import { Color, type Vector3, Vector3 as Vec3 } from "three"
import type { LensKey } from "./lens-catalog"
import { LENS_BY_KEY } from "./lens-catalog"
import { axialFocusMeters } from "./focus-math"
import { BOKEH_ORBS, CAMERA_POSITION, ORBIT_TARGET, SUBJECT_POSITIONS } from "./scene-layout"

const SCENE_SUBJECTS = [
  { id: "sphere", position: SUBJECT_POSITIONS.sphere, geometry: "sphere" as const, color: "#ff6b4a", scale: 0.07 },
  { id: "cube", position: SUBJECT_POSITIONS.cube, geometry: "box" as const, color: "#5ec8ff", scale: 0.12 },
  { id: "torus", position: SUBJECT_POSITIONS.torus, geometry: "torus" as const, color: "#9ee86a", scale: 1 },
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
      matchFov={false}
      quality="high"
      grain={0.06}
      occlusion="single"
      opticalFraming={false}
    />
  )
}

function ClickableSubject({
  id,
  position,
  color,
  geometry,
  scale,
  onPick,
}: {
  id: string
  position: Vector3
  color: string
  geometry: "sphere" | "box" | "torus"
  scale: number
  onPick: (metres: number, subjectId: string) => void
}) {
  const { camera } = useThree()
  const viewDir = useMemo(() => new Vec3(), [])

  return (
    <mesh
      position={position}
      name={id}
      scale={geometry === "torus" ? scale : [scale, scale, scale]}
      onClick={(event) => {
        event.stopPropagation()
        const cam = camera as PerspectiveCamera
        cam.getWorldDirection(viewDir)
        const metres = axialFocusMeters(cam.position, event.point, viewDir)
        onPick(metres, id)
      }}
    >
      {geometry === "sphere" ? <sphereGeometry args={[1, 40, 40]} /> : null}
      {geometry === "box" ? <boxGeometry args={[1, 1, 1]} /> : null}
      {geometry === "torus" ? <torusGeometry args={[0.11, 0.038, 28, 48]} /> : null}
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} roughness={0.4} metalness={0.08} />
    </mesh>
  )
}

function SceneContents({ onFocusPick }: { onFocusPick: BokehSceneProps["onFocusPick"] }) {
  return (
    <>
      <color attach="background" args={["#080a0f"]} />
      <fog attach="fog" args={["#080a0f", 3.2, 7.5]} />
      <ambientLight intensity={0.06} />
      <pointLight position={[-0.5, 0.9, 0.2]} intensity={18} color={new Color("#ffe7cc")} distance={5} decay={2} />
      <pointLight position={[0.65, 0.55, -0.5]} intensity={14} color={new Color("#9fd0ff")} distance={5} decay={2} />

      <mesh position={[0, -0.04, -0.95]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[8, 8]} />
        <meshStandardMaterial color="#10141c" roughness={0.94} metalness={0.02} />
      </mesh>

      {BOKEH_ORBS.map((orb) => (
        <mesh key={orb.id} position={orb.position}>
          <sphereGeometry args={[orb.radius, 12, 12]} />
          <meshBasicMaterial color={orb.color} toneMapped={false} />
        </mesh>
      ))}

      {SCENE_SUBJECTS.map((subject) => (
        <ClickableSubject key={subject.id} {...subject} onPick={onFocusPick} />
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
      camera={{ position: CAMERA_POSITION.toArray(), fov: 38, near: 0.08, far: 24 }}
      onCreated={({ gl }) => {
        gl.domElement.dataset.renderer = "webgl2"
      }}
    >
      <OrbitControls
        makeDefault
        target={ORBIT_TARGET.toArray()}
        minDistance={0.65}
        maxDistance={2.2}
        enablePan={false}
        maxPolarAngle={Math.PI * 0.48}
        minPolarAngle={Math.PI * 0.32}
      />
      <SceneContents onFocusPick={onFocusPick} />
      <LensEffect lensKey={lensKey} focus={focus} fNumber={fNumber} compareAt={compareAt} />
      <ReadyMarker onReady={onReady} />
    </Canvas>
  )
}