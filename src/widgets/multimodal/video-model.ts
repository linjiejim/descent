/** multimodal/video-world: the bouncing ball as computed (the "true" simulation, the same as video-train.py) and as
 *  a small trained network continues it. Positions in a box of side 1, y pointing down. */
import raw from "../../../public/data/multimodal/video.json"
import { rng } from "@/engine/rng"
import { linear, unpack, type Net, type Weights } from "./tiny-net"

export const FILE = raw as unknown as {
  seed: number
  steps: number
  g: number
  dt: number
  substeps: number
  radius: number
  /** Training: each starting velocity component within ±speed. */
  speed: number
  params: number
  /** Median distance from the true position after f intervals, 500 clips each: original and doubled sampling ranges. */
  inside: Record<string, number>
  faster: Record<string, number>
  weights: Weights
}

// Frame 1 is at t = 0. The offline f20, for example, is frame 21.
export const frameCount = (seconds: number) => Math.round(seconds / FILE.dt) + 1
export const speedLimit = (wide: boolean) => FILE.speed * (wide ? 2 : 1)

export type Point = [number, number]
export interface Start {
  x: number
  y: number
  vx: number
  vy: number
}

export function simulate(s: Start, frames: number): Point[] {
  const { g, dt, substeps, radius: R } = FILE
  const h = dt / substeps
  const x = [s.x, s.y]
  const v = [s.vx, s.vy]
  const out: Point[] = [[x[0], x[1]]]
  for (let f = 1; f < frames; f++) {
    for (let k = 0; k < substeps; k++) {
      x[0] += v[0] * h
      x[1] += v[1] * h + (g * h * h) / 2
      v[1] += g * h
      for (let a = 0; a < 2; a++) {
        if (x[a] < R) [x[a], v[a]] = [2 * R - x[a], -v[a]]
        else if (x[a] > 1 - R) [x[a], v[a]] = [2 * (1 - R) - x[a], -v[a]]
      }
    }
    out.push([x[0], x[1]])
  }
  return out
}

let net: Net | undefined

/** The network's next move from where the ball is and its last move. */
function move(p: Point, d: Point): Point {
  const m = (net ??= unpack(FILE.weights))
  const gelu = (x: number) => 0.5 * x * (1 + Math.tanh(Math.sqrt(2 / Math.PI) * (x + 0.044715 * x ** 3)))
  const a = linear(m, "a", [[2 * p[0] - 1, 2 * p[1] - 1, d[0] / FILE.dt, d[1] / FILE.dt]])
  const b = linear(m, "b", [a[0].map(gelu)])
  const c = linear(m, "c", [b[0].map(gelu)])[0]
  return [d[0] + c[0] * FILE.dt, d[1] + c[1] * FILE.dt]
}

/** The first two frames are the true ones; every later frame is the network's, fed back into it. */
export function imagine(s: Start, frames: number): Point[] {
  const out = simulate(s, 2)
  let p = out[1]
  let d: Point = [out[1][0] - out[0][0], out[1][1] - out[0][1]]
  while (out.length < frames) {
    d = move(p, d)
    p = [p[0] + d[0], p[1] + d[1]]
    out.push(p)
  }
  return out.slice(0, frames)
}

export const gap = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

export function randomStart(seed: number, speed: number): Start {
  const r = rng(seed)
  return { x: r.uniform(0.15, 0.85), y: r.uniform(0.15, 0.85), vx: r.uniform(-speed, speed), vy: r.uniform(-speed, speed) }
}

export interface Clip {
  start: Start
  /** Whether the network made it. */
  made: boolean
  frames: Point[]
  truth: Point[]
}

/** Four clips, one to three of them the network's. */
export function deal(round: number, frames: number, wide: boolean): Clip[] {
  const r = rng(900 + round * 17 + (wide ? 5 : 0))
  const n = 1 + r.int(3)
  const made = r.shuffle([0, 1, 2, 3].map((i) => i < n))
  return made.map((m, i) => {
    const start = randomStart(7000 + round * 4 + i, speedLimit(wide))
    const truth = simulate(start, frames)
    return { start, made: m, truth, frames: m ? imagine(start, frames) : truth }
  })
}
