// The recorded runs of pretraining/train-gpt, made with the same functions the page calls.
//   node scripts/data/pretraining/train-gpt-run.ts        (about ten minutes on an M1 Pro)
// Writes public/data/pretraining/train-gpt/
//   run.json    the page's own settings, seed 1, 3200 steps: the losses and what the model wrote at every checkpoint
//               (the film and the text quote it; 「直接看一份训好的记录」 shows it)
//   long.json   the same model, data and seed trained to LONG_STEPS: 「训得更久」 of the blind test, with how much of
//               what it writes is copied from the training couplets (and the same count for the model at 800 steps)
//   model.json  the weights at step 3200, packed as the page packs the reader's (「用你的模型写一首」 falls back to it)
//   (other seeds: train-gpt-seeds.ts)
// Everything is seeded; rerunning gives the same files on the same machine and Node version.
import fs from "node:fs"
import path from "node:path"
import { GPTTrainer } from "../../../src/engine/train.ts"
import { CHECKPOINTS, MAX_STEPS, MODEL, OPENINGS, SEED, TRAIN, VAL_BATCHES, corpusStats, probe, writeCouplets, coupletOf, type CorpusStats } from "../../../src/widgets/pretraining/train-gpt-core.ts"

import { packModel } from "../../../src/widgets/pretraining/train-gpt-pack.ts"

const DIR = path.resolve(import.meta.dirname, "../../../public/data/pretraining/train-gpt")
const text = fs.readFileSync(path.join(DIR, "couplets.txt"), "utf8")
const stats = corpusStats(text)
const LONG_STEPS = 12800
const COPY_SAMPLES = 1000
const round = (x: number) => Math.round(x * 1e4) / 1e4
const tidy = <T>(v: T): T => JSON.parse(JSON.stringify(v, (_, x) => (typeof x === "number" ? round(x) : x)))
const save = (name: string, v: unknown) => fs.writeFileSync(path.join(DIR, name), JSON.stringify(tidy(v)) + "\n")

/** Of COPY_SAMPLES written couplets: how many are 合格, how many of those are a training couplet word for word, and how many five-character halves are a training half line. */
function copies(t: GPTTrainer, stats: CorpusStats) {
  const good = writeCouplets(t.model, t.tokenizer, COPY_SAMPLES, 11).map(coupletOf).filter((l) => l !== null)
  const halves = good.flatMap((l) => l.split(/[，。]/).filter(Boolean))
  return { samples: COPY_SAMPLES, good: good.length, whole: good.filter((l) => stats.whole.has(l)).length, halves: halves.length, halfCopied: halves.filter((h) => stats.halves.has(h)).length, list: good }
}
/** The same count for held-out couplets the model never saw: what overlap there is without any copying. */
const heldHalves = stats.heldLines.flatMap((l) => l.split(/[，。]/).filter(Boolean))
const heldBase = { halves: heldHalves.length, halfCopied: heldHalves.filter((h) => stats.halves.has(h)).length, whole: stats.heldLines.filter((l) => stats.whole.has(l)).length, lines: stats.heldLines.length }

const setup = (seed: number) => ({ text, seed, model: MODEL, train: TRAIN })
const t = new GPTTrainer(setup(SEED))
const losses: number[] = []
const probes = []
let at800: ReturnType<typeof copies> | null = null
const t0 = Date.now()
const curve: { step: number; train: number; val: number }[] = []
for (let s = 0; s <= LONG_STEPS; s++) {
  if (s > 0) {
    const l = t.trainStep()
    if (s <= MAX_STEPS) losses.push(l)
  }
  if (CHECKPOINTS.includes(s)) probes.push(probe(t.model, t.tokenizer, stats, s, t.evaluate(VAL_BATCHES)))
  if (s % 800 === 0) {
    curve.push({ step: s, train: t.evaluate(VAL_BATCHES, "train"), val: t.evaluate(VAL_BATCHES) })
    console.error(s, ((Date.now() - t0) / 1000).toFixed(0) + "s", curve.at(-1)!.train.toFixed(3), curve.at(-1)!.val.toFixed(3))
  }
  if (s === 800) at800 = copies(t, stats)
  // the weights 「用你的模型写一首」 uses for a reader who has no model of their own; base64, so not rounded
  if (s === MAX_STEPS) fs.writeFileSync(path.join(DIR, "model.json"), JSON.stringify({ seed: SEED, step: s, model: packModel(t.model, t.tokenizer.chars) }) + "\n")
  if (s === MAX_STEPS) save("run.json", { seed: SEED, params: t.model.numParams(), vocab: t.tokenizer.vocabSize, couplets: stats.lines.length, trainCouplets: stats.trainLines.length, heldCouplets: stats.heldLines.length, chars: Array.from(text).length, losses, probes, openings: OPENINGS, held: probeHeld() })
}
/** The measurements on the held-out couplets themselves: the ruler's reading for real lines. */
function probeHeld() {
  let pairs = 0, seen = 0, chars = 0, common = 0
  for (const l of stats.heldLines)
    for (const half of l.split(/[，。]/).filter(Boolean)) {
      const cs = Array.from(half)
      cs.forEach((c, i) => {
        chars++
        if (stats.common.has(c)) common++
        if (i) { pairs++; if (stats.pairs.has(cs[i - 1] + c)) seen++ }
      })
    }
  return { pair: seen / pairs, common: common / chars }
}

const long = copies(t, stats)
const strip = ({ list, ...rest }: ReturnType<typeof copies>) => rest
const uniq = [...new Set(long.list)]
save("long.json", {
  steps: LONG_STEPS,
  seed: SEED,
  trainLoss: t.evaluate(VAL_BATCHES, "train"),
  valLoss: t.evaluate(VAL_BATCHES),
  curve,
  copies: strip(long),
  copies800: strip(at800!),
  held: heldBase,
  couplets: uniq.slice(0, 60).map((c) => ({ text: c, copied: stats.whole.has(c) })),
})
console.error("copies long", JSON.stringify(strip(long)), "800", JSON.stringify(strip(at800!)), "held", JSON.stringify(heldBase))

