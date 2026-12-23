/*
 * Every number the lesson inference/sampling quotes: node scripts/data/inference/sampling-numbers.ts
 * (the model and corpus of 「先玩五分钟」; batch seed in sampling-core.ts).
 */
import fs from "node:fs"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { OPENING, batchStats, distributionAfter, kept, openingIds, topBars, writeBatch, writePoem, batchStreams } from "../../../src/widgets/inference/sampling-core.ts"

const bin = fs.readFileSync("public/data/start/tang-wujue-gpt.bin")
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) as ArrayBuffer, JSON.parse(fs.readFileSync("public/data/corpus/tang-wujue.json", "utf8")))
const round = (x: number) => Math.round(x * 1e5) / 1e5
const top = (opening: string, T: number, k = 6) => topBars(play, distributionAfter(play, openingIds(play, opening), { temperature: T }), k).map((b) => [b.ch, round(b.p)])
const nkept = (opening: string, o: object) => kept(distributionAfter(play, openingIds(play, opening), o))
const batch = (temperature: number) => {
  const poems = writeBatch(play, { temperature })
  return { ...batchStats(poems), first: poems[0].text }
}
const out = {
  vocab: play.tok.vocabSize,
  cold: top(OPENING, 0.5),
  plain: top(OPENING, 1),
  hot: top(OPENING, 2),
  bed: top("床前", 1, 1),
  keptTopP: { spring: nkept("春风", { topP: 0.8 }), bed: nkept("床前", { topP: 0.8 }) },
  greedy: batch(0),
  one: batch(1),
  two: batch(2),
  sample: writePoem(play, OPENING, {}, batchStreams()[1]).text,
}
fs.writeFileSync("src/widgets/inference/sampling-numbers.json", JSON.stringify(out, null, 1) + "\n")
console.log(out)
