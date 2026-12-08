/**
 * 「什么时候不需要深度学习」: the numbers the lab shows and the lesson, the film and the verdicts say. Every model is
 * trained here exactly as in the reader's browser (same generators, same seeds), so a change to the data, the models
 * or their settings that moves a quoted number fails here first.
 */
import { describe, expect, it } from "vitest"
import { render, fireEvent, screen, cleanup, act } from "@testing-library/react"
import { TooltipProvider } from "jim-learn/kit/ui"
import { boost, boostedPredict } from "./which-gbdt"
import { CASES, FEE_TABLE, SALES_COLUMNS, bestOf, caseById, feeRule, makeDataset, netParams, roughness, runMethod, score, waveParts, type CaseId, type MethodId, type MethodResult } from "./which-model"
import { fAcc, fErr, fScore } from "./which-format"
import { now, resetRunner } from "./which-runner"
import { verdict } from "./which-verdict"
import { rng } from "@/engine"
import { WhichModelLab } from "./WhichModelLab"

const results = (id: CaseId, variant: boolean) => Object.fromEntries(caseById(id).methods.map((m) => [m, now(id, variant, m)])) as unknown as Record<MethodId, MethodResult>

describe("gradient-boosted trees", () => {
  it("learns a step exactly and is deterministic", () => {
    const X = Array.from({ length: 60 }, (_, i) => [i / 10])
    const y = X.map(([x]) => (x < 3 ? 10 : 25))
    const m = boost(X, y, "regression", { rounds: 200, depth: 2, eta: 0.3, lambda: 0, minLeaf: 2 })
    for (const [x] of X) expect(boostedPredict(m, [x])).toBeCloseTo(x < 3 ? 10 : 25, 3)
    expect(JSON.stringify(boost(X, y, "regression"))).toBe(JSON.stringify(boost(X, y, "regression")))
  })

  it("classifies a threshold", () => {
    const X = Array.from({ length: 200 }, (_, i) => [i % 20, (i * 7) % 13])
    const y = X.map(([a]) => (a >= 8 ? 1 : 0))
    const m = boost(X, y, "classification")
    expect(X.every((x, i) => (boostedPredict(m, x) >= 0.5 ? 1 : 0) === y[i])).toBe(true)
  })
})

describe("the four cases: data", () => {
  it("prices every fee order on the table, and the switch raises 续重 by 1 yuan", () => {
    expect(feeRule(0.2, 1)).toBe(10)
    expect(feeRule(1, 1)).toBe(10)
    expect(feeRule(1.2, 1)).toBe(13)
    expect(feeRule(9.5, 1, 1)).toBe(10 + 9 * 4)
    const ds = makeDataset("fee", false)
    ds.xTrain.forEach((x, i) => expect(ds.yTrain[i]).toBe(feeRule(x[0], x.slice(1).indexOf(1))))
    expect(ds.xTrain.length).toBe(300)
    expect(ds.xTest.length).toBe(1000)
    expect(FEE_TABLE.map((z) => z.extra)).toEqual([2, 3, 5, 8])
  })

  it("has 12 columns for renewals (4 unrelated), 8 with the switch on", () => {
    expect(makeDataset("renew", false).columns.length).toBe(12)
    expect(makeDataset("renew", true).columns.length).toBe(8)
  })

  it("keeps the same held-out days for the sales case with 20 or 2000 training days", () => {
    const a = makeDataset("sales", false)
    const b = makeDataset("sales", true)
    expect(a.xTrain.length).toBe(20)
    expect(b.xTrain.length).toBe(2000)
    expect(b.xTest).toEqual(a.xTest)
    expect(a.columns).toEqual(SALES_COLUMNS)
  })

  it("makes a waveform out of its parts, and the hand-made feature is the summed squared steps", () => {
    const p = waveParts(rng(9), true)
    p.total.forEach((v, i) => expect(Math.abs(v - (p.sway[i] + p.hum[i]))).toBeLessThan(2))
    expect(p.hum.some((h) => h !== 0)).toBe(true)
    expect(waveParts(rng(9), false).hum.every((h) => h === 0)).toBe(true)
    expect(roughness([0, 1, 3])).toBe(5)
    expect(makeDataset("wave", true).xTrain[0].length).toBe(1)
  })
})

describe("the four cases: held-out scores (the lab's, the lesson's, the film's)", () => {
  resetRunner()
  const fee = results("fee", false)
  const renew = results("renew", false)
  const sales = results("sales", false)
  const wave = results("wave", false)

  it("算运费: the rule is exact; the learned models are approximations", () => {
    expect(fee.rule.test).toBe(0)
    expect(fErr(fee.net.test)).toBe("1.14")
    expect(fErr(fee.trees.test)).toBe("0.98")
    expect(fErr(fee.linear.test)).toBe("8.12")
    expect(bestOf(caseById("fee"), Object.values(fee))).toBe("rule")
  })

  it("算运费 with the new table: the models trained on the old orders fall behind, the rule doesn't", () => {
    const after = results("fee", true)
    expect(after.rule.test).toBe(0)
    expect(fErr(after.net.test)).toBe("4.12")
    expect(fErr(after.trees.test)).toBe("3.59")
    // the same trained network as before, only scored on the new prices
    expect(after.net.train).toBe(fee.net.train)
  })

  it("猜续订: trees first, by a clear margin", () => {
    expect(fAcc(renew.trees.test)).toBe("86.1%")
    expect(fAcc(renew.linear.test)).toBe("82.2%")
    expect(fAcc(renew.net.test)).toBe("80.3%")
    expect(renew.trees.test - Math.max(renew.linear.test, renew.net.test)).toBeGreaterThan(3)
  })

  it("猜续订 without the 4 unrelated columns: the network gains more than the trees, the trees still lead", () => {
    const after = results("renew", true)
    expect(after.net.test - renew.net.test).toBeGreaterThan(2 * Math.abs(after.trees.test - renew.trees.test))
    expect(after.net.test).toBeGreaterThan(renew.net.test)
    expect(bestOf(caseById("renew"), Object.values(after))).toBe("trees")
  })

  it("估销量 with 20 days: the linear model first; the network learns the training days almost exactly and is worst", () => {
    expect(fErr(sales.linear.test)).toBe("14.15")
    expect(fErr(sales.net.train)).toBe("1.26")
    expect(fErr(sales.net.test)).toBe("19.24")
    expect(bestOf(caseById("sales"), Object.values(sales))).toBe("linear")
    expect(sales.net.test).toBeGreaterThan(Math.max(sales.linear.test, sales.trees.test))
    expect(sales.net.train).toBeLessThan(0.1 * sales.net.test)
    // the knobs: 「一千两百多个」
    expect(netParams(SALES_COLUMNS.length)).toBe(1281)
  })

  it("估销量 with 2000 days: trees and network both beat the linear model, and the network has learned that rain flattens the effect of heat", () => {
    const after = results("sales", true)
    expect(after.trees.test).toBeLessThan(after.linear.test)
    expect(after.net.test).toBeLessThan(after.linear.test)
    const net = now("sales", true, "net")
    const day = (temp: number, rain: number) => [temp, 0, rain, 0, 0]
    const [dry20, dry35, wet20, wet35] = net.predict([day(20, 0), day(35, 0), day(20, 1), day(35, 1)])
    expect(wet35 - wet20).toBeLessThan(0.75 * (dry35 - dry20))
  })

  it("听故障: the network first by far; the linear model is a coin toss", () => {
    expect(fAcc(wave.net.test)).toBe("91.4%")
    expect(fAcc(wave.trees.test)).toBe("68.3%")
    expect(fAcc(wave.linear.test)).toBe("49.9%")
    expect(Math.abs(wave.linear.test - 50)).toBeLessThan(2)
    expect(bestOf(caseById("wave"), Object.values(wave))).toBe("net")
  })

  it("听故障: one sample alone tells little (「单看一个点看不出来」): the best single threshold on one sample is near a coin toss", () => {
    const ds = makeDataset("wave", false)
    let bestAcc = 0
    for (let c = 0; c < ds.xTrain[0].length; c++) {
      // the best cut on this one sample, chosen on the training rows, scored on the held-out ones
      const vals = [...new Set(ds.xTrain.map((x) => x[c]))].sort((a, b) => a - b)
      let best = { acc: 0, thr: 0, above: 1 }
      for (let k = 0; k < vals.length; k += 20)
        for (const above of [0, 1]) {
          const acc = ds.xTrain.reduce((n, x, i) => n + (((x[c] >= vals[k] ? 1 : 0) === above ? 1 : 0) === ds.yTrain[i] ? 1 : 0), 0) / ds.xTrain.length
          if (acc > best.acc) best = { acc, thr: vals[k], above }
        }
      const test = ds.xTest.reduce((n, x, i) => n + (((x[c] >= best.thr ? 1 : 0) === best.above ? 1 : 0) === ds.yTest[i] ? 1 : 0), 0) / ds.xTest.length
      bestAcc = Math.max(bestAcc, test)
    }
    expect(bestAcc).toBeLessThan(0.58)
  })

  it("听故障 with one hand-made feature: the linear model is as good as the network on the raw waveform", () => {
    const after = results("wave", true)
    expect(Math.abs(after.linear.test - wave.net.test)).toBeLessThan(1.5)
  })

  it("the network is best in exactly one case (the prediction's answer): 听故障", () => {
    const best = CASES.map((c) => bestOf(c, Object.values(results(c.id, false))))
    expect(best).toEqual(["rule", "trees", "linear", "net"])
    expect(best.filter((m) => m === "net").length).toBe(1)
  })

  it("the verdicts say these numbers, and never NaN", () => {
    for (const c of CASES)
      for (const v of [false, true])
        for (const pick of [...c.methods, "rule" as MethodId, null]) {
          const text = verdict(c.id, v, results(c.id, v), pick, results(c.id, false)).text
          expect(text).not.toMatch(/NaN|undefined|Infinity/)
        }
    expect(verdict("fee", false, fee, "rule").tone).toBe("good")
    expect(verdict("renew", false, renew, "net").tone).toBe("warn")
    expect(verdict("sales", false, sales, "linear").text).toContain(`${fErr(sales.net.train)} 杯`)
    expect(verdict("renew", true, results("renew", true), null, renew).text).toContain(`${fAcc(renew.net.test)} → ${fAcc(results("renew", true).net.test)}`)
    expect(fScore(caseById("wave"), wave.net.test)).toBe("91.4%")
    // with the one hand-made feature the linear model and the network tie at 91.9%: the sentence says so
    const withFeature = results("wave", true)
    expect(fScore(caseById("wave"), withFeature.linear.test)).toBe("91.9%")
    expect(fScore(caseById("wave"), withFeature.net.test)).toBe("91.9%")
    expect(verdict("wave", true, withFeature, null, wave).text).toContain("并列")
  })
})

describe("the same verdicts on other draws of the data", () => {
  // the lesson says: on 5 other random draws, the best class in every case stays the same
  for (const seed of [11, 22, 33, 44, 55])
    it(`seed ${seed}`, { timeout: 30_000 }, () => {
      const best = CASES.map((c) => {
        const ds = makeDataset(c.id, false, seed)
        return bestOf(c, c.methods.map((m) => runMethod(c.id, false, m, ds, seed)))
      })
      expect(best).toEqual(["rule", "trees", "linear", "net"])
    })
})

describe("the lab", () => {
  it("diagnoses, checks and locks the diagnosis; no NaN on the way", async () => {
    resetRunner()
    render(
      <TooltipProvider>
        <WhichModelLab />
      </TooltipProvider>,
    )
    fireEvent.click(screen.getByRole("radio", { name: "写规则" }))
    fireEvent.click(screen.getByRole("button", { name: "检验：现场算各方法的成绩" }))
    expect((screen.getByRole("radio", { name: "写规则" }) as HTMLButtonElement).disabled).toBe(true)
    // let the queue finish the case
    await act(async () => {
      for (let i = 0; i < 400 && !document.body.textContent?.includes("诊断对了"); i++) await new Promise((r) => setTimeout(r, 5))
    })
    expect(document.body.textContent).toContain("诊断对了")
    expect(document.body.textContent).toContain(`${fErr(now("fee", false, "net").test)} 元`)
    expect(document.body.textContent).not.toMatch(/NaN|undefined/)
    cleanup()
  })

  it("scores the rule only where there is one", () => {
    expect(caseById("renew").methods).not.toContain("rule")
    const ds = makeDataset("fee", false)
    expect(score(ds, (rows) => rows.map((r) => feeRule(r[0], r.slice(1).indexOf(1))))).toBe(0)
  })
})
