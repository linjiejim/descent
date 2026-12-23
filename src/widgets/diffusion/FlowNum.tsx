import { walk } from "./flow-core"

export const TEXT_NUMBERS = {
  straight1: () => walk("straight", "ring", 1).distance.toFixed(2),
  diffusion1: () => walk("diffusion", "ring", 1).distance.toFixed(2),
  straight6: () => walk("straight", "ring", 6).distance.toFixed(3),
  diffusion6: () => walk("diffusion", "ring", 6).distance.toFixed(3),
  reflow1: () => walk("reflow", "ring", 1).distance.toFixed(3),
}

export function FlowNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]()}</span>
}
