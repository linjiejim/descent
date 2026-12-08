import { trace } from "@/lab"
import { BEST, LANDSCAPE } from "./descent"
import { clampPx, clippedPath, scales, type Frame, type Rect } from "./plots"
import { BAR, MIN_LOSS, type Grad, type RunPoint, type Spread } from "./sgd"

/*
 * The two pictures of 小批量与随机性: the gradients of every batch drawn round one spot (a compass), and a close-up
 * of the loss map round the bottom with a training run's path. Plain SVG in user units, as plots.tsx.
 */

// ---------- the compass: where each batch would step ----------

export const COMPASS = { W: 320, H: 240, pad: 18 } as const

export interface CompassView {
  /** px per unit of gradient */
  scale: number
  /** where the spot sits */
  ox: number
  oy: number
}

/**
 * The view for one spot: every batch's tip lies inside the hull of the one-point tips (a batch's gradient is their
 * mean), so fitting the one-point tips and the spot itself fits every batch size, at one scale, and changing the
 * batch size shows the cloud shrink.
 */
export function compassView(onePoint: Spread): CompassView {
  let x0 = 0
  let x1 = 0
  let y0 = 0
  let y1 = 0
  for (const g of [...onePoint.batches, onePoint.full]) {
    x0 = Math.min(x0, -g.gw)
    x1 = Math.max(x1, -g.gw)
    y0 = Math.min(y0, -g.gb)
    y1 = Math.max(y1, -g.gb)
  }
  const { W, H, pad } = COMPASS
  const scale = Math.min((W - 2 * pad) / Math.max(x1 - x0, 1e-9), (H - 2 * pad) / Math.max(y1 - y0, 1e-9))
  return { scale, ox: W / 2 - ((x0 + x1) / 2) * scale, oy: H / 2 + ((y0 + y1) / 2) * scale }
}

/**
 * Which way each batch says to go (minus its gradient: downhill for its own points) and which way all twelve say,
 * from the spot. Blue: downhill for all twelve points; red: uphill. Dashed: a circle as wide as the batches' root mean
 * square distance from the full gradient.
 */
export function Compass({ s, view, label }: { s: Spread; view: CompassView; label: string }) {
  const { W, H } = COMPASS
  const { scale, ox, oy } = view
  const box = { left: 1, right: W - 1, top: 1, bottom: H - 1 }
  const tip = (g: Grad) => [ox - g.gw * scale, oy + g.gb * scale] as const // w right, b up; −gradient
  const full = tip(s.full)
  const zero = s.downhill === null
  const many = s.batches.length
  const up = (g: Grad) => !zero && g.gw * s.full.gw + g.gb * s.full.gb <= 0
  // one path per colour, so 924 batches cost a handful of elements
  let downD = ""
  let upD = ""
  let downTips = ""
  let upTips = ""
  for (const g of s.batches) {
    const [x, y] = tip(g)
    const seg = `M${ox.toFixed(1)} ${oy.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}`
    const dot = `M${(x - 1.8).toFixed(1)} ${y.toFixed(1)}a1.8 1.8 0 1 0 3.6 0a1.8 1.8 0 1 0 -3.6 0`
    if (up(g)) {
      upD += seg
      upTips += dot
    } else {
      downD += seg
      downTips += dot
    }
  }
  const lineO = many === 1 ? 0.9 : Math.max(0.07, Math.min(0.6, 2.2 / Math.sqrt(many)))
  const rms = s.rms * scale
  const circle = Array.from({ length: 97 }, (_, i) => [full[0] + rms * Math.cos((i / 96) * 2 * Math.PI), full[1] + rms * Math.sin((i / 96) * 2 * Math.PI)] as const)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label}>
      {/* axes through the spot: which way w and b grow */}
      <line x1={0} y1={oy} x2={W} y2={oy} stroke="var(--border)" />
      <line x1={ox} y1={0} x2={ox} y2={H} stroke="var(--border)" />
      <text x={W - 4} y={oy > H - 20 ? oy - 6 : oy + 16} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        w 变大 →
      </text>
      <text x={ox + 6} y={14} fontSize={12} fill="var(--muted-foreground)">
        ↑ b 变大
      </text>
      {/* how far the batches typically are from the full gradient */}
      {rms > 1 && <path d={clippedPath(circle, box)} fill="none" stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth={1} />}
      <path d={downD} stroke={trace.data} strokeWidth={1} strokeOpacity={lineO} fill="none" />
      <path d={upD} stroke={trace.error} strokeWidth={1} strokeOpacity={lineO} fill="none" />
      <path d={downTips} fill={trace.data} fillOpacity={Math.min(1, 0.3 + lineO)} />
      <path d={upTips} fill={trace.error} fillOpacity={Math.min(1, 0.3 + lineO)} />
      {/* all twelve: the batches' average lands here too */}
      {zero ? (
        <circle cx={ox} cy={oy} r={6} fill="none" stroke={trace.fourth} strokeWidth={2.5} />
      ) : (
        <ArrowPx x1={ox} y1={oy} x2={full[0]} y2={full[1]} color={trace.fourth} width={3.5} />
      )}
      <circle cx={ox} cy={oy} r={4} fill={trace.weights} stroke="var(--background)" strokeWidth={1} />
    </svg>
  )
}

function ArrowPx({ x1, y1, x2, y2, color, width = 2 }: { x1: number; y1: number; x2: number; y2: number; color: string; width?: number }) {
  const len = Math.hypot(x2 - x1, y2 - y1)
  if (!(len > 1)) return null
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const h = Math.min(11, len * 0.6)
  const bx = x2 - ux * h
  const by = y2 - uy * h
  return (
    <g>
      <path d={`M${x1} ${y1}L${bx.toFixed(1)} ${by.toFixed(1)}`} stroke={color} strokeWidth={width} fill="none" />
      <path d={`M${x2.toFixed(1)} ${y2.toFixed(1)}L${(bx - uy * h * 0.45).toFixed(1)} ${(by + ux * h * 0.45).toFixed(1)}L${(bx + uy * h * 0.45).toFixed(1)} ${(by - ux * h * 0.45).toFixed(1)}Z`} fill={color} />
    </g>
  )
}

// ---------- the close-up of the bottom ----------

/** w and b round the bottom, the same scale on both axes: 110 px per unit (198 × 231 inside the margins). */
export const ZOOM_FRAME: Frame = { W: 238, H: 267, m: [32, 8, 8, 28], x: [0.6, 2.4], y: [-0.5, 1.6] }

export function zoomBox(): Rect {
  const { left, right, top, bottom } = scales(ZOOM_FRAME)
  return { left, right, top, bottom }
}

/** Loss levels drawn in the close-up, as the gap above the lowest loss; the bar's gap is drawn dashed. */
export const ZOOM_LEVELS = [0.02, 0.05, 0.1, 0.2, 0.5, 1]
export const BAR_GAP = BAR - MIN_LOSS

/** The ellipse where the loss is `gap` above its lowest value, in the frame `f`, cut to it. */
export function ringPath(f: Frame, gap: number): string {
  const { sx, sy, left, right, top, bottom } = scales(f)
  const rf = Math.sqrt((2 * gap) / LANDSCAPE.flat)
  const rs = Math.sqrt((2 * gap) / LANDSCAPE.steep)
  const [fw, fb] = LANDSCAPE.flatDir
  const [tw, tb] = LANDSCAPE.steepDir
  const pts: [number, number][] = []
  for (let i = 0; i <= 240; i++) {
    const a = (i / 240) * 2 * Math.PI
    const u = rf * Math.cos(a)
    const v = rs * Math.sin(a)
    pts.push([sx(BEST.w + u * fw + v * tw), sy(BEST.b + u * fb + v * tb)])
  }
  return clippedPath(pts, { left, right, top, bottom })
}

export function ZoomMap({ path, recent, label, stopped = false, color = trace.weights }: { path: RunPoint[]; /** the run stopped at divergence: mark where */ stopped?: boolean; /** how many steps at the end to draw bold, with dots */ recent: number; label: string; color?: string }) {
  const f = ZOOM_FRAME
  const { sx, sy, left, right, top, bottom } = scales(f)
  const box = { left, right, top, bottom }
  const pts = path.map((p) => [clampPx(sx(p.w)), clampPx(sy(p.b))] as const)
  const last = pts[pts.length - 1]
  const inside = ([x, y]: readonly [number, number]) => x >= left && x <= right && y >= top && y <= bottom
  const cx = sx(BEST.w)
  const cy = sy(BEST.b)
  return (
    <svg viewBox={`0 0 ${f.W} ${f.H}`} className="block h-auto w-full" role="img" aria-label={label}>
      <rect x={left} y={top} width={right - left} height={bottom - top} fill="none" stroke="var(--border)" />
      {[1, 1.5, 2].map((w) => (
        <text key={w} x={sx(w)} y={f.H - 10} textAnchor="middle" fontSize={12} fill="var(--faint-foreground)">
          {w}
        </text>
      ))}
      {[0, 1].map((b) => (
        <text key={b} x={left - 5} y={sy(b) + 4} textAnchor="end" fontSize={12} fill="var(--faint-foreground)">
          {b}
        </text>
      ))}
      <text x={right - 4} y={bottom - 6} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        w
      </text>
      <text x={left + 5} y={top + 14} fontSize={12} fill="var(--muted-foreground)">
        b
      </text>
      {ZOOM_LEVELS.map((g) => (
        <path key={g} d={ringPath(f, g)} fill="none" stroke={trace.loss} strokeOpacity={0.4} />
      ))}
      <path d={ringPath(f, BAR_GAP)} fill="none" stroke={trace.good} strokeWidth={1.25} strokeDasharray="4 3" />
      {pts.length > 1 && <path d={clippedPath(pts.slice(0, Math.max(1, pts.length - recent)), box)} fill="none" stroke={color} strokeWidth={1} strokeOpacity={0.35} strokeLinejoin="round" />}
      {pts.length > 1 && <path d={clippedPath(pts.slice(Math.max(0, pts.length - recent - 1)), box)} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />}
      {pts.slice(Math.max(1, pts.length - recent), -1).filter(inside).map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={2} fill={color} />
      ))}
      <path d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx - 5} ${cy + 5}L${cx + 5} ${cy - 5}`} stroke="var(--foreground)" strokeWidth={1.5} />
      {stopped && <rect x={last[0] - 5} y={last[1] - 5} width={10} height={10} fill={trace.error} stroke="var(--background)" strokeWidth={1} />}
      {inside(last) && !stopped && <circle cx={last[0]} cy={last[1]} r={4.5} fill={color} stroke="var(--background)" strokeWidth={1} />}
    </svg>
  )
}
