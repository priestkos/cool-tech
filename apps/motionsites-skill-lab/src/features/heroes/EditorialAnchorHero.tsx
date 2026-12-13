import { motion, useScroll, useTransform } from "framer-motion"
import { GrainOverlay } from "../GrainOverlay"
import type { MotionPresetId } from "@/lib/motion-presets"
import { fadeDown, presetForId, riseBlur } from "@/lib/motion-variants"

type Props = {
  preset: MotionPresetId
  reduceMotion: boolean
}

export function EditorialAnchorHero({ preset, reduceMotion }: Props) {
  const { scrollY } = useScroll()
  const ghostShift = useTransform(scrollY, [0, 500], [0, reduceMotion ? 0 : 24])

  return (
    <section className="relative min-h-[100dvh] overflow-x-clip bg-[#0c0c0c] text-[#E1E0CC]">
      <div className="absolute inset-0 bg-[linear-gradient(135deg,#14120f_0%,#0c0c0c_45%,#1a1814_100%)]" />
      <motion.p
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-[18%] -translate-x-1/2 font-serif text-[clamp(4rem,22vw,16rem)] leading-[0.75] tracking-[-0.07em] text-white/[0.04]"
        style={{ y: preset === "parallax" ? ghostShift : 0 }}
      >
        MERIDIAN
      </motion.p>
      <GrainOverlay />

      <p className="absolute left-5 top-6 text-[11px] uppercase tracking-[0.28em] text-[#E1E0CC]/50 md:left-12">
        01 —— Editorial
      </p>
      <p className="absolute right-5 top-6 text-[11px] tabular-nums text-[#E1E0CC]/40 md:right-12">
        48.8566° N
      </p>

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-6xl flex-col px-5 pb-10 pt-20 md:px-12 md:pb-16">
        <motion.nav
          className="flex items-center justify-between text-sm text-[#E1E0CC]/70"
          {...fadeDown(0, reduceMotion)}
        >
          <span className="tracking-[-0.02em]">Meridian Press</span>
          <div className="hidden gap-6 md:flex">
            {["Archive", "Issues", "Shop"].map((l) => (
              <a key={l} href={`#${l}`} className="hover:text-[#E1E0CC]">
                {l}
              </a>
            ))}
          </div>
        </motion.nav>

        <label className="sr-only">Editorial hero headline</label>
        <motion.div
          className="flex flex-1 flex-col justify-end pb-10 md:pb-16"
          {...presetForId(preset, 0.15, reduceMotion)}
        >
          {preset === "type-mask" ? (
            <h1 className="max-w-3xl font-serif text-[clamp(2.5rem,7vw,6rem)] leading-[0.92] tracking-[-0.045em]">
              {["Stories for", "the long evening"].map((line, i) => (
                <span key={line} className="block overflow-hidden">
                  <motion.span
                    className="block italic"
                    {...presetForId("type-mask", 0.3 + i * 0.2, reduceMotion)}
                  >
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>
          ) : (
            <h1
              className="max-w-3xl font-serif text-[clamp(2.5rem,7vw,6rem)] leading-[0.92] tracking-[-0.045em]"
            >
              <motion.span className="block italic" {...riseBlur(0.25, reduceMotion)}>
                Stories for
              </motion.span>
              <motion.span className="block" {...riseBlur(0.42, reduceMotion)}>
                the long evening
              </motion.span>
            </h1>
          )}

          <div className="mt-10 flex flex-col gap-8 md:flex-row md:items-end md:justify-between">
            <motion.p
              className="max-w-md text-[15px] leading-relaxed text-[#E1E0CC]/55"
              {...presetForId(preset, 0.65, reduceMotion)}
            >
              Quarterly dispatches on craft, cuisine, and cities—set in Instrument
              Serif italics with Inter quiet labels, per craft pairing archetype 1.
            </motion.p>
            <motion.a
              href="#subscribe"
              className="inline-flex w-fit rounded-full border border-[#E1E0CC]/20 px-6 py-3 text-sm text-[#E1E0CC]"
              {...presetForId(preset, 0.85, reduceMotion)}
            >
              Subscribe ↗
            </motion.a>
          </div>
        </motion.div>
      </div>
    </section>
  )
}