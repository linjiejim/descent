// How far does a small GPT get on five-character Tang couplets in N seconds, trained from scratch?
//   node scripts/data/pretraining/spike-tang.ts <top K characters> <layers> <heads> <width> <block> <batch> <lr> <seconds>
// 2026-12-23, M1 Pro, three at once: 300 2 4 32 24 8 0.01 40 → 1816 steps, val 3.98; line format appears by a few hundred steps.
import fs from "node:fs"
import { GPTTrainer } from "../../../src/engine/train.ts"
const [K, L, H, E, B, BS, lr, secs] = process.argv.slice(2).map(Number)
const P = (f: string) => JSON.parse(fs.readFileSync(new URL("../../../public/data/corpus/" + f, import.meta.url), "utf8")).poems.map((p: string[]) => p[2]) as string[]
const all = [...P("tang-wujue.json"), ...P("tang-wulv.json")]
const cnt = new Map<string, number>()
for (const p of all) for (const c of p) if (/\p{Script=Han}/u.test(c)) cnt.set(c, (cnt.get(c) ?? 0) + 1)
const top = new Set([...cnt].sort((a, b) => b[1] - a[1]).slice(0, K).map((x) => x[0]))
// couplets made only of the K most common characters
const couplets = all.flatMap((p) => p.match(/[^。？！]+[。？！]/gu) ?? []).filter((c) => [...c].every((ch) => "，。？！".includes(ch) || top.has(ch)))
const text = couplets.join("\n") + "\n"
const t = new GPTTrainer({ text, seed: 1, model: { nLayer: L, nHead: H, nEmbd: E, blockSize: B }, train: { batchSize: BS, lr } })
const tag = `K${K} ${L}x${E} b${B} bs${BS} lr${lr}`
console.log(tag, "couplets", couplets.length, "chars", text.length)
const t0 = Date.now(); let next = 50
while ((Date.now() - t0) / 1000 < secs) { t.trainStep(); if (t.step === next) { console.log(tag, "step", t.step, "s", ((Date.now() - t0) / 1000).toFixed(1), "val", t.evaluate(4).toFixed(3)); next *= 2 } }
console.log(tag, "END step", t.step, "val", t.evaluate(4).toFixed(3), "steps/s", (t.step / secs).toFixed(1))
console.log(JSON.stringify(t.sample("\n", 60)))
