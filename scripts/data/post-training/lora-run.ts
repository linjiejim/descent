// The recorded sweep of post-training/lora: the same task, ranks 1, 2, 4, 8 and everything, three seeds each.
//   node scripts/data/post-training/lora-run.ts 0 … node scripts/data/post-training/lora-run.ts 4    one rank each, to .cache/lora/
//   node scripts/data/post-training/lora-run.ts pack                                                 the five put together
// Reads public/data/pretraining/train-gpt/{model.json,couplets.txt}; writes src/widgets/post-training/lora-numbers.json.
// Deterministic.
import fs from "node:fs"
import path from "node:path"
import { judge, makeTask, startModel } from "../../../src/widgets/post-training/sft-core.ts"
import { CHOICES, LORA_LR, LORA_SEEDS, LORA_STEPS, LoraTrainer, SHOWN, trainable } from "../../../src/widgets/post-training/lora-core.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const read = (f: string) => fs.readFileSync(path.join(ROOT, "public/data", f), "utf8")
const base = JSON.parse(read("pretraining/train-gpt/model.json")).model
const task = makeTask(base.chars, read("pretraining/train-gpt/couplets.txt"))

const round = (a: ArrayLike<number>) => Array.from(a, (v) => Number(v.toFixed(5)))
const before = Float32Array.from(startModel(base, task).params.get(SHOWN)!.data)

const PARTS = path.join(ROOT, ".cache/lora")
const only = process.argv[2]
if (only === undefined) throw new Error("which rank? 0 to 4, or pack")
fs.mkdirSync(PARTS, { recursive: true })
const part = (i: number) => path.join(PARTS, `${i}.json`)

const one = (rank: (typeof CHOICES)[number]) => {
  let shown: { B: number[]; A: number[] } | { delta: number[] } | null = null
  const runs = LORA_SEEDS.map((seed) => {
    const t = new LoraTrainer(task, startModel(base, task), rank, seed)
    while (t.step < LORA_STEPS) t.trainStep()
    if (seed === LORA_SEEDS[0]) {
      const f = t.factors(SHOWN)
      shown = f ? { B: round(f.B), A: round(f.A) } : { delta: round(t.model.params.get(SHOWN)!.data.map((v, i) => v - before[i])) }
    }
    const j = judge(task, t.model)
    return { seed, follow: j.follow, form: j.form }
  })
  const count = trainable(startModel(base, task), rank)
  console.log(rank, count, runs.map((r) => `${r.follow.toFixed(2)}/${r.form.toFixed(2)}`).join(" "))
  return { rank, trainable: count, runs, shown }
}
if (only !== "pack") {
  fs.writeFileSync(part(Number(only)), JSON.stringify(one(CHOICES[Number(only)])))
  process.exit(0)
}
const rows = CHOICES.map((_, i) => JSON.parse(fs.readFileSync(part(i), "utf8")))
fs.writeFileSync(path.join(ROOT, "src/widgets/post-training/lora-numbers.json"), JSON.stringify({ steps: LORA_STEPS, lr: LORA_LR, total: startModel(base, task).numParams(), rows }) + "\n")
