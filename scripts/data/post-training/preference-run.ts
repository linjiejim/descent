// The pairs the reader judges in post-training/preference, and the recorded runs labelled by a rule.
//   node scripts/data/post-training/preference-run.ts
// Reads the fine-tuned model of post-training/sft; writes src/widgets/post-training/preference-numbers.json. Deterministic.
import fs from "node:fs"
import path from "node:path"
import { rng } from "../../../src/engine/rng.ts"
import { unpackModel } from "../../../src/widgets/pretraining/train-gpt-pack.ts"
import { makeTask } from "../../../src/widgets/post-training/sft-core.ts"
import { HAND_PAIRS, TASTES, preferenceCounts, labelByRule, makePairs, measure, runDpo, type Taste } from "../../../src/widgets/post-training/preference-core.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const read = (f: string) => fs.readFileSync(path.join(ROOT, "public/data", f), "utf8")
const task = makeTask(JSON.parse(read("pretraining/train-gpt/model.json")).model.chars, read("pretraining/train-gpt/couplets.txt"))
const packed = JSON.parse(read("post-training/sft/model.json")).model
const sft = () => unpackModel(packed)

const sets = [11, 12, 13].map((seed) => makePairs(task, sft(), HAND_PAIRS, seed))
// Archived runs used the earlier format check. Strict filtering changes the pool.
const pool = makePairs(task, sft(), 260, 5)
const rule = (Object.keys(TASTES) as Taste[]).map((taste) => {
  const all = labelByRule(pool, taste)
  const sizes = [HAND_PAIRS, all.length].map((n) => {
    const runs = [1, 2, 3].map((seed) => {
      const r = runDpo(task, sft(), rng(seed).shuffle([...all]).slice(0, n))
      return { liked: r.after[taste], follow: r.after.follow, won: preferenceCounts(r.margins).won }
    })
    console.log(taste, n, runs.map((r) => `${r.liked.toFixed(2)}/${r.follow.toFixed(2)} ${r.won}`).join("  "))
    return { n, runs }
  })
  return { taste, sizes }
})
const before = measure(task, sft())
console.log("before", before)
fs.writeFileSync(path.join(ROOT, "src/widgets/post-training/preference-numbers.json"), JSON.stringify({ before, sets, rule }) + "\n")
