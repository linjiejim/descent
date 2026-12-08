/**
 * The numbers the 高维空间的直觉 film shows and says, against the lesson's own functions and seeds
 * (src/widgets/math/highdim.ts): every bar, line and dot on the stage comes from them, and these are the ones the
 * narration names.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB1 } from "@/widgets/math/AngleLab"
import { LAB_TITLE as LAB2, LAYOUT_LABEL } from "@/widgets/math/DistanceLab"
import { DIMS, PAIRS, POINTS, WALK_DIM, almostSquareCount, angleSample, angleShare, distanceSample, dotOf, typicalCos } from "@/widgets/math/highdim"
import { FILM_NUMBERS, HIST_DIMS, film } from "./Film"
import script from "./film.json"

const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const allText = script.lines.map((l) => `${l.text}\n${"caption" in l ? l.caption : ""}`).join("\n")

describe("高维空间的直觉 film: what it says is what it shows", () => {
  it("the histograms are 实验一's own samples at 2, 10, 100 and 1000 dimensions", () => {
    expect([...HIST_DIMS]).toEqual([2, 10, 100, 1000])
    for (const d of HIST_DIMS) expect(DIMS).toContain(d)
    HIST_DIMS.forEach((d, i) => expect(FILM_NUMBERS.hists[i]).toEqual(angleSample(d).bins.map((n) => n / PAIRS)))
  })

  it("in two dimensions every angle is as likely: the formula is flat", () => {
    expect(angleShare(2, 0, 5)).toBeCloseTo(5 / 180, 9)
    expect(angleShare(2, 85, 90)).toBeCloseTo(5 / 180, 9)
    expect(line("paper").caption).toContain("从 0° 到 180°，一样宽的每一段，机会都一样")
  })

  it("「一百维，九成以上落在 80° 到 100° 之间」, by the sample on screen and by the formula", () => {
    expect(line("bars").caption).toContain("一百维，九成以上落在 80° 到 100° 之间")
    expect(FILM_NUMBERS.band100).toBe("92.4%")
    expect(angleShare(100, 80, 100)).toBeGreaterThan(0.9)
  })

  it("「一千维，这一批的每一对，都落在 80° 到 100° 之间」, by the sample on screen (the page's own band), and the formula agrees", () => {
    expect(line("thousand").caption).toContain("这一批的每一对，都落在 80° 到 100° 之间")
    expect(FILM_NUMBERS.band1000).toBe(PAIRS)
    expect(angleShare(1000, 80, 100)).toBeGreaterThan(0.999)
  })

  it("chapter 2: squares add up to about 300, lengths about 17, the dot product's typical size about 17 = √300", () => {
    expect(WALK_DIM).toBe(300)
    expect(line("one").caption).toContain("各 300 个数")
    expect(line("len").caption).toContain("300 个加起来大多在 300 上下，再开根号，长度大多在 17 上下")
    expect(Math.abs(FILM_NUMBERS.sqEnd - 300)).toBeLessThan(50)
    expect(Math.round(FILM_NUMBERS.lenEnd)).toBe(18) // the one drawn first: 313, 17.7; 「大多」 is the bundle of 122 (widget tests)
    expect(Math.round(FILM_NUMBERS.typical)).toBe(17)
    expect(FILM_NUMBERS.root300.toFixed(1)).toBe("17.3")
    expect(line("dotSize").caption).toContain("典型大小：17 左右，约是 √300，远小于 300")
    // the first pair's dot product, shown on screen, is inside the band
    expect(Math.abs(FILM_NUMBERS.dotEnd)).toBeLessThan(FILM_NUMBERS.typical)
  })

  it("17 ÷ (17 × 17) ≈ 0.06, and 1/√300 says the same", () => {
    expect(FILM_NUMBERS.cosWorked).toBe("0.06")
    expect(line("cos").caption).toContain("典型的点积 17，除以 (17 × 17)，约 0.06")
    expect(typicalCos(300).toFixed(2)).toBe("0.06")
    expect(line("rule").caption).toContain("1/√维度")
  })

  it("chapter 4: the farthest is 26.2 times the nearest in two dimensions (「20 多倍」), 1.1 times at 1000", () => {
    expect(line("dist").caption).toContain(`随机撒 ${POINTS} 个点`)
    expect(Number(FILM_NUMBERS.ratio2)).toBeGreaterThan(20)
    expect(Number(FILM_NUMBERS.ratio2)).toBeLessThan(30)
    expect(line("far2").caption).toContain("20 多倍")
    expect(line("far2").text).toContain("这一把点里")
    expect(FILM_NUMBERS.ratio1000).toBe("1.1")
    expect(line("far1000").caption).toContain("1.1 倍")
  })

  it("the scatter the strip unrolls from is the experiment's own 2-D points", () => {
    const { query, points } = FILM_NUMBERS.plane
    const d2 = distanceSample(2, "random")
    expect(points.length).toBe(POINTS)
    points.forEach((p, k) => expect(Math.sqrt(dotOf(p.map((x, i) => x - query[i]), p.map((x, i) => x - query[i])))).toBeCloseTo(d2.dist[k], 12))
  })

  it("in clumps, the query's own clump is the nearer one", () => {
    const s = distanceSample(1000, "clusters")
    expect(s.same[s.nearestAt]).toBe(true)
    expect(line("clumps").text).toContain("查询点又落在其中一团")
  })

  it("the room for almost-square directions on screen is the <Deeper>'s guarantee", () => {
    expect(FILM_NUMBERS.pack).toBe(almostSquareCount(1000, 0.2))
    expect(FILM_NUMBERS.pack).toBe(22026)
    expect(line("sup").text).toContain("有一种假说")
  })

  it("names the experiments as the page does", () => {
    expect(line("todo1").text).toContain(LAB1)
    expect(line("todo3").text).toContain(LAB2)
    expect(LAYOUT_LABEL.clusters.startsWith("成团")).toBe(true)
    expect(DIMS[0]).toBe(2)
    expect(DIMS[DIMS.length - 1]).toBe(1000)
  })

  it("does not answer the guess before 实验一 (how often a cosine passes 0.2 at 300 dimensions)", () => {
    for (const s of ["0.2", "0.024", "千分之一", "万分之", "四千"]) expect(allText).not.toContain(s)
  })

  it("the poster is the 1000-dimension histogram with its band", () => {
    const b = film.timing.beats
    expect(film.poster).toBeGreaterThan(b.band1000)
    expect(film.poster).toBeLessThan(b.ortho)
  })
})
