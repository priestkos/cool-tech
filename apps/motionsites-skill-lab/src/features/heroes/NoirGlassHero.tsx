import { motion, useScroll, useTransform } from "framer-motion"
import { ArrowUpRight } from "lucide-react"
import { GrainOverlay } from "../GrainOverlay"
import { LiquidGlass } from "../LiquidGlass"
import type { MotionPresetId } from "@/lib/motion-presets"
import {
  fadeDown,
  presetForId,
  riseBlur,
  settleZoom,
} from "@/lib/motion-variants"

type Props = {
  preset: MotionPresetId
  reduceMotion: boolean
}

export function NoirGlassHero({ preset, reduceMotion }: Props) {
  const { scrollY } = useScroll()
  const parallaxY = useTransform(scrollY, [0, 400], [0, reduceMotion ? 0 : -48])
  const useParallax = preset === "parallax" && !reduceMotion

  return (
    <section className="relative min-h-[100dvh] overflow-x-clip bg-[#050505] text-[#f0f0ee]">
      <motion.div
        className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_70%_40%,#1a2438_0%,#050505_55%)]"
        style={useParallax ? { y: parallaxY } : undefined}
        {...settleZoom(reduceMotion)}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#050505]/90" />
      <GrainOverlay />

      <div className="relative z-10 mx-auto flex min-h-[100dvh] max-w-6xl flex-col px-5 pb-16 pt-6 md:px-12 md:pb-20">
        <motion.header
          className="flex items-center justify-between gap-4"
          {...fadeDown(0, reduceMotion)}
        >
          <span className="text-sm tracking-[-0.02em]">Atelier Noir</span>
          <LiquidGlass className="hidden items-center gap-1 rounded-full p-1.5 md:inline-flex">
            {["Studio", "Work", "Journal", "Inquire"].map((link) => (
              <a
                key={link}
                href={`#${link.toLowerCase()}`}
                className="rounded-full px-3 py-1.5 text-[13px] text-white/80 transition hover:text-white"
              >
                {link}
              </a>
            ))}
          </LiquidGlass>
          <a
            href="#inquire"
            className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-medium text-black"
          >
            Book
            <span className="flex size-6 items-center justify-center rounded-full bg-black text-white">
              <ArrowUpRight className="size-3.5" />
            </span>
          </a>
        </motion.header>

        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <motion.div {...presetForId(preset, 0.2, reduceMotion)}>
            <LiquidGlass className="mb-6 inline-flex items-center gap-2 rounded-full px-3 py-1">
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-black">
                New
              </span>
              <span className="text-sm text-white/85">Spring collection preview</span>
            </LiquidGlass>
          </motion.div>

          {preset === "type-mask" ? (
            <h1 className="max-w-4xl font-serif text-[clamp(2.25rem,6vw,5rem)] leading-[0.95] tracking-[-0.04em]">
              {["Quiet luxury,", "written in light"].map((line, i) => (
                <span key={line} className="block overflow-hidden">
                  <motion.span className="block italic" {...presetForId("type-mask", 0.25 + i * 0.18, reduceMotion)}>
                    {line}
                  </motion.span>
                </span>
              ))}
            </h1>
          ) : (
            <motion.h1
              className="max-w-4xl font-serif text-[clamp(2.25rem,6vw,5rem)] leading-[0.95] tracking-[-0.04em]"
              {...riseBlur(0.35, reduceMotion)}
            >
              <span className="block italic">Quiet luxury,</span>
              <span className="block">written in light</span>
            </motion.h1>
          )}

          <motion.p
            className="mt-6 max-w-lg text-[15px] leading-relaxed text-white/60"
            {...presetForId(preset, 0.7, reduceMotion)}
          >
            Bespoke spatial branding for galleries and ateliers—measured motion,
            no ornament for its own sake.
          </motion.p>

          <motion.div
            className="mt-8 flex flex-wrap items-center justify-center gap-3"
            {...presetForId(preset, 0.95, reduceMotion)}
          >
            <a
              href="#start"
              className="rounded-full bg-white px-6 py-3 text-sm font-medium text-black"
            >
              Start a project
            </a>
            <LiquidGlass strong className="rounded-full px-5 py-3 text-sm text-white/90">
              Watch the film
            </LiquidGlass>
          </motion.div>
        </div>

        <motion.ul
          className="mt-auto flex flex-wrap justify-center gap-8 border-t border-white/10 pt-8 text-left md:justify-between"
          {...presetForId(preset === "scroll-reveal" ? "scroll-reveal" : preset, 1.1, reduceMotion)}
        >
          {[
            ["12", "Studios"],
            ["48", "Launches"],
            ["4.9", "Rating"],
          ].map(([num, label]) => (
            <li key={label}>
              <p className="font-serif text-3xl tracking-[-0.03em]">{num}</p>
              <p className="text-xs uppercase tracking-[0.2em] text-white/45">{label}</p>
            </li>
          ))}
        </motion.ul>
      </div>
    </section>
  )
}