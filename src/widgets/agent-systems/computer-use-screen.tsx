/* The picture of the page, as SVG. Colours come in, so the recorder can print a light one and the lab follows the theme. */
import { H, W, elements, type State } from "./computer-use-app.ts"

export interface Palette {
  bg: string
  panel: string
  text: string
  muted: string
  line: string
  cover: string
}

export const THEME: Palette = { bg: "var(--background)", panel: "var(--sunken)", text: "var(--foreground)", muted: "var(--muted-foreground)", line: "var(--border)", cover: "var(--foreground)" }

export function ScreenShapes({ state, palette = THEME }: { state: State; palette?: Palette }) {
  return (
    <>
      <rect width={W} height={H} fill={palette.bg} />
      {elements(state).map((e, i) => {
        if (e.kind === "cover") return <rect key={i} width={W} height={H} fill={palette.cover} opacity={0.25} />
        if (e.kind === "text")
          return (
            <text key={i} x={e.x} y={e.y + e.h * 0.75} fill={palette.text} fontSize={e.h >= 30 ? 22 : e.h >= 24 ? 18 : 15} fontWeight={e.h >= 20 ? 600 : 400}>
              {e.label}
            </text>
          )
        const fill = e.kind === "panel" ? (e.on ? palette.bg : palette.panel) : e.on && e.kind === "button" ? palette.text : palette.bg
        return (
          <g key={i}>
            <rect x={e.x} y={e.y} width={e.w} height={e.h} rx={6} fill={fill} stroke={e.kind === "input" && e.on ? palette.text : palette.line} strokeWidth={e.kind === "input" && e.on ? 2 : 1} />
            {e.label && (
              <text x={e.kind === "input" ? e.x + 10 : e.x + e.w / 2} y={e.y + e.h / 2 + 5} textAnchor={e.kind === "input" ? "start" : "middle"} fontSize={14} fill={e.on && e.kind === "button" ? palette.bg : e.off ? palette.muted : palette.text} opacity={e.off ? 0.6 : 1}>
                {e.label}
              </text>
            )}
          </g>
        )
      })}
    </>
  )
}
