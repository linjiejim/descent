import raw from "./mnist-pca.json"

/*
 * classic/unsupervised, the dimensionality-reduction half: 200 handwritten digits from MNIST's test set (20 of each),
 * and the first 50 principal components of MNIST's 60 000 training images. Both come from
 * scripts/data/classic/mnist_pca.py (numpy, no randomness), in mnist-pca.json next to this file.
 *
 * Everything the page shows is computed here, in the reader's browser, from that file: an image's coordinates along
 * the components (a dot product each), the image put back together from its first k coordinates, and the share of
 * these 200 images' variance the first k components keep.
 *
 * Pixels are byte / 255, so 0 (background) … 1 (ink). An image is 28 × 28 = 784 numbers, row by row.
 */

export const SIZE = raw.size
export const DIMS = SIZE * SIZE
/** How many components the file carries: the experiment's slider goes this far. */
export const K_MAX = raw.k
export const FIT_IMAGES = raw.fitImages
export const PER_DIGIT = raw.sample.perDigit

function bytes(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

function float32s(b64: string): Float64Array {
  const b = bytes(b64)
  const v = new DataView(b.buffer)
  return Float64Array.from({ length: b.length / 4 }, (_, i) => v.getFloat32(i * 4, true))
}

function int16s(b64: string): Int16Array {
  const b = bytes(b64)
  const v = new DataView(b.buffer)
  return Int16Array.from({ length: b.length / 2 }, (_, i) => v.getInt16(i * 2, true))
}

/** The training images' average image. */
export const MEAN = float32s(raw.mean)

/** The first K_MAX principal components, each a unit-length direction of 784 numbers, largest variance first. */
export const COMPONENTS: Float64Array[] = (() => {
  const q = int16s(raw.components)
  return Array.from({ length: K_MAX }, (_, j) => Float64Array.from({ length: DIMS }, (_, i) => q[j * DIMS + i] * raw.scale))
})()

/** On the 60 000 training images: each component's share of the variance (all 784 of them, largest first). */
export const TRAIN_RATIO: number[] = raw.varianceRatio

export interface Digit {
  /** Its index in MNIST's test file. */
  index: number
  label: number
  /** 784 pixels, 0…1. */
  pixels: Float64Array
  /** Its coordinates along the first K_MAX components (after taking away the mean image). */
  coords: Float64Array
}

export const DIGITS: Digit[] = (() => {
  const px = bytes(raw.sample.images)
  return raw.sample.labels.map((label, n) => {
    const pixels = Float64Array.from({ length: DIMS }, (_, i) => px[n * DIMS + i] / 255)
    return { index: raw.sample.indices[n], label, pixels, coords: project(pixels) }
  })
})()

/** An image's coordinates along the first `k` components: the dot product of (image − mean) with each. */
export function project(pixels: ArrayLike<number>, k: number = K_MAX): Float64Array {
  const out = new Float64Array(k)
  for (let j = 0; j < k; j++) {
    const c = COMPONENTS[j]
    let s = 0
    for (let i = 0; i < DIMS; i++) s += (pixels[i] - MEAN[i]) * c[i]
    out[j] = s
  }
  return out
}

/** The image put back together from its first `k` coordinates: the mean plus coordinate × component, k times. */
export function reconstruct(coords: ArrayLike<number>, k: number): Float64Array {
  const out = Float64Array.from(MEAN)
  for (let j = 0; j < Math.min(k, coords.length); j++) {
    const c = COMPONENTS[j]
    const a = coords[j]
    for (let i = 0; i < DIMS; i++) out[i] += a * c[i]
  }
  return out
}

/** These 200 images' variance: the squared distance of each from the mean image, summed. */
export const TOTAL = DIGITS.reduce((s, d) => {
  let t = 0
  for (let i = 0; i < DIMS; i++) t += (d.pixels[i] - MEAN[i]) ** 2
  return s + t
}, 0)

/** The part of it along each component (the coordinate squared, summed over the images). */
const ALONG = Array.from({ length: K_MAX }, (_, j) => DIGITS.reduce((s, d) => s + d.coords[j] ** 2, 0))

/**
 * The share of these 200 images' variance the first k components keep: the squared coordinates summed, over the
 * total. The rest is exactly what putting the images back together from k numbers gets wrong (squared, summed).
 */
export function kept(k: number): number {
  let s = 0
  for (let j = 0; j < Math.min(k, K_MAX); j++) s += ALONG[j]
  return s / TOTAL
}

/** The fewest components that keep at least `share` of these images' variance (null past K_MAX). */
export function fewestFor(share: number): number | null {
  for (let k = 1; k <= K_MAX; k++) if (kept(k) >= share) return k
  return null
}

/** The same on the training images, from the eigenvalues: the fewest components for `share`. */
export function fewestForTrain(share: number): number {
  let s = 0
  for (let k = 1; k <= TRAIN_RATIO.length; k++) {
    s += TRAIN_RATIO[k - 1]
    if (s >= share - 1e-12) return k
  }
  return TRAIN_RATIO.length
}
export const trainKept = (k: number) => TRAIN_RATIO.slice(0, k).reduce((s, r) => s + r, 0)

/** The squared error of putting an image back from k numbers, summed over its 784 pixels. */
export function error(d: Digit, k: number): number {
  const r = reconstruct(d.coords, k)
  let s = 0
  for (let i = 0; i < DIMS; i++) s += (d.pixels[i] - r[i]) ** 2
  return s
}

/** The digits the experiment and the film show put back together: the first test image of each, in this order. */
export const SHOWN_LABELS = [0, 1, 2, 3, 4, 7] as const
export const SHOWN: Digit[] = SHOWN_LABELS.map((l) => DIGITS.find((d) => d.label === l)!)

/** Where each digit's images sit on the first two components, on average. */
export function digitMeans(): { label: number; c1: number; c2: number }[] {
  return Array.from({ length: 10 }, (_, label) => {
    const ds = DIGITS.filter((d) => d.label === label)
    return { label, c1: ds.reduce((s, d) => s + d.coords[0], 0) / ds.length, c2: ds.reduce((s, d) => s + d.coords[1], 0) / ds.length }
  })
}

/** The square the 2-number map draws: centred on the images' first two numbers, the same scale both ways. */
export const MAP_BOX = (() => {
  const c1 = DIGITS.map((d) => d.coords[0])
  const c2 = DIGITS.map((d) => d.coords[1])
  const mid: [number, number] = [(Math.min(...c1) + Math.max(...c1)) / 2, (Math.min(...c2) + Math.max(...c2)) / 2]
  const half = (Math.max(Math.max(...c1) - Math.min(...c1), Math.max(...c2) - Math.min(...c2)) / 2) * 1.08
  return { mid, half }
})()
