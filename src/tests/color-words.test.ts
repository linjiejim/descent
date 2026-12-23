/**
 * Colours are named by hue or by how strong they are, never by dark or light: a heavier cell is darker on the light
 * theme and brighter on the dark one, so 「颜色越深，权重越大」 is backwards for half the readers. Say 浓 / 淡, and name a
 * ring or a dot by its shape, not 黑圈 (it is white on the dark theme).
 */
import fs from "node:fs"
import path from "node:path"
import { describe, expect, it } from "vitest"

const ROOT = path.resolve(__dirname, "..")
const files = ["content", "widgets", "films"]
  .flatMap((dir) => fs.readdirSync(path.join(ROOT, dir), { recursive: true, encoding: "utf8" }).map((f) => path.join(dir, f)))
  .filter((f) => /\.(mdx|tsx?)$|film\.json$/.test(f) && !/\.test\./.test(f))

const WRONG = /(?:颜色|底色|格子)[^，。；"]{0,4}(?:越深|越浅|深浅)|最深的格子|(?:深|浅)色(?!主题|下)|(?:深|浅)(?:蓝|红|绿|橙|紫|灰)|[黑白](?:圈|框|线|点)/

describe("colour words", () => {
  it("hold on both themes", () => {
    expect(files.length).toBeGreaterThan(500)
    const found = files.flatMap((file) =>
      fs.readFileSync(path.join(ROOT, file), "utf8").split("\n").flatMap((line, i) => {
        const m = WRONG.exec(line.replace(/直白的?|空白|明白/g, ""))
        return m ? [`${file}:${i + 1} ${m[0]}`] : []
      }),
    )
    expect(found).toEqual([])
  })
})
