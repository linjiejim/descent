/* The examples the film of interpretability/sae shows (FILM_FEATURE) and the four rounds of its lab: node scripts/data/interpretability/sae-film.ts */
import fs from "node:fs"
import path from "node:path"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { filmExamples, pageRounds } from "../../../src/widgets/interpretability/sae-core.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const read = (p: string) => fs.readFileSync(path.join(ROOT, p))
const bin = read("public/data/start/tang-wujue-gpt.bin")
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, JSON.parse(read("public/data/corpus/tang-wujue.json").toString()))
const sae = JSON.parse(read("public/data/interpretability/sae/sae.json").toString())
fs.writeFileSync(path.join(ROOT, "src/widgets/interpretability/sae-film.json"), JSON.stringify({ inputs: sae.mean.length, features: sae.features, heldOut: sae.heldOut, examples: filmExamples(play, sae) }) + "\n")
fs.writeFileSync(path.join(ROOT, "src/widgets/interpretability/sae-rounds.json"), JSON.stringify(pageRounds(play, sae), null, 1) + "\n")
