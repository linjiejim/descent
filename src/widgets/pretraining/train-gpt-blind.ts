/*
 * The blind test of pretraining/train-gpt: six couplets from three places (the reader's model, the same model trained
 * sixteen times longer, held-out lines of 《全唐诗》), two from each, in a seeded order. Every couplet shown is 合格,
 * so the shape gives nothing away.
 */
import { rng } from "../../engine/rng.ts"
import { COUPLET } from "./train-gpt-core.ts"

export type Where = "mine" | "long" | "real"

export const WHERE: { id: Where; label: string }[] = [
  { id: "mine", label: "刚训的小模型" },
  { id: "long", label: "训得更久的" },
  { id: "real", label: "唐诗原句" },
]

export interface Item {
  text: string
  where: Where
  /** a model's couplet that is a training couplet word for word */
  copied: boolean
}

export interface Couplet {
  text: string
  copied: boolean
}

export const PER_SOURCE = 2

export function makeRound(seed: number, mine: readonly Couplet[], long: readonly Couplet[], held: readonly string[]): Item[] {
  const r = rng(1000 + seed)
  const used = new Set<string>()
  const take = (where: Where, pool: readonly Couplet[]) => {
    const out: Item[] = []
    for (const c of r.shuffle([...pool])) {
      if (out.length === PER_SOURCE) break
      if (used.has(c.text) || !COUPLET.test(c.text)) continue
      used.add(c.text)
      out.push({ ...c, where })
    }
    return out
  }
  const items = [...take("mine", mine), ...take("long", long), ...take("real", held.map((text) => ({ text, copied: false })))]
  return r.shuffle(items)
}

export interface Score {
  right: number
  total: number
  /** real lines the reader took for a model's */
  realDoubted: number
  /** model lines the reader took for real */
  fooled: number
}

export function score(items: readonly Item[], guesses: readonly (Where | null)[]): Score {
  let right = 0
  let realDoubted = 0
  let fooled = 0
  items.forEach((it, i) => {
    if (guesses[i] === it.where) right++
    else if (it.where === "real" && guesses[i]) realDoubted++
    if (it.where !== "real" && guesses[i] === "real") fooled++
  })
  return { right, total: items.length, realDoubted, fooled }
}
