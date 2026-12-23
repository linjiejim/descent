/* frontier/continual-learning: one small network learns task A, then task B. Both tasks are points in the plane
 * (A on the left, B on the right); the network and the training are the engine's, run live in the browser. */
import { AdamW, MLP, bceWithLogits, noGrad, rng, tensor, type Rng } from "@/engine"

export type Task = "a" | "b"
export interface Point { x: number; y: number; label: 0 | 1 }

/** A: inside a circle on the left. B: above a wave on the right. */
export const labelOf = (task: Task, x: number, y: number): 0 | 1 =>
  task === "a" ? (Math.hypot(x + 1, y) < 0.8 ? 1 : 0) : y > 0.5 * Math.sin(3 * x) ? 1 : 0

export function points(task: Task, n: number, random: Rng): Point[] {
  return Array.from({ length: n }, () => {
    const x = random.uniform(-2, 0) + (task === "a" ? 0 : 2)
    const y = random.uniform(-1, 1)
    return { x, y, label: labelOf(task, x, y) }
  })
}

export const TRAIN = 200
export const TESTED = 1000
export const STEPS = 400
export const BATCH = 32
export const LR = 0.01
export const SIZES = [2, 24, 24, 1]
export const OLD_SHARES = [0, 1, 4, 16] // of the 32 examples in each batch while learning B
export const KEPT = [5, 50, 200] // how many of A's training points are still around

export interface Setup { seed: number; old: number; kept: number }

/** training and test points are drawn from separate streams, so no test point is ever trained on */
export function sets(seed: number) {
  const train = rng(seed * 7919), test = rng(seed * 7919 + 1)
  return {
    trainA: points("a", TRAIN, train), trainB: points("b", TRAIN, train),
    testA: points("a", TESTED, test), testB: points("b", TESTED, test),
  }
}

export function logits(net: MLP, pts: { x: number; y: number }[]): Float32Array {
  return noGrad(() => net.forward(tensor(pts.flatMap((p) => [p.x, p.y]), [pts.length, 2])).data.slice())
}
export function accuracy(net: MLP, pts: Point[]): number {
  const z = logits(net, pts)
  return pts.filter((p, i) => (z[i] > 0 ? 1 : 0) === p.label).length / pts.length
}

function train(net: MLP, opt: AdamW, draw: () => Point[], steps: number) {
  for (let s = 0; s < steps; s++) {
    const b = draw()
    opt.zeroGrad()
    const loss = bceWithLogits(net.forward(tensor(b.flatMap((p) => [p.x, p.y]), [b.length, 2])), b.map((p) => p.label))
    loss.backward()
    opt.step()
  }
}

export interface Result {
  afterA: { net: MLP; a: number; b: number }
  afterB: { net: MLP; a: number; b: number }
}

export function run({ seed, old, kept }: Setup): Result {
  const data = sets(seed)
  const net = new MLP(SIZES, rng(seed))
  const opt = new AdamW(net.parameters(), { lr: LR, weightDecay: 0 })
  const pick = rng(seed + 100)
  const some = (from: Point[], n: number) => Array.from({ length: n }, () => from[pick.int(from.length)])
  train(net, opt, () => some(data.trainA, BATCH), STEPS)
  const snap = () => {
    const copy = new MLP(SIZES, rng(seed))
    copy.parameters().forEach((p, i) => p.data.set(net.parameters()[i].data))
    return { net: copy, a: accuracy(copy, data.testA), b: accuracy(copy, data.testB) }
  }
  const afterA = snap()
  const shelf = data.trainA.slice(0, kept)
  train(net, opt, () => [...some(data.trainB, BATCH - old), ...some(shelf, old)], STEPS)
  return { afterA, afterB: snap() }
}
