// The recorded students of post-training/distillation, and the rounds of the reader's game.
//   node scripts/data/post-training/distillation-run.ts
// Reads public/data/pretraining/train-gpt/{model.json,couplets.txt}; writes src/widgets/post-training/distillation-numbers.json.
// Deterministic.
import fs from "node:fs"
import path from "node:path"
import { rng } from "../../../src/engine/rng.ts"
import { corpusStats, coupletOf } from "../../../src/widgets/pretraining/train-gpt-core.ts"
import { unpackModel } from "../../../src/widgets/pretraining/train-gpt-pack.ts"
import { COPY_SAMPLES, copyRate, STUDENT, STUDENT_DATA, STUDENT_SEEDS, STUDENT_STEPS, StudentTrainer, distributions, heldOutLoss, wellFormed, windowOf } from "../../../src/widgets/post-training/distillation-core.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const read = (f: string) => fs.readFileSync(path.join(ROOT, "public/data", f), "utf8")
const packed = JSON.parse(read("pretraining/train-gpt/model.json")).model
const chars = Array.from(packed.chars as string)
const id = (c: string) => chars.indexOf(c)
const stats = corpusStats(read("pretraining/train-gpt/couplets.txt"))
const teacher = unpackModel(packed)
const held = stats.heldLines.map((l) => windowOf(id, l))
const shuffled = rng(8).shuffle([...stats.trainLines])
const EVERY = 100

const rows = STUDENT_DATA.flatMap((n) =>
  (["hard", "soft"] as const).map((kind) => {
    const lines = shuffled.slice(0, n)
    const mine = new Set(lines)
    const runs = STUDENT_SEEDS.map((seed) => {
      const t = new StudentTrainer(STUDENT, chars.length, lines.map((l) => windowOf(id, l)), kind === "soft" ? teacher : null, seed)
      const curve: number[] = []
      while (t.step < STUDENT_STEPS) {
        t.trainStep()
        if (t.step % EVERY === 0) curve.push(Number(heldOutLoss(t.model, held).toFixed(3)))
      }
      // what it writes at the end: how often the shape is right, and how often it is one of its own couplets
      const r = rng(3)
      const written = Array.from({ length: COPY_SAMPLES }, () => coupletOf(t.model.generate([id("\n")], 13, r).map((i) => chars[i]).join("")))
      return { seed, curve, form: written.filter(Boolean).length / written.length, copied: copyRate(written, mine) }
    })
    console.log(n, kind, runs.map((r) => `best ${Math.min(...r.curve)} end ${r.curve.at(-1)} form ${r.form} copied ${r.copied}`).join(" | "))
    return { n, kind, runs }
  }),
)

// the game: a place inside a held-out couplet, the character that really came next, the teacher's likeliest other
// character, and three it finds very unlikely
const pick = rng(6)
const T = held[0].length - 1
const rounds: { context: string; answer: string; options: string[] }[] = []
const used = new Set<string>()
for (const line of rng(9).shuffle([...stats.heldLines])) {
  if (rounds.length === 6) break
  const w = windowOf(id, line)
  const p = distributions(teacher, w.slice(0, T), 1, T)
  for (const t of [3, 8, 2, 9, 7, 1]) {
    const answer = chars[w[t + 1]]
    const dist = Array.from(p.subarray(t * chars.length, (t + 1) * chars.length), (v, i) => [chars[i], v] as const)
      .filter(([c]) => /\p{Script=Han}/u.test(c) && c !== answer)
      .sort((a, b) => b[1] - a[1])
    if (!/\p{Script=Han}/u.test(answer) || used.has(answer) || dist[0][1] < 0.08) continue
    used.add(answer)
    const rare = pick.sample(dist.length - 150, 3).map((i) => dist[150 + i][0])
    rounds.push({ context: Array.from(line).slice(0, t).join(""), answer, options: pick.shuffle([dist[0][0], ...rare]) })
    break
  }
}
console.log(rounds)
fs.writeFileSync(
  path.join(ROOT, "src/widgets/post-training/distillation-numbers.json"),
  JSON.stringify({ steps: STUDENT_STEPS, every: EVERY, teacher: { loss: heldOutLoss(teacher, held), params: teacher.numParams() }, studentParams: new StudentTrainer(STUDENT, chars.length, [held[0]], null, 1).model.numParams(), held: held.length, rows, rounds }) + "\n",
)
