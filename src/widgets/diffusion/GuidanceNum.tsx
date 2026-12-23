import { guided } from "./GuidanceCloudLab"
import { hitRate } from "./guidance-core"

const pct = (v: number) => `${Math.round(v * 100)}%`
const cache = new Map<string, string>()
const memo = (k: string, f: () => string) => cache.get(k) ?? (cache.set(k, f()), cache.get(k)!)

export const TEXT_NUMBERS = {
  hit0: () => memo("hit0", () => pct(hitRate(0))),
  hit1: () => memo("hit1", () => pct(hitRate(1))),
  hit3: () => memo("hit3", () => pct(hitRate(3))),
  cov3: () => memo("cov3", () => pct(guided("ring", 3).covered)),
  cov8: () => memo("cov8", () => pct(guided("ring", 8).covered)),
}

export function GuideNum({ k }: { k: keyof typeof TEXT_NUMBERS }) {
  return <span className="tabular">{TEXT_NUMBERS[k]()}</span>
}
