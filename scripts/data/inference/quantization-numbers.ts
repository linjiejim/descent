/*
 * Every number the lesson inference/quantization quotes: node scripts/data/inference/quantization-numbers.ts
 * (the model of 「先玩五分钟」, scored on the first 100 of its 366 held-out poems; quantization-core.ts).
 */
import fs from "node:fs"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { ALL_BITS, encode, heldOut, meanLoss, quantize, sizeBytes, writePoems, OPENINGS } from "../../../src/widgets/inference/quantization-core.ts"

const bin = fs.readFileSync("public/data/start/tang-wujue-gpt.bin")
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length) as ArrayBuffer, JSON.parse(fs.readFileSync("public/data/corpus/tang-wujue.json", "utf8")))
const poems = heldOut(play)
const table = (["tensor", "row"] as const).flatMap((grouping) =>
  ALL_BITS.map((bits) => {
    const m = quantize(play.model, bits, grouping)
    return { grouping, bits, loss: Math.round(meanLoss(play, m, poems) * 1e4) / 1e4, bytes: sizeBytes(m, bits, grouping) }
  }),
)
const out = {
  params: [...play.model.params.values()].reduce((n, p) => n + p.size, 0),
  table,
  step8over4: encode([1], 4).scale / encode([1], 8).scale,
  sample: [...play.model.params.get("transformer.h.0.attn.c_attn.weight")!.data.slice(0, 8)].map((v) => Math.round(v * 1e4) / 1e4),
  two: writePoems(play, quantize(play.model, 2, "tensor"), OPENINGS[0])[0],
}
fs.writeFileSync("src/widgets/inference/quantization-numbers.json", JSON.stringify(out, null, 1) + "\n")
console.log(out)
