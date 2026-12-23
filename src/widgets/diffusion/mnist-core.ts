/** The MNIST models (14×14): pixel denoiser, autoencoder, latent denoiser with a digit condition, and the digit classifier used as a ruler. */
import { softmaxRow, type MLP } from "@/engine"
import weights from "./mnist-weights.json"
import { forward, gaussians, inputs, loadNet, type PackedLayer } from "./diffusion-net"

export const SIDE = 14
export const PIXELS = SIDE * SIDE
export const LATENT = 16
/** The condition slot that means "no digit asked for". */
export const NO_DIGIT = 10
export const CLF_ACCURACY = weights.clfAccuracy
export const AE_MSE = weights.aeMse

const nets = new Map<string, MLP>()
export function mnistNet(name: "clf" | "enc" | "dec" | "latent" | "pixel"): MLP {
  let n = nets.get(name)
  if (!n) nets.set(name, (n = loadNet(weights[name] as PackedLayer[])))
  return n
}

/** Real test-set digits 0..9, pixels in -1..1. */
export function realDigit(d: number): Float32Array {
  const bin = atob(weights.real[d].pixels)
  return Float32Array.from({ length: PIXELS }, (_, i) => bin.charCodeAt(i) / 127.5 - 1)
}

export const encode = (images: Float32Array) => forward(mnistNet("enc"), images, images.length / PIXELS)

/** Latent vectors in the denoiser's units (standardised) back to images. */
export function decodeLatent(z: Float32Array): Float32Array {
  const raw = z.map((v, i) => v * weights.zstd[i % LATENT] + weights.zmean[i % LATENT])
  return forward(mnistNet("dec"), raw, z.length / LATENT)
}

const clamp = (v: number, lim: number) => (v > lim ? lim : v < -lim ? -lim : v)
const START_U = 0.98
const levelAt = (i: number, steps: number) => START_U * (1 - i / steps)

/**
 * Latent diffusion sampling. guidance 0 ignores the digit, 1 is plain conditional, above 1 pushes further:
 * eps = eps(no digit) + guidance · (eps(digit) − eps(no digit)).
 */
export function latentFrames(digit: number, guidance: number, steps: number, n: number, seed: number): Float32Array[] {
  const net = mnistNet("latent")
  const frames = [gaussians(n * LATENT, seed)]
  for (let i = 0; i < steps; i++) {
    const x = frames[i]
    const u = levelAt(i, steps)
    const next = levelAt(i + 1, steps)
    const plain = forward(net, inputs(x, LATENT, u, NO_DIGIT, 11), n)
    const cond = forward(net, inputs(x, LATENT, u, digit, 11), n)
    const a = (u * Math.PI) / 2
    const b = (next * Math.PI) / 2
    frames.push(
      x.map((v, k) => {
        const eps = plain[k] + guidance * (cond[k] - plain[k])
        const z0 = clamp((v - Math.sin(a) * eps) / Math.cos(a), 3)
        const e = (v - Math.cos(a) * z0) / Math.sin(a)
        return Math.cos(b) * z0 + Math.sin(b) * e
      }),
    )
  }
  return frames
}

/** Denoising straight in pixel space (no condition). The net predicts the clean image; the noise follows from it. */
export function pixelFrames(steps: number, n: number, seed: number): { noisy: Float32Array[]; guess: Float32Array[] } {
  const net = mnistNet("pixel")
  const noisy = [gaussians(n * PIXELS, seed)]
  const guess: Float32Array[] = []
  for (let i = 0; i < steps; i++) {
    const x = noisy[i]
    const u = levelAt(i, steps)
    const next = levelAt(i + 1, steps)
    const x0 = forward(net, inputs(x, PIXELS, u, 0, 0), n).map((v) => clamp(v, 1))
    guess.push(x0)
    const a = (u * Math.PI) / 2
    const b = (next * Math.PI) / 2
    noisy.push(x.map((v, k) => Math.cos(b) * x0[k] + (Math.sin(b) * (v - Math.cos(a) * x0[k])) / Math.sin(a)))
  }
  return { noisy, guess }
}

/** The classifier's probability of each digit for one image. */
export function classify(image: Float32Array): number[] {
  const out = new Float32Array(10)
  softmaxRow(forward(mnistNet("clf"), image, 1), out)
  return Array.from(out)
}

export interface BatchScore {
  /** share of images the classifier reads as the digit asked for */
  hit: number
  /** mean pixel distance between two images of the batch (pixels in 0..1): how different they are from each other */
  spread: number
}

export function scoreBatch(images: Float32Array, digit: number): BatchScore {
  const n = images.length / PIXELS
  let hit = 0
  for (let i = 0; i < n; i++) {
    const p = classify(images.subarray(i * PIXELS, (i + 1) * PIXELS))
    if (p.indexOf(Math.max(...p)) === digit) hit++
  }
  let sum = 0
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      let s = 0
      for (let k = 0; k < PIXELS; k++) {
        const d = (images[i * PIXELS + k] - images[j * PIXELS + k]) / 2
        s += d * d
      }
      sum += Math.sqrt(s / PIXELS)
    }
  return { hit: hit / n, spread: n > 1 ? sum / ((n * (n - 1)) / 2) : 0 }
}
