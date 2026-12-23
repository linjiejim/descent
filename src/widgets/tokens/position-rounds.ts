/*
 * The rounds of the blind test. Each round is a line of a Tang poem cut just before its next character, the same
 * characters with everything but the last one shuffled (seeded), and which of the two models is shown as 甲.
 * The two-layer rounds use whole lines: on four or five characters the two-layer no-position model moves very
 * little, so the lesson's point (it moves at all) would be hard to see.
 */
import { rng } from "@/engine"
import type { Kind, Layers } from "./position-model"

export interface Round {
  layers: Layers
  /** What the models read. */
  text: string
  seed: number
  /** Which model is shown as 甲. */
  first: Kind
}

export const ROUNDS: Round[] = [
  { layers: 1, text: "床前看月光，疑是地上", seed: 1, first: "pos" },
  { layers: 1, text: "举头望山", seed: 2, first: "nopos" },
  { layers: 2, text: "床前看月光，疑是地上", seed: 1, first: "nopos" },
  { layers: 1, text: "春眠不觉", seed: 1, first: "nopos" },
  { layers: 2, text: "白日依山尽，黄河入海", seed: 1, first: "pos" },
]

/** Shuffle every character but the last (the one the model reads the next from), never giving the original back. */
export function shuffled(text: string, seed: number): string {
  const all = Array.from(text)
  const head = all.slice(0, -1)
  const r = rng(seed)
  const out = [...head]
  do r.shuffle(out)
  while (out.join("") === head.join(""))
  return out.join("") + all[all.length - 1]
}

export const other = (k: Kind): Kind => (k === "pos" ? "nopos" : "pos")
