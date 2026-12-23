/*
 * Every number the lesson inference/speculative quotes: node scripts/data/inference/speculative-numbers.ts
 * (200 whole poems from 「春风」 per setting, seed 1; speculative-core.ts).
 */
import fs from "node:fs"
import { rng } from "../../../src/engine/rng.ts"
import { loadWeights } from "../../../src/engine/serialize.ts"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { distance, round, firstCharExact, firstCharShares, gptDrafter, tableDrafter, tally, targetProbs, RULES } from "../../../src/widgets/inference/speculative-core.ts"

const read = (p: string) => {
  const b = fs.readFileSync(p)
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer
}
const play = makePlayModel(read("public/data/start/tang-wujue-gpt.bin"), JSON.parse(fs.readFileSync("public/data/corpus/tang-wujue.json", "utf8")))
const draft = loadWeights(read("public/data/inference/speculative-draft.bin")).model
const drafters = { table: tableDrafter(play), gpt: gptDrafter(draft) }
const speed = (["table", "gpt"] as const).flatMap((d) =>
  [1, 3, 5].map((k) => {
    const t = tally(play, drafters[d], k, "春风", 200)
    const row = { drafter: d, k, ...t, perCall: Math.round((t.chars / t.calls) * 100) / 100, accept: Math.round((t.kept / t.guesses) * 1000) / 1000 }
    console.log(row)
    return row
  }),
)
/* One round for the film: the first seed whose round keeps one or two guesses and then refuses one. */
let example: unknown = null
for (let seed = 1; seed < 500 && !example; seed++) {
  const r = round(play.model, drafters.gpt, [play.nl, ...play.tok.encode("春风")], 3, rng(seed))
  const kept = r.guesses.filter((g) => g.kept)
  const bad = r.guesses.find((g) => !g.kept)
  if (kept.length >= 1 && bad && bad.p < bad.q * 0.6 && kept.some((g) => g.p > g.q) && r.dropped.length === 1)
    example = {
      seed,
      guesses: r.guesses.map((g) => ({ ch: play.tok.chars[g.id], p: Math.round(g.p * 1e4) / 1e4, q: Math.round(g.q * 1e4) / 1e4, kept: g.kept })),
      dropped: r.dropped.map((i) => play.tok.chars[i]),
      extra: play.tok.chars[r.extra!.id],
    }
}
const ids = [play.nl, ...play.tok.encode("春风")]
const p = targetProbs(play.model, ids, 1)[0]
const check = (["table", "gpt"] as const).flatMap((d) =>
  RULES.map((rule) => ({
    drafter: d,
    rule,
    exact: Math.round(distance(p, firstCharExact(p, drafters[d](ids), rule)) * 1000) / 1000,
    drawn: Math.round(distance(p, firstCharShares(p, drafters[d](ids), rule, 100000, 3)) * 1000) / 1000,
  })),
)
const out = { draftParams: [...draft.params.values()].reduce((n, x) => n + x.size, 0), speed, check, example }
fs.writeFileSync("src/widgets/inference/speculative-numbers.json", JSON.stringify(out, null, 1) + "\n")
console.log(out)
