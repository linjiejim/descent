import { realDistance, run } from "./DenoiseTimeLab"

export const TEXT_NUMBERS = {
  one: run("ring", 1, "even").distance.toFixed(3),
  twenty: run("ring", 20, "even").distance.toFixed(3),
  real: realDistance("ring").toFixed(3),
}

export function DenNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]}</span>
}
