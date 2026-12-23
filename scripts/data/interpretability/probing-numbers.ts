/*
 * The numbers the film of interpretability/probing draws, from the same functions as the experiments:
 *   node scripts/data/interpretability/probing-numbers.ts
 * Writes src/widgets/interpretability/probing-numbers.json (probing.test.tsx recomputes it).
 */
import fs from "node:fs"
import path from "node:path"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { probingNumbers } from "../../../src/widgets/interpretability/probing-numbers.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)
fs.writeFileSync(path.join(ROOT, "src/widgets/interpretability/probing-numbers.json"), JSON.stringify(probingNumbers(play)) + "\n")
