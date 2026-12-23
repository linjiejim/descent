/**
 * Writes the numbers the lesson tokens/embedding-table quotes (text and film) from the poem GPT of start/play:
 *
 *   node scripts/data/tokens/embedding-table-data.ts   → src/widgets/tokens/embedding-table-data.ts
 */
import fs from "node:fs"
import path from "node:path"
import { makePlayModel } from "../../../src/widgets/start/play-model.ts"
import { computeData } from "../../../src/widgets/tokens/embedding-table-stats.ts"

const ROOT = path.resolve(import.meta.dirname, "../../..")
const b = fs.readFileSync(path.join(ROOT, "public/data/start/tang-wujue-gpt.bin"))
const corpus = JSON.parse(fs.readFileSync(path.join(ROOT, "public/data/corpus/tang-wujue.json"), "utf8"))
const data = computeData(makePlayModel(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer, corpus))
fs.writeFileSync(
  path.join(ROOT, "src/widgets/tokens/embedding-table-data.ts"),
  `// Written by scripts/data/tokens/embedding-table-data.ts; do not edit.\nimport type { TableData } from "./embedding-table-stats.ts"\n\nexport const TABLE_DATA: TableData = ${JSON.stringify(data, null, 1)}\n`,
)
console.log("written")
