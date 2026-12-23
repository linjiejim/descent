// The numbers the film and the page quote, taken from the recorded runs (train-gpt-run.ts) and the corpus.
//   node scripts/data/pretraining/train-gpt-numbers.ts
import fs from "node:fs"
import path from "node:path"
import { numbersFrom } from "../../../src/widgets/pretraining/train-gpt-numbers.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const DIR = path.join(ROOT, "public/data/pretraining/train-gpt")
const read = (f: string) => fs.readFileSync(path.join(DIR, f), "utf8")
const out = numbersFrom(read("couplets.txt"), JSON.parse(read("run.json")), JSON.parse(read("long.json")), JSON.parse(read("seeds.json")))
fs.writeFileSync(path.join(ROOT, "src/widgets/pretraining/train-gpt-numbers.json"), JSON.stringify(out, null, 1) + "\n")
