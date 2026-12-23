import { NOISE_VALUES, type NoiseKey } from "./noise-numbers"

export function NoiseNum({ k }: { k: NoiseKey }) {
  return <span className="tabular">{NOISE_VALUES[k]}</span>
}
