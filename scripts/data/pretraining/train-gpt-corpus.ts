// The small corpus of pretraining/train-gpt: couplets (5，5。) using the most frequent characters across 五言绝句 and 五言律诗.
//   node scripts/data/pretraining/train-gpt-corpus.ts
// Reads public/data/corpus/tang-{wujue,wulv}.json, writes public/data/pretraining/train-gpt/couplets.txt (one couplet a line).
// Deterministic: same corpus files and SEED give the same bytes. Duplicates are removed (so no held-out line is also
// trained on as a whole couplet), then the lines are shuffled with SEED; the trainer holds out the last tenth.
import fs from "node:fs"
import path from "node:path"
import { rng } from "../../../src/engine/rng.ts"
import { TOP_CHARS } from "../../../src/widgets/pretraining/train-gpt-core.ts"

export { TOP_CHARS }
export const SEED = 1
const ROOT = path.resolve(import.meta.dirname, "../../..")
const poems = (f: string) => (JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus", f), "utf8")).poems as string[][]).map((p) => p[2])

export function buildCouplets(): string[] {
  const all = [...poems("tang-wujue.json"), ...poems("tang-wulv.json")]
  const count = new Map<string, number>()
  for (const p of all) for (const c of p) if (/\p{Script=Han}/u.test(c)) count.set(c, (count.get(c) ?? 0) + 1)
  const top = new Set([...count].sort((a, b) => b[1] - a[1]).slice(0, TOP_CHARS).map((x) => x[0]))
  const lines = all
    .flatMap((p) => p.match(/[^。？！]+[。？！]/gu) ?? [])
    .filter((c) => /^\p{Script=Han}{5}，\p{Script=Han}{5}。$/u.test(c) && [...c].every((ch) => ch === "，" || ch === "。" || top.has(ch)))
  return rng(SEED).shuffle([...new Set(lines)])
}

if (process.argv[1] === import.meta.filename) {
  const lines = buildCouplets()
  fs.writeFileSync(path.join(ROOT, "public/data/pretraining/train-gpt/couplets.txt"), lines.join("\n") + "\n")
  console.log(lines.length, "couplets,", new Set(lines.join("")).size, "characters")
}
