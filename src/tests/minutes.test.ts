/** The catalogue's minutes are the ones worked out from each lesson's film, text and experiments (npm run minutes). */
import { describe, expect, it } from "vitest"
import { allMinutes, experiments, measure } from "../../scripts/minutes"

describe("how long a lesson takes", () => {
  it("is what its film, text and experiments add up to: after changing them, run npm run minutes -- --write", () => {
    expect(allMinutes().filter((r) => r.minutes !== r.listed).map((r) => `${r.key}: ${r.listed} → ${r.minutes}`)).toEqual([])
  })

  it("counts prose and questions, not hints, headings, tables or what is folded away", () => {
    const mdx = [
      'import { A } from "@/widgets/classic/EnsembleLab"',
      "## 小标题",
      "正文四字",
      "| 表格 | 不算 |",
      '<Quiz\n  question="问题"\n  options={["甲", "乙"]}\n  answer={0}\n  hints={["", "提示不算"]}\n  explain="解释"\n/>',
      '<Deeper title="细究">\n\n折起来的\n\n</Deeper>',
    ].join("\n\n")
    expect(measure(mdx)).toEqual({ prose: 4, questions: 6, hints: 4, deeper: 6 })
  })

  it("counts an experiment by the frame its file draws, directly or through a sibling, and not the inline numbers", () => {
    expect(experiments('import { TreesNum } from "@/widgets/classic/TreesNumbers"\nimport { EnsembleLab } from "@/widgets/classic/EnsembleLab"\n\n<EnsembleLab />\n\n<TreesNum k="lr" />')).toEqual(["EnsembleLab"])
    expect(experiments('import { RescueWithCard } from "@/widgets/training/RescueWithCard"\n\n<RescueWithCard />')).toEqual(["RescueWithCard"])
  })
})
