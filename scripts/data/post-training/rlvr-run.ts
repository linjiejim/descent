// post-training/rlvr: one starting model, then REINFORCE under each reward rule, two seeds each.
//   node scripts/data/post-training/rlvr-run.ts <rule> <seed>   one run (about a minute), saved on its own
//   node scripts/data/post-training/rlvr-run.ts pack            the runs into src/widgets/post-training/rlvr-numbers.json
// Deterministic. The single runs live in public/data/post-training/rlvr/.
import fs from "node:fs"
import path from "node:path"
import { PRE, RL, RULES, RULE_IDS, SEEDS, SHOWN, RewardTrainer, copyModel, look, pretrain, type Look, type RuleId } from "../../../src/widgets/post-training/rlvr-core.ts"

const EVERY = 25
const root = path.resolve(import.meta.dirname, "../../..")
const dir = path.join(root, "public/data/post-training/rlvr")
const file = (id: string, seed: number) => path.join(dir, `${id}-${seed}.json`)

if (process.argv[2] === "pack") {
  const runs = Object.fromEntries(RULE_IDS.map((id) => [id, SEEDS.map((s) => JSON.parse(fs.readFileSync(file(id, s), "utf8")) as Look[])]))
  const out = path.join(root, "src/widgets/post-training/rlvr-numbers.json")
  fs.writeFileSync(out, JSON.stringify({ pre: PRE, rl: RL, params: pretrain({ ...PRE, steps: 0 }).numParams(), questions: SHOWN, runs }) + "\n")
} else {
  const id = process.argv[2] as RuleId
  const seed = Number(process.argv[3])
  const trainer = new RewardTrainer(copyModel(pretrain()), RULES[id], seed)
  const looks: Look[] = [look(trainer.model, RULES[id], 0)]
  while (trainer.step < RL.steps) {
    trainer.trainStep()
    if (trainer.step % EVERY === 0) looks.push(look(trainer.model, RULES[id], trainer.step))
  }
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(file(id, seed), JSON.stringify(looks) + "\n")
  const l = looks.at(-1)!
  console.log(id, seed, l.paid.toFixed(3), l.solved.toFixed(3), l.held.toFixed(3), l.distinct, l.top.text, l.top.share.toFixed(2))
}
