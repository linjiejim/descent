/** 文生图系统: every station's real numbers for the tiny system (digit → condition → latent noise → denoise → decode). */
import { forward, gaussians } from "./diffusion-net"
import weights from "./mnist-weights.json"
import { LATENT, PIXELS, decodeLatent, encode, latentFrames, mnistNet, realDigit } from "./mnist-core"

export const STEPS = 20
export const GUIDANCE = 3

/** The vector the first layer of the denoiser adds for "draw this digit": the column of its weights for that slot. */
export function conditionVector(digit: number): number[] {
  const layer = mnistNet("latent").layers[0]
  const [out, inn] = layer.W.shape
  const column = inn - 11 + digit
  return Array.from({ length: out }, (_, r) => layer.W.data[r * inn + column])
}

export function pipeline(digit: number, seed: number) {
  const frames = latentFrames(digit, GUIDANCE, STEPS, 1, seed)
  return { condition: conditionVector(digit), noise: gaussians(LATENT, seed), frames, image: decodeLatent(frames[STEPS]) }
}

/** A real digit through the autoencoder and back. `nudge` adds to one of the latent numbers before decoding. */
export function roundTrip(digit: number, slot: number, nudge: number) {
  const image = realDigit(digit)
  const raw = encode(image)
  return { image, latent: standardise(raw), back: decodeNudged(raw, slot, nudge) }
}

const standardise = (raw: Float32Array) => raw.map((v, i) => (v - weights.zmean[i]) / weights.zstd[i])
function decodeNudged(raw: Float32Array, slot: number, nudge: number): Float32Array {
  const z = Float32Array.from(raw)
  z[slot] += nudge * weights.zstd[slot]
  return forward(mnistNet("dec"), z, 1)
}

export { LATENT, PIXELS }

/** Stable Diffusion v1-4's shapes, from its model card: an autoencoder that shrinks each side 8 times, into 4 channels. */
export const SD = { image: [512, 512, 3], latent: [64, 64, 4] } as const
export const sdRatio = () => (SD.image[0] * SD.image[1] * SD.image[2]) / (SD.latent[0] * SD.latent[1] * SD.latent[2])
