/*
 * Writes the residual stream after block 1 of the poem model, at every position of the training and held-out poems,
 * for scripts/data/interpretability/sae-train.py:  node scripts/data/interpretability/sae-activations.ts <out dir>
 */
import fs from "node:fs"
import path from "node:path"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { idsOf, residuals, splitPoems } from "../../../src/widgets/interpretability/interp-activations.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const out = process.argv[2]
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)
for (const [name, poems] of Object.entries(splitPoems(play))) {
  const rows = new Float32Array(poems.length * 25 * 64)
  poems.forEach((p, i) => rows.set(residuals(play, idsOf(play, play.corpus.poems[p][2]))[1], i * 25 * 64))
  fs.writeFileSync(path.join(out, `${name}.f32`), rows)
  console.log(name, poems.length)
}
