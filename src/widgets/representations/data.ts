/*
 * The lesson's data, made offline by scripts/data/representations/cnn.py from the raw MNIST files: ten test images
 * (one per digit) and the eight 3×3 kernels a tiny network learned on 20,000 training images. Imported (not fetched)
 * so the experiments, the text's numbers and the film all read the same bytes, at once.
 */
import digitsFile from "../../../public/data/representations/cnn-digits.json"
import kernelsFile from "../../../public/data/representations/cnn-kernels.json"
import type { Img, Kernel } from "./cnn"

export interface Digit {
  label: number
  /** Position in MNIST's 10,000-image test set. */
  index: number
  /** 28 × 28 values in 0…1, row by row. */
  img: Img
}

export const DIGITS: Digit[] = digitsFile.digits.map((d) => ({ label: d.label, index: d.index, img: d.pixels.map((p) => p / 255) }))

export const digitOf = (label: number): Digit => DIGITS.find((d) => d.label === label) ?? DIGITS[0]

export interface Learned {
  weights: Kernel
  bias: number
}
export const LEARNED: Learned[] = kernelsFile.kernels
/** The tiny network the kernels come from: its size and how it does on MNIST's 10,000 test images. */
export const NET = {
  script: kernelsFile.script,
  seed: kernelsFile.seed,
  trainImages: kernelsFile.train.images,
  epochs: kernelsFile.train.epochs,
  params: kernelsFile.params,
  convParams: kernelsFile.convParams,
  testAccuracy: kernelsFile.testAccuracy,
  testImages: kernelsFile.testImages,
  description: kernelsFile.net,
}
