/**
 * The numbers transformer/block's film and text show, computed from the poem model of start/play:
 *
 *   node scripts/data/transformer/block-numbers.ts
 *
 * Writes src/widgets/transformer/block-numbers.ts. block.test.tsx checks the file is current.
 */
import fs from "node:fs"
import path from "node:path"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { computeBlockNumbers } from "../../../src/widgets/transformer/block-stats.ts"

const root = path.resolve(import.meta.dirname, "../../..")
const buf = fs.readFileSync(path.join(root, "public/data/start/tang-wujue-gpt.bin"))
const corpus = JSON.parse(fs.readFileSync(path.join(root, "public/data/corpus/tang-wujue.json"), "utf8"))
const play = makePlayModel(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, corpus)
const out = `// Written by scripts/data/transformer/block-numbers.ts from the model of start/play. Do not edit by hand.\nexport const BLOCK_NUMBERS = ${JSON.stringify(computeBlockNumbers(play))}\n`
fs.writeFileSync(path.join(root, "src/widgets/transformer/block-numbers.ts"), out)
