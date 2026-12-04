/**
 * How fast does each size actually learn, per step? Loss after a number of steps doesn't depend on the machine,
 * so combining it with the measured steps/second (node.json / browser.json) gives "loss after one minute on
 * device X" without having to train on that device.
 *
 *   node scripts/bench/progress.ts                writes scripts/bench/results/progress.json
 *
 * Validation loss on the synthetic corpus at a few step counts, for each config. Uses the default training
 * settings (AdamW lr 3e-3, betas 0.9/0.99, weight decay 0.1, clip 1.0).
 */
import fs from "node:fs"
import path from "node:path"
import { CONFIGS } from "./core.ts"
import { syntheticCorpus } from "../../src/engine/data.ts"
import { rng } from "../../src/engine/rng.ts"
import { GPTTrainer } from "../../src/engine/train.ts"

const CHECKPOINTS = [0, 25, 50, 100, 200, 400, 800]
const names = process.argv.slice(2).length ? process.argv.slice(2) : ["XS", "S", "M"]
const lrs = [3e-3, 1e-2]
const text = syntheticCorpus(rng(1), 60000)
const out: Record<string, Record<string, Record<number, number>>> = {}
for (const name of names) {
  const cfg = CONFIGS.find((c) => c.name === name)!
  const maxStep = name === "M" ? 200 : CHECKPOINTS.at(-1)!
  out[name] = {}
  for (const lr of lrs) {
    const t = new GPTTrainer({
      text,
      seed: 1,
      model: { nLayer: cfg.nLayer, nHead: cfg.nHead, nEmbd: cfg.nEmbd, blockSize: cfg.blockSize },
      train: { batchSize: cfg.batchSize, lr },
    })
    const curve: Record<number, number> = {}
    for (const c of CHECKPOINTS.filter((c) => c <= maxStep)) {
      while (t.step < c) t.trainStep()
      curve[c] = Number(t.evaluate(4).toFixed(3))
    }
    out[name][String(lr)] = curve
    console.error(name, "lr", lr, JSON.stringify(curve))
  }
}
const dir = path.join(import.meta.dirname, "results")
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, "progress.json"), JSON.stringify(out, null, 2))
