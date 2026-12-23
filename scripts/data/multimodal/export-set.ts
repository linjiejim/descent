/** Writes the chapter's pictures for the training scripts: .cache/tmp/set.bin (uint8) and set.json.
 *  Run: node scripts/data/multimodal/export-set.ts */
import { mkdirSync, writeFileSync } from "node:fs"
import { TEST_FROM, TRAIN, pixels, specAt, type Spec } from "../../../src/widgets/multimodal/shapes-set.ts"

const root = new URL("../../../.cache/tmp/", import.meta.url)
mkdirSync(root, { recursive: true })
const groups: [string, Spec[]][] = [
  ["train", Array.from({ length: TRAIN }, (_, i) => specAt(i))],
  ["test", Array.from({ length: 1000 }, (_, i) => specAt(TEST_FROM + i))],
  ["held", Array.from({ length: 300 }, (_, i) => specAt(TEST_FROM + i, true))],
]
const meta: Record<string, number[][]> = {}
const bytes: number[] = []
for (const [name, specs] of groups) {
  meta[name] = specs.map((s) => [s.color, s.shape, s.count, s.seed])
  for (const s of specs) for (const v of pixels(s)) bytes.push(Math.round(v * 255))
}
writeFileSync(new URL("set.bin", root), Uint8Array.from(bytes))
writeFileSync(new URL("set.json", root), JSON.stringify(meta))
