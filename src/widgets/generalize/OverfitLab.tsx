import * as React from "react"
import { Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source, SwitchField, type Goal } from "@/lab"
import { BASE_N, DATA_RECIPE, DEGREES, GOALS, MAX_DEGREE, NEW_X, N_OPTIONS, ZERO, fitOf, type Fit } from "./overfit"
import { fBar, fLoss, fTimes } from "./overfit-format"
import { CurveLegend, CurvePlot, OVERFIT_COLORS, curveExits } from "./overfit-plots"

/*
 * 「背下来，还是学会了」: polynomials of degree 0 to 11 fitted (least squares) to the first n training points; the
 * training loss and the loss on sixty new points side by side. The chart on the right fills in the degrees the
 * learner has tried. The three goals are judged here, in one place (judge), from the fits' real numbers.
 */

export const CHALLENGE_ID = "generalize/overfitting:memorize"
export const DEFAULT_DEGREE = 1

/** The fit with the lowest new-data loss on these n points. */
export function bestFit(n: number): Fit {
  return DEGREES.map((d) => fitOf(d, n)).reduce((a, f) => (f.test < a.test ? f : a))
}

/** Each goal from the fit on screen. Exported for the tests. */
export function judge(degree: number, n: number) {
  const f = fitOf(degree, n)
  return {
    memorize: n === GOALS.memorize.n && f.train <= ZERO,
    good: n === GOALS.good.n && f.test < GOALS.good.bar,
    more: degree === GOALS.more.degree && f.test < GOALS.more.bar,
  }
}

export type Verdict = "memorized" | "overfit" | "underfit" | "fine"

/** What the fit on screen is, by its numbers against the best degree on the same points. Exported for the tests. */
export function verdict(degree: number, n: number): Verdict {
  const f = fitOf(degree, n)
  const best = bestFit(n)
  if (f.train <= ZERO) return "memorized"
  // both losses high first (a flat line at any number of points), then the train-low, new-high pattern
  if (f.test > 1.5 * best.test && f.train > 2 * best.train) return "underfit"
  if (f.test > 1.5 * best.test && f.train < f.test) return "overfit"
  return "fine"
}

/** The plain-words state under the experiment. Exported for the tests. */
export function note(degree: number, n: number): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const f = fitOf(degree, n)
  const best = bestFit(n)
  switch (verdict(degree, n)) {
    case "memorized":
      return {
        tone: "bad",
        text: `训练损失是 0：${degree} 阶有 ${degree + 1} 个系数，曲线穿过了全部 ${n} 个训练点，连每个点的噪声一起背了下来。新数据上的损失是 ${fLoss(f.test)}，是这 ${n} 个训练点上最好的 ${best.degree} 阶（${fLoss(best.test)}）的 ${fTimes(f.test / best.test)} 倍。`,
      }
    case "overfit":
      return {
        tone: "warn",
        text: `过拟合：训练损失 ${fLoss(f.train)}，新数据上 ${fLoss(f.test)}，差了 ${fTimes(f.test / f.train)} 倍。训练点之间的曲线拐得厉害，在新点上差得多。`,
      }
    case "underfit":
      return {
        tone: "warn",
        text: `欠拟合：训练损失 ${fLoss(f.train)}，新数据上 ${fLoss(f.test)}，两个都高。${degree === 0 ? "0 阶是一条水平线" : degree === 1 ? "1 阶是一条直线" : `${degree} 阶的曲线`}，跟不上数据那道弯。`,
      }
    default:
      return f === best
        ? { tone: "good", text: `新数据上的损失 ${fLoss(f.test)}：在这 ${n} 个训练点上，各个阶数里它最低。训练损失 ${fLoss(f.train)}，并不是最低的。` }
        : { tone: "neutral", text: `新数据上的损失 ${fLoss(f.test)}，训练损失 ${fLoss(f.train)}。这 ${n} 个训练点上，新数据上最低的是 ${best.degree} 阶（${fLoss(best.test)}）。` }
  }
}

/** Losses under this are drawn on the chart's floor (a training loss of zero has no place on a log axis). */
const CHART_FLOOR = 1e-4
const CHART_TOP = 20
const onChart = (v: number) => Math.min(CHART_TOP, Math.max(CHART_FLOOR, v))

function LossByDegree({ n, tried, degree }: { n: number; tried: number[]; degree: number }) {
  const fits = tried.map((d) => fitOf(d, n))
  const cur = fitOf(degree, n)
  return (
    <Plot
      height={190}
      ariaLabel={`试过的 ${tried.length} 个阶数上的两个损失，${n} 个训练点`}
      x={{ min: 0, max: MAX_DEGREE, label: "阶数", ticks: [0, 1, 3, 5, 7, 9, 11], format: (v) => String(v) }}
      y={{ min: CHART_FLOOR, max: CHART_TOP, log: true, ticks: [0.001, 0.01, 0.1, 1, 10], format: (v) => (v >= 1 ? String(v) : String(Number(v.toPrecision(1)))) }}
      series={[
        { label: "训练损失", color: OVERFIT_COLORS.train, points: fits.map((f) => [f.degree, onChart(f.train)] as const) },
        { label: "新数据上的损失", color: OVERFIT_COLORS.test, points: fits.map((f) => [f.degree, onChart(f.test)] as const) },
      ]}
      markers={[
        { x: degree, y: onChart(cur.train), color: OVERFIT_COLORS.train },
        { x: degree, y: onChart(cur.test), color: OVERFIT_COLORS.test },
      ]}
      lines={[{ y: GOALS.good.bar, label: fBar(GOALS.good.bar) }]}
    />
  )
}

export function OverfitLab() {
  const [degree, setDegree] = React.useState(DEFAULT_DEGREE)
  const [n, setN] = React.useState<number>(BASE_N)
  const [showTruth, setShowTruth] = React.useState(false)
  const [tried, setTried] = React.useState<number[]>([DEFAULT_DEGREE])

  const pickDegree = (d: number) => {
    const v = Math.round(d)
    setDegree(v)
    setTried((t) => (t.includes(v) ? t : [...t, v].sort((a, b) => a - b)))
  }
  const pickN = (v: number) => setN(N_OPTIONS.reduce((a, o) => (Math.abs(o - v) < Math.abs(a - v) ? o : a)))
  const reset = () => {
    setDegree(DEFAULT_DEGREE)
    setN(BASE_N)
    setShowTruth(false)
    setTried([DEFAULT_DEGREE])
  }

  const f = fitOf(degree, n)
  const j = judge(degree, n)
  const nt = note(degree, n)
  const now = `现在 ${degree} 阶、${n} 个训练点：训练损失 ${fLoss(f.train)}，新数据上 ${fLoss(f.test)}`

  const goals: Goal[] = [
    {
      id: "memorize",
      text: `只用 ${GOALS.memorize.n} 个训练点，让曲线穿过每一个训练点（训练损失降到 0）`,
      met: j.memorize,
      status: n !== GOALS.memorize.n ? `现在是 ${n} 个训练点` : now,
      hint: `阶数越高，曲线越灵活。${BASE_N} 个点，要几个系数才能全部穿过？`,
    },
    {
      id: "good",
      text: `只用 ${GOALS.good.n} 个训练点，让新数据上的损失低于 ${fBar(GOALS.good.bar)}`,
      met: j.good,
      status: n !== GOALS.good.n ? `现在是 ${n} 个训练点` : now,
      hint: "训练损失最低的那个阶数不是答案。把阶数从小到大拖一遍，看右边的图上，新数据上的损失在哪里最低。",
    },
    {
      id: "more",
      text: `用 ${GOALS.more.degree} 阶，让新数据上的损失也低于 ${fBar(GOALS.more.bar)}`,
      met: j.more,
      status: degree !== GOALS.more.degree ? `现在是 ${degree} 阶` : now,
      hint: `${GOALS.more.degree} 阶不许动，能动的只剩训练点的个数。训练点比 ${GOALS.more.degree + 1} 个多很多时，${GOALS.more.degree + 1} 个系数还能穿过每一个点吗？`,
    },
  ]

  return (
    <Lab
      title="背下来，还是学会了"
      hint="拖阶数和训练点的个数。盯住两个数：训练损失，和新数据上的损失。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`数据由一条正弦曲线（一整个波）加上标准差 ${DATA_RECIPE.noise} 的正态噪声生成，随机种子固定。训练点最多 ${DATA_RECIPE.nMax} 个，拖滑条时取其中前 n 个；头 ${BASE_N} 个训练点刻意铺开（每十二分之一的区间里取一个），其余训练点和 ${NEW_X.length} 个新数据在 0 到 1 里随机取，标签都用同一条曲线和同一种噪声生成。新数据不用来拟合系数，只用来打分（本课也拿它挑阶数、挑步数，所以它兼当「验证」用）。每个阶数的系数在你的浏览器里当场解出：让训练损失（均方误差）最小的那一组，也就是最小二乘。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <CurvePlot coef={f.coef} n={n} showTruth={showTruth} label={`${n} 个训练点、${NEW_X.length} 个新数据和 ${degree} 阶多项式拟合出的曲线`} />
              <CurveLegend n={n} showTruth={showTruth} cut={curveExits(f.coef).length > 0} />
            </figure>
            <figure className="m-0 min-w-0">
              <LossByDegree n={n} tried={tried} degree={degree} />
              <figcaption className="mt-1 text-caption text-muted-foreground">你试过的阶数上的两个损失（纵轴是对数刻度，小于 0.0001 的画在最底下，训练损失为 0 也在那里），虚线是第二、三关的 {fBar(GOALS.good.bar)}</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="阶数" value={degree} onChange={pickDegree} min={0} max={MAX_DEGREE} step={1} format={(v) => `${Math.round(v)} 阶`} color={OVERFIT_COLORS.fit} />
        <SliderField label="训练点" value={n} onChange={pickN} min={N_OPTIONS[0]} max={N_OPTIONS[N_OPTIONS.length - 1]} step={BASE_N} format={(v) => `${Math.round(v)} 个`} color={OVERFIT_COLORS.train} />
        <SwitchField label="显示生成数据的曲线" checked={showTruth} onChange={setShowTruth} hint="真实的问题里看不到这条曲线" />
      </LabControls>
      <LabReadouts>
        <Readout label="系数" value={degree + 1} sub={`${degree} 阶多项式`} />
        <Readout label="训练损失" value={fLoss(f.train)} color={OVERFIT_COLORS.train} sub={`${n} 个训练点上`} />
        <Readout label="新数据上的损失" value={fLoss(f.test)} color={OVERFIT_COLORS.test} sub={`${NEW_X.length} 个新数据上`} />
      </LabReadouts>
      <LabNote tone={nt.tone}>{nt.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
