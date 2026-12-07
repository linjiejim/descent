/**
 * The numbers the 没有标签也能学 film shows and says, against the lesson's own data and functions
 * (src/widgets/classic/): the film runs the experiment's k-means and PCA and draws them from the narration's beats,
 * and these are the moments the narration names.
 */
import { describe, expect, it } from "vitest"
import { LAB_TITLE as LAB2 } from "@/widgets/classic/DigitsLab"
import { LAB_TITLE as LAB1 } from "@/widgets/classic/KMeansLab"
import { BAD_START, GOOD_START, HALF_ANSWER } from "@/widgets/classic/UnsupNumbers"
import { DIGITS, SIZE, kept } from "@/widgets/classic/digits"
import { fLoss, pct1 } from "@/widgets/classic/format"
import { bestOfStarts, run } from "@/widgets/classic/kmeans"
import { CLOUD_PCA } from "@/widgets/classic/pca2"
import { FILM_NUMBERS, film, kAt, lineDeg } from "./Film"
import script from "./film.json"

const b = film.timing.beats
const line = (id: string) => {
  const l = script.lines.find((x) => x.id === id)
  if (!l) throw new Error(`no line ${id}`)
  return { text: l.text, caption: "caption" in l && l.caption ? l.caption : l.text }
}
const all = script.lines.map((l) => `${l.text}${"caption" in l ? l.caption : ""}`).join("")

describe("没有标签也能学 film: what it says is what it shows", () => {
  it("start 1's run: 677.5 after the first 分组, 54.9 when it stops", () => {
    const r = run("blobs", 3, GOOD_START)
    expect(FILM_NUMBERS.from).toBe(fLoss(r.states[1].loss!))
    expect(FILM_NUMBERS.to).toBe(fLoss(r.final))
    expect(line("drop").caption).toContain(`它从 ${FILM_NUMBERS.from}，降到了 ${FILM_NUMBERS.to}`)
    expect(line("drop").text).toContain("六百七十七点五")
    expect(line("drop").text).toContain("五十四点九")
  })

  it("chapter 2 walks start 1 the way the narration says: centres, 分组, 挪中心, then the burst, then 停下", () => {
    const r = run("blobs", 3, GOOD_START)
    const at = (t: number) => kAt(t, b)!
    expect(kAt(b.centres - 0.1, b)).toBeNull()
    expect(at(b.centres + 0.1).i).toBe(0)
    expect(at(b.centres + 0.1).groups).toBeNull()
    expect(at(b.join).i).toBe(1)
    expect(r.states[at(b.join).i].phase).toBe("assign")
    expect(r.states[at(b.mean + 0.95).i].phase).toBe("move")
    // 「有的点就换了组」: the second 分组 moves points; 「没有点换组」: the last one moves nobody
    expect(r.states[at(b.switch).i].phase).toBe("assign")
    expect(r.states[at(b.switch).i].moved).toBeGreaterThan(0)
    expect(at(b.noSwitch + 0.4).i).toBe(r.states.length - 1)
    expect(r.states[r.states.length - 1].moved).toBe(0)
    // the centres reach the end of the move: at the 挪中心 beat + its duration they sit at the group averages
    const moved = at(b.mean + 1)
    moved.centres!.forEach((c, j) => {
      expect(c[0]).toBeCloseTo(r.states[2].centres[j][0], 9)
      expect(c[1]).toBeCloseTo(r.states[2].centres[j][1], 9)
    })
  })

  it("chapter 3: the replay ends on 54.9 by 「五十四点九」; start 3 stops on 320.6 by 「三百二十点六」", () => {
    const end = kAt(b.to, b)!
    expect(end.r).toBe(run("blobs", 3, GOOD_START))
    expect(end.i).toBe(end.r.states.length - 1)
    const bad = kAt(b.badLoss, b)!
    expect(bad.r).toBe(run("blobs", 3, BAD_START))
    expect(bad.i).toBe(bad.r.states.length - 1)
    expect(FILM_NUMBERS.bad).toBe(fLoss(bad.r.final))
    expect(line("bad").caption).toContain(`损失停在 ${FILM_NUMBERS.bad}`)
    expect(line("bad").text).toContain("三百二十点六")
    // 「劈成两半」 is said while start 3 is already in its last grouping
    const split = kAt(b.split, b)!
    expect(split.r).toBe(bad.r)
    expect(split.r.states[split.i].groups).toEqual(bad.r.states[bad.r.states.length - 1].groups)
  })

  it("chapter 3: the losses drawn are the run's; the ten starts and the k = 1…6 bars are the experiment's", () => {
    const r = run("blobs", 3, GOOD_START)
    expect(FILM_NUMBERS.losses).toEqual(r.states.slice(1).map((s) => s.loss))
    for (let i = 1; i < FILM_NUMBERS.losses.length; i++) expect(FILM_NUMBERS.losses[i]).toBeLessThanOrEqual(FILM_NUMBERS.losses[i - 1])
    expect(FILM_NUMBERS.starts).toEqual(bestOfStarts("blobs", 3).runs.map((x) => x.final))
    expect(FILM_NUMBERS.bestK).toEqual([1, 2, 3, 4, 5, 6].map((k) => bestOfStarts("blobs", k).best.final))
    // 「中心越多，能降到的损失越低」
    for (let i = 1; i < FILM_NUMBERS.bestK.length; i++) expect(FILM_NUMBERS.bestK[i]).toBeLessThan(FILM_NUMBERS.bestK[i - 1])
    // 「中心越多」 shows the best k = 6 grouping
    const six = kAt(b.moreCentres + 0.7, b)!
    expect(six.r.k).toBe(6)
  })

  it("chapter 4: 28 × 28 = 784; the line settles on the first component as 「第一主成分」 is said, and is back on it by 「正好最少」", () => {
    expect(SIZE * SIZE).toBe(784)
    expect(line("digit").caption).toContain("28 × 28")
    expect(line("digit").caption).toContain("784")
    expect(line("pca").caption).toContain("784 维")
    for (const t of [b.pc1Word, b.oneNum, b.share94, b.least]) expect(lineDeg(t, b)).toBeCloseTo(CLOUD_PCA.deg, 6)
    // turned off it while 「那一小段」 is said, so the thrown-away part can be seen growing, and back for 「方差最大时」
    expect(Math.abs(lineDeg(b.atMax - 0.1, b) - CLOUD_PCA.deg)).toBeGreaterThan(20)
    // and turned through other angles while 「转动这条线」
    expect(Math.abs(lineDeg(b.changes, b) - CLOUD_PCA.deg)).toBeGreaterThan(20)
  })

  it("chapter 4: the cloud's first component keeps about 94%", () => {
    expect(FILM_NUMBERS.cloudShare).toBe("94%")
    expect(line("pc1").caption).toContain("约 94%")
    expect(line("pc1").text).toContain("约百分之九十四")
  })

  it("chapter 5: two numbers keep 15.7% of these 200 images' variance; one coordinate × 10 puts the component within 3° of it", () => {
    expect(FILM_NUMBERS.kept2).toBe(pct1(kept(2)))
    expect(FILM_NUMBERS.digits).toBe(DIGITS.length)
    expect(line("two").caption).toContain(`这 ${DIGITS.length} 张图，留下了 ${FILM_NUMBERS.kept2} 的方差`)
    expect(line("two").text).toContain("百分之十五点七")
    expect(Math.abs(FILM_NUMBERS.stretchedDeg)).toBeLessThan(3)
    expect(line("units").text).toContain("乘上十")
  })

  it("names the experiments the way the page does", () => {
    expect(LAB1).toBe("k-means 一步步分组")
    expect(LAB2).toBe("把手写数字压成几个数")
    expect(line("todo1").text).toContain(LAB1)
    expect(line("todo2").text).toContain(LAB2)
    expect(line("todo1").text).toContain("换数据、换 k、换起点")
    expect(line("todo2").text).toContain("保留几个方向")
  })

  it("keeps the two bets off the screen and out of the narration: no moons, no half-variance count", () => {
    expect(all).not.toMatch(/月牙|弯/)
    expect(all).not.toMatch(/一半|过半|十二|(?<![\d.])12(?![\d.])/)
    expect(HALF_ANSWER).toBe(12)
    expect(FILM_NUMBERS.rebuildKs).not.toContain(HALF_ANSWER)
  })

  it("the poster is chapter 2's groups with the bisector", () => {
    expect(film.poster).toBeGreaterThan(b.straight)
    expect(film.poster).toBeLessThan(b.step2)
  })
})
