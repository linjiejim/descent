/**
 * The numbers the film of attention/heads-mask draws, computed from the poem model of start/play.
 *
 *   node scripts/data/attention/heads-mask-numbers.ts
 *
 * Writes src/widgets/attention/heads-mask-numbers.ts (heads-mask.test.tsx recomputes them).
 */
import fs from "node:fs"
import path from "node:path"
import { computeNumbers } from "../../../src/widgets/attention/heads-mask-compute.ts"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const bin = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8"))
const play = makePlayModel(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength) as ArrayBuffer, corpus)

fs.writeFileSync(
  path.join(ROOT, "src/widgets/attention/heads-mask-numbers.ts"),
  `// Written by scripts/data/attention/heads-mask-numbers.ts; do not edit by hand.\nexport const HEADS_MASK_NUMBERS = ${JSON.stringify(computeNumbers(play))} as const\n`,
)
