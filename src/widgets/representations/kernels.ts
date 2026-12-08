import { HAND_KERNELS, type Kernel } from "./cnn"
import { LEARNED, digitOf } from "./data"

/*
 * The kernel choices both experiments offer: four written by hand, a hand-made one the reader clicks together, and the
 * eight a tiny network learned (data.ts). The `id` is what the page's controls hold.
 */

export const CUSTOM = "custom"
export const learnedId = (j: number) => `learned-${j}`

export interface KernelChoice {
  id: string
  label: string
  /** Shown under the chooser. */
  gist: string
  weights: Kernel
  /** True for the eight learned ones. */
  learned: boolean
}

export const CHOICES: KernelChoice[] = [
  ...HAND_KERNELS.map((k) => ({ id: k.id, label: `手写 · ${k.label}`, gist: k.gist, weights: k.weights, learned: false })),
  ...LEARNED.map((k, j) => ({
    id: learnedId(j),
    label: `学出来的 · 核 ${j + 1}`,
    gist: "小网络在 MNIST 上训练出来的 3×3 个数，没有人为它设定过要找什么",
    weights: k.weights,
    learned: true,
  })),
]

export function choice(id: string): KernelChoice | undefined {
  return CHOICES.find((c) => c.id === id)
}

/** The kernel behind an id; `custom` is the reader's own nine numbers. */
export function kernelOf(id: string, custom: Kernel): Kernel {
  return id === CUSTOM ? custom : (choice(id)?.weights ?? custom)
}

/** The experiments open on: the digit 7, the 「竖的边」 kernel. */
export const DEFAULT_DIGIT = 7
export const DEFAULT_KERNEL = "vertical"
export const DEFAULT_IMG = () => digitOf(DEFAULT_DIGIT).img

/** The four written by hand. */
export const HAND_CHOICES = CHOICES.filter((c) => !c.learned)
