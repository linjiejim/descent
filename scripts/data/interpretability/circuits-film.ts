/* node scripts/data/interpretability/circuits-film.ts → src/widgets/interpretability/circuits-film.json */
import fs from "node:fs"
import path from "node:path"
import { makeTiny } from "../../../src/widgets/interpretability/circuits-core.ts"
import { circuitsFilm } from "../../../src/widgets/interpretability/circuits-film.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const bin = fs.readFileSync(path.join(ROOT, "public/data/interpretability/circuits/induction.bin"))
const tiny = makeTiny(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer)
fs.writeFileSync(path.join(ROOT, "src/widgets/interpretability/circuits-film.json"), JSON.stringify(circuitsFilm(tiny)) + "\n")
