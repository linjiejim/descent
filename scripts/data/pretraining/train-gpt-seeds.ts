// Is what seed 1 shows a matter of seed 1? Seeds 1–6, the page's settings, looked at after 25, 200, 400 and 800 steps.
//   node scripts/data/pretraining/train-gpt-seeds.ts        (a few minutes)
// Writes public/data/pretraining/train-gpt/seeds.json: the order the four readings come up in, and the margin behind
// the challenge's thresholds.
import fs from "node:fs"
import path from "node:path"
import { GPTTrainer } from "../../../src/engine/train.ts"
import { MODEL, TRAIN, VAL_BATCHES, corpusStats, passes, probe } from "../../../src/widgets/pretraining/train-gpt-core.ts"

const DIR = path.resolve(import.meta.dirname, "../../../public/data/pretraining/train-gpt")
const text = fs.readFileSync(path.join(DIR, "couplets.txt"), "utf8")
const stats = corpusStats(text)
const r4 = (x: number) => Math.round(x * 1e4) / 1e4

const rows = []
for (let seed = 1; seed <= 6; seed++) {
  const t = new GPTTrainer({ text, seed, model: MODEL, train: TRAIN })
  for (const step of [25, 200, 400, 800]) {
    while (t.step < step) t.trainStep()
    const p = probe(t.model, t.tokenizer, stats, step, t.evaluate(VAL_BATCHES))
    rows.push({ seed, step, ok: r4(p.ok), pair: r4(p.pair), common: r4(p.common), comma: r4(p.comma), stop: r4(p.stop), valLoss: r4(p.valLoss), passes: passes(p) })
    console.error("seed", seed, step, p.ok, p.common, p.comma, p.stop, p.pair.toFixed(2), p.valLoss.toFixed(3))
  }
}
fs.writeFileSync(path.join(DIR, "seeds.json"), JSON.stringify(rows) + "\n")
