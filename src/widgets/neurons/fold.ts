/*
 * Folding a line: one input x in [0, 1], one output. Two ways to spend the same 2k ReLUs:
 *
 *   deeper  k hidden layers of 2. Each layer folds its input in half: two neurons, relu(t) and relu(t − ½), and
 *           the next layer reads 2·relu(t) − 4·relu(t − ½), which on [0, 1] is the tent t ↦ 2t up to ½, 2 − 2t
 *           after (Telgarsky 2015's mirror map, written σ(2σ(x) − 4σ(x − 1/2)); on [0, 1] the outer σ does
 *           nothing). Every fold maps each straight piece onto all of [0, 1], so k folds give 2ᵏ pieces.
 *   wider   one hidden layer of 2k. Each neuron adds one kink, so the output has at most 2k + 1 straight pieces;
 *           this construction puts all 2k kinks inside [0, 1] and gets exactly that.
 *
 * Both are real networks: the course engine's MLP with its weights set (not trained), run forward on the interval
 * and cut into pieces exactly (regions.ts).
 */
import { MLP, noGrad, rng, tensor } from "../../engine/index.ts"
import { partition1, segments1, type Layer, type Piece1 } from "./regions.ts"

/** The slider: how many layers (folds). */
export const FOLDS = { min: 1, max: 6, initial: 2 } as const

function setLayer(net: MLP, i: number, W: number[], b: number[]) {
  net.layers[i].W.data.set(W)
  net.layers[i].b!.data.set(b)
}

/** k hidden layers of 2 ReLUs, set to fold [0, 1] in half k times. */
export function foldNet(k: number): MLP {
  const net = new MLP([1, ...Array.from({ length: k }, () => 2), 1], rng(1), "relu")
  // layer 0 reads x; layer i > 0 reads the tent of the layer before: t = 2·a − 4·b
  setLayer(net, 0, [1, 1], [0, -0.5])
  for (let i = 1; i < k; i++) setLayer(net, i, [2, -4, 2, -4], [0, -0.5])
  setLayer(net, k, [2, -4], [0])
  return net
}

/** One hidden layer of n ReLUs with its n kinks at j/(n+1) inside [0, 1]: a zigzag of n + 1 pieces, flat at first. */
export function wideNet(n: number): MLP {
  const net = new MLP([1, n, 1], rng(1), "relu")
  const s = n + 1
  // relu(x − j/(n+1)), j = 1…n; the slope goes 0, +s, −s, +s, … so the output stays in [0, 1]
  setLayer(
    net,
    0,
    Array.from({ length: n }, () => 1),
    Array.from({ length: n }, (_, j) => -(j + 1) / s),
  )
  setLayer(
    net,
    1,
    Array.from({ length: n }, (_, j) => (j === 0 ? s : j % 2 === 1 ? -2 * s : 2 * s)),
    [0],
  )
  return net
}

export function layers1(net: MLP): Layer[] {
  return net.layers.map((l) => ({ W: l.W.data, b: l.b!.data, nIn: l.W.shape[1], nOut: l.W.shape[0] }))
}

/** The straight pieces of the network's graph on [0, 1]. */
export function pieces(net: MLP): Piece1[] {
  return segments1(partition1(layers1(net), 0, 1))
}

/** The graph sampled by the engine's own forward pass (the picture, and a check on the pieces). */
export function sample(net: MLP, n = 513): [number, number][] {
  const xs = Float32Array.from({ length: n }, (_, i) => i / (n - 1))
  const y = noGrad(() => net.forward(tensor(xs, [n, 1]))).data
  return Array.from(xs, (x, i) => [x, y[i]] as [number, number])
}

/** Pieces of the folded network: 2ᵏ. */
export const foldPieces = (k: number) => pieces(foldNet(k)).length
/** Pieces of one layer with the same 2k neurons: 2k + 1. */
export const widePieces = (k: number) => pieces(wideNet(2 * k)).length
