/** Drawing parts shared by chapter 6.2's films. */
import * as React from "react"
import { Svg, T, easeInOut, enter, type StageProps } from "../kit"
import { Box, FG, MUTED } from "../transformer/chapter-parts"

export { BG, Box, FAINT, FG, Line, MUTED, Part, SUNK, fade } from "../transformer/chapter-parts"

export type Beats = StageProps["b"]
/** 0 → 1 over `dur` seconds from `at`, eased; a jump when motion is reduced. */
export const move = (t: number, at: number, still: boolean, dur = 0.9) => (still ? (t >= at + dur / 2 ? 1 : 0) : easeInOut(Math.max(0, Math.min(1, (t - at) / dur))))
/** Visible from `a` until `z`, fading at both ends. */
export const during = (t: number, a: number, z: number) => Math.min(enter(t, a, 0.4), 1 - enter(t, z, 0.4))

/** The closing card: what to do on the page, one line per experiment or step, and what to watch. */
export function Closing({ t, at, items }: { t: number; at: number; items: { at: number; title: string; watch: string; color: string }[] }) {
  const o = enter(t, at, 0.5)
  if (o <= 0.001) return null
  const top = 28.5 - ((items.length - 1) * 14) / 2
  return (
    <>
      <T x={50} y={8} size={3.4} weight={600} color={FG} o={o}>
        往下动手做什么
      </T>
      {items.map((it, i) => {
        const y = top + i * 14
        const on = enter(t, it.at, 0.4)
        return (
          <React.Fragment key={it.title}>
            <Box x={50} y={y} w={84} h={11} stroke={it.color} sw={0.4} o={on} />
            <Svg>
              <circle cx={13.5} cy={y} r={1} fill={it.color} opacity={on} />
            </Svg>
            <T x={17} y={y - 2} size={3.4} weight={600} anchor="start" color={FG} o={on}>
              {it.title}
            </T>
            <T x={17} y={y + 2.6} size={2.6} anchor="start" color={MUTED} o={on}>
              {it.watch}
            </T>
          </React.Fragment>
        )
      })}
    </>
  )
}
