import { motion, useScroll, useTransform } from "framer-motion"
import { GrainOverlay } from "../GrainOverlay"
import type { MotionPresetId } from "@/lib/motion-presets"
import { fadeDown, presetForId, riseBlur } from "@/lib/motion-variants"

type Props = {
  preset: MotionPresetId
  reduceMotion: boolean
}

const panels = [
  { title: "Pin the stage", body: "Sticky viewport, scroll runway maps to CSS vars (scroll.md)." },
  { title: "Reveal cascade", body: "IO threshold 0.15, y 30px, stagger 120ms between siblings." },
  { title: "Depth pass", body: "Foreground copy rises while the media plane eases slower." },
]

export function ScrollStageHero({ preset, reduceMotion }: Props) {
  const { scrollY } = useScroll()
  const mediaY = useTransform(scrollY, [0, 600], [0, reduceMotion ? 0 : -80])
  const copyY = useTransform(scrollY, [0, 600], [0, reduceMotion ? 0 : -24])

  return (
    <div className="bg-[#000] text-[#fcfcfc]">
      <section className="relative min-h-[100dvh] overflow-x-clip">
        <motion.div
          className="absolute inset-0 bg-[conic-gradient(from_210deg_at_60%_40%,#102a43,#000_50%,#1b2838)]"
          style={preset === "parallax" ? { y: mediaY } : undefined}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />
        <GrainOverlay />

        <motion.div
          className="relative z-10 mx-auto flex min-h-[100dvh] max-w-6xl flex-col justify-end px-5 pb-14 pt-8 md:px-12"
          style={preset === "parallax" ? { y: copyY } : undefined}
        >
          <motion.p
            className="mb-4 text-[11px] uppercase tracking-[0.25em] text-white/45"
            {...fadeDown(0.1, reduceMotion)}
          >
            // Runway scroll stage
          </motion.p>
          <motion.h1
            className="max-w-4xl font-sans text-[clamp(2rem,5.5vw,4.5rem)] font-medium leading-[1.05] tracking-[-0.05em]"
            {...riseBlur(0.2, reduceMotion)}
          >
            Kinetic launch films,
            <span className="block text-white/55">without the noise.</span>
          </motion.h1>
          <motion.p
            className="mt-5 max-w-xl text-[15px] text-white/55"
            {...presetForId(preset, 0.45, reduceMotion)}
          >
            Scroll-driven reveals and parallax depth, throttled with requestAnimationFrame per
            scroll.md conventions.
          </motion.p>
        </motion.div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-20 md:px-12">
        <motion.h2
          className="mb-10 font-sans text-[clamp(1.5rem,4vw,2.5rem)] tracking-[-0.03em]"
          {...presetForId(
            preset === "blur-rise" ? "scroll-reveal" : preset,
            0,
            reduceMotion,
          )}
        >
          Below-fold choreography
        </motion.h2>
        <ul className="grid gap-6 md:grid-cols-3">
          {panels.map((panel, i) => (
            <motion.li
              key={panel.title}
              className="rounded-[1.25rem] border border-white/10 bg-white/[0.03] p-6"
              {...presetForId("scroll-reveal", 0.1 + i * 0.12, reduceMotion)}
            >
              <p className="text-xs uppercase tracking-[0.2em] text-white/40">
                0{i + 1}
              </p>
              <h3 className="mt-3 text-lg tracking-[-0.02em]">{panel.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-white/55">{panel.body}</p>
            </motion.li>
          ))}
        </ul>
      </section>
    </div>
  )
}