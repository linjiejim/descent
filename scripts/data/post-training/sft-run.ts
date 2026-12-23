// The recorded runs of post-training/sft, and the fine-tuned model later lessons start from.
//   node scripts/data/post-training/sft-run.ts
// Reads public/data/pretraining/train-gpt/{model.json,couplets.txt}; writes public/data/post-training/sft/{run,model}.json.
// Deterministic (the seeds are in sft-core.ts). The model kept is the one fine-tuned on every training couplet.
import fs from "node:fs"
import path from "node:path"
import { DATA_SIZES, EVAL_EVERY, STEPS, SftTrainer, copyCounts, examples, makeTask, startModel, unseenTopics } from "../../../src/widgets/post-training/sft-core.ts"
import { packModel } from "../../../src/widgets/pretraining/train-gpt-pack.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const read = (f: string) => fs.readFileSync(path.join(ROOT, "public/data", f), "utf8")
const base = JSON.parse(read("pretraining/train-gpt/model.json")).model
const task = makeTask(base.chars, read("pretraining/train-gpt/couplets.txt"))
const out = path.join(ROOT, "public/data/post-training/sft")

const runs = DATA_SIZES.map((nData) => {
  const t = new SftTrainer(task, startModel(base, task), nData)
  const losses: number[] = []
  const looks = [{ step: 0, judged: t.evaluate() }]
  while (t.step < STEPS) {
    losses.push(Number(t.trainStep().toFixed(4)))
    if (t.step % EVAL_EVERY === 0) looks.push({ step: t.step, judged: t.evaluate() })
  }
  const unseen = t.evaluate(unseenTopics(task))
  const last = looks.at(-1)!.judged
  console.log(nData, "follow", last.follow, "form", last.form, "copied", last.copied, "unseen", unseen.follow, "base follow", looks[0].judged.follow, "form", looks[0].judged.form)
  console.log(" ", looks.map((l) => `${l.step}:${l.judged.follow.toFixed(2)}`).join(" "))
  if (nData === DATA_SIZES.at(-1)) fs.writeFileSync(path.join(out, "model.json"), JSON.stringify({ step: t.step, nData, follow: last.follow, model: packModel(t.model, task.chars) }))
  return { nData, losses, looks, unseen }
})
fs.writeFileSync(path.join(out, "run.json"), JSON.stringify({ steps: STEPS, runs }))

// the numbers the page quotes
const pick = (n: number) => runs.find((r) => r.nData === n)!
const end = (n: number) => pick(n).looks.at(-1)!.judged
const numbers = Object.fromEntries(DATA_SIZES.map((n) => [n, { ...copyCounts(end(n).answers, new Set(examples(task, n))), follow: end(n).follow, form: end(n).form, copied: end(n).copied, unseen: pick(n).unseen.follow }]))
fs.writeFileSync(path.join(ROOT, "src/widgets/post-training/sft-numbers.json"), JSON.stringify({ steps: STEPS, asked: end(913).asked, baseFollow: pick(913).looks[0].judged.follow, pairs: task.lines.length, unseenChars: task.unseen.length, example: task.lines.find((l) => l.startsWith("月")), baseAnswer: pick(913).looks[0].judged.answers[0].text, params: startModel(base, task).numParams(), bySize: numbers }) + "\n")
