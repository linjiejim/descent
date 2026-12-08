import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, MyModelCard, Plot, Readout, Segmented, SliderField, Source, SwitchField, trace, type Goal } from "@/lab"
import { DATA_RECIPE, RADII, REPORT, ROWS, SPLITS, TRAINING, pickByValidation, scores, seenInTraining, type Model, type Scores, type SplitMode } from "./tvt"
import { num, pct } from "./tvt-format"
import { KIND_COLORS, KIND_NAMES, Plane, SEEN_COLOR } from "./tvt-plots"
import { everything, useModels } from "./tvt-store"

/*
 * 「一份好得可疑的报告」: the diagnosis. The report shuffled the rows, so a sample's three near-identical rows landed
 * in different parts, and validation rewarded the radius that memorises. The reader finds the copies, keeps each
 * sample's rows together, picks the radius on validation alone, opens the test set once, and keeps the model as
 * 「我的模型」's classifier. Every model is trained live by the engine (tvt.ts, tvt-store.ts); the goals are judged
 * here, in one place, from those numbers.
 */

export const LAB_TITLE = "一份好得可疑的报告"
export const CHALLENGE_ID = "generalize/train-val-test:leak"
export const SPLIT_LABELS: Record<SplitMode, string> = { row: "按行随机分", item: "同一样本的三行分在一起" }
export const TEST_BUTTON = "用测试集评一次"
export const SEEN_SWITCH = "标出副本"

const SPLIT_OPTIONS = (["row", "item"] as SplitMode[]).map((v) => ({ value: v, label: SPLIT_LABELS[v] }))
const REPORT_INDEX = RADII.indexOf(REPORT.radius as (typeof RADII)[number])

type Tests = Record<SplitMode, number[]>
const NO_TESTS: Tests = { row: [], item: [] }

/** Validation accuracy at every radius of a split, or null until all seven are trained. */
function sweepOf(get: (mode: SplitMode, r: number) => Model | undefined, mode: SplitMode) {
  const rows = RADII.map((radius) => {
    const m = get(mode, radius)
    return m ? { radius, scores: scores(m) } : null
  })
  return rows.every(Boolean) ? (rows as { radius: number; scores: Scores }[]) : null
}

/** The goals and the state in words, from the numbers: one place. Exported for the tests. */
export function judge(mode: SplitMode, radius: number, tests: Tests, best: number | null) {
  const mine = tests.item
  const clean = mode === "item"
  const once = clean && mine.length === 1 && best !== null && mine[0] === best
  // the card takes the model only when the goal is met: validation picked this radius, and it was the one test run
  const ready = once && mine[0] === radius
  return { clean, once, ready, testedHere: tests[mode].includes(radius), reused: tests[mode].length > 1 }
}

export function LeakLab() {
  const [mode, setMode] = React.useState<SplitMode>(REPORT.mode)
  const [ri, setRi] = React.useState(REPORT_INDEX)
  const [showSeen, setShowSeen] = React.useState(false)
  const [tests, setTests] = React.useState<Tests>(NO_TESTS)
  const radius = RADII[ri]
  const get = useModels(everything(mode, radius))
  const model = get(mode, radius)
  const s = model ? scores(model) : null
  const sweep = sweepOf(get, mode)
  const itemSweep = sweepOf(get, "item")
  const best = sweep ? pickByValidation(sweep) : null
  const itemBest = itemSweep ? pickByValidation(itemSweep) : null
  const report = get(REPORT.mode, REPORT.radius)
  const reportFresh = report ? scores(report).fresh : null
  const j = judge(mode, radius, tests, itemBest)
  // the simulated new samples stay hidden until this split's test set has been opened
  const revealed = tests[mode].length > 0

  const split = SPLITS[mode]
  const seen = seenInTraining(mode, "val")
  const valRows = split.val.length

  const reset = () => {
    setMode(REPORT.mode)
    setRi(REPORT_INDEX)
    setShowSeen(false)
    setTests(NO_TESTS)
  }
  const test = () => setTests((t) => ({ ...t, [mode]: [...t[mode], radius] }))

  const point = (pick: (x: Scores) => number) =>
    RADII.map((r) => {
      const m = get(mode, r)
      return [r, m ? pick(scores(m)) * 100 : Number.NaN] as const
    })

  const note = ((): { tone: "neutral" | "good" | "warn" | "bad"; text: string } => {
    if (!s) return { tone: "neutral", text: `正在训练半径 ${num(radius)} 的分类器…` }
    if (j.reused)
      return { tone: "bad", text: `这份测试集已经评了 ${tests[mode].length} 次。看过它的分数再换半径、再评，它就成了又一个拿来挑选的验证集，挑中的分数往往偏乐观。点「恢复初始值」，在同一批数据上重走一遍流程。` }
    if (tests[mode].length === 1 && !j.testedHere)
      return { tone: "warn", text: `测试集已经在半径 ${num(tests[mode][0])} 上评过一次了。现在换了半径，再评就是拿测试集来挑。` }
    if (mode === "row")
      return {
        tone: "warn",
        text: `按行随机分：验证集 ${valRows} 行里有 ${seen.length} 行，同一样本的另一条近似测量在训练集里。半径 ${num(radius)}：验证 ${pct(s.val)}。${radius === REPORT.radius ? "这就是报告里的模型。" : ""}${revealed ? `另抽的模拟新样本上是 ${pct(s.fresh)}。` : ""}`,
      }
    if (j.testedHere)
      return {
        tone: "good",
        text: `测试集评了一次：${pct(s.test)}。另抽的模拟新样本上是 ${pct(s.fresh)}${reportFresh !== null ? `，报告里那个模型是 ${pct(reportFresh)}` : ""}。`,
      }
    return {
      tone: "neutral",
      text: `三行分在一起：验证集里的样本，训练集里一行也没有。半径 ${num(radius)}：验证 ${pct(s.val)}。${best === null ? "其余半径还在训练…" : ""}`,
    }
  })()

  const goals: Goal[] = [
    {
      id: "clean",
      text: "让验证集里没有训练集见过的样本",
      met: j.clean,
      status: `现在验证集 ${valRows} 行里，${seen.length} 行的样本在训练集里也有另一条测量`,
      hint: `打开「${SEEN_SWITCH}」：红圈里的验证行，同一样本的另外一两行在训练集里，几乎一模一样。换一种分法。`,
    },
    {
      id: "once",
      text: "只看验证集挑出半径，再用测试集评一次",
      met: j.once,
      status: !j.clean ? "现在的分法还有泄漏" : tests.item.length === 0 ? "测试集还没打开" : tests.item.length > 1 ? `测试集评了 ${tests.item.length} 次` : `测试集在半径 ${num(tests.item[0])} 上评过一次`,
      hint: `看右边图里的验证准确率，挑最高的那个半径（一样高就挑大的${best !== null ? `；这种分法下是 ${num(best)}` : ""}），再点「${TEST_BUTTON}」。只评一次。`,
    },
  ]

  const tested = tests[mode].includes(radius) && s
  const myState = model && j.ready ? { mode, radius, b: Number(model.b.toFixed(5)), w: Array.from(model.w, (v) => Number(v.toFixed(5))), centers: Array.from(model.centers, (v) => Number(v.toFixed(4))) } : undefined

  return (
    <>
      <Lab
        title={LAB_TITLE}
        hint={`报告按行随机分数据，七个半径里挑了验证集上最好的 ${num(REPORT.radius)}。找出哪里不对，修好，再挑你自己的半径。「恢复初始值」不换数据和划分，只让你重走一遍。`}
        onReset={reset}
        actions={
          <Source
            kind="live"
            detail={`数据：${DATA_RECIPE.items} 个样本，每个测了 ${DATA_RECIPE.repeats} 次，共 ${ROWS.length} 行，用固定随机种子生成（tvt.ts）。每个分类器由课程引擎在浏览器里当场训练：每个训练行上一个鼓包特征，Linear + bceWithLogits + AdamW，${TRAINING.steps} 步。另抽的模拟新样本：另外生成的 ${DATA_RECIPE.fresh} 个样本，每个一行，练习里用来显示泛化的差异；真实的新数据要上线后另行收集。`}
          />
        }
      >
        <LabStage>
          <div className="@container">
            <div className="grid gap-4 @[34rem]:grid-cols-2">
              <figure className="m-0 min-w-0">
                <Plane model={model} train={split.train} val={split.val} seen={showSeen ? seen : undefined} label={`平面上的样本和半径 ${num(radius)} 的分类器`} />
                <figcaption className="mt-1 text-caption text-muted-foreground">
                  实心点是训练集，空心圈是验证集（测试集锁着，没画）；底色是分类器判的类别：
                  <span style={{ color: KIND_COLORS[0] }}>{KIND_NAMES[0]}</span>、<span style={{ color: KIND_COLORS[1] }}>{KIND_NAMES[1]}</span>
                  {showSeen && (
                    <>
                      。<span style={{ color: SEEN_COLOR }}>红圈</span>：训练集里有同一样本的另一条近似测量
                    </>
                  )}
                </figcaption>
              </figure>
              <figure className="m-0 min-w-0">
                <Plot
                  height={210}
                  hover={false}
                  ariaLabel={`七个半径的准确率：${SPLIT_LABELS[mode]}`}
                  x={{ min: 0.035, max: 1.15, log: true, ticks: [...RADII], format: num, label: "半径" }}
                  y={{ min: 50, max: 100, ticks: [50, 60, 70, 80, 90, 100], format: (v) => `${v}%` }}
                  series={[
                    { points: point((x) => x.train), color: trace.weights, label: "训练" },
                    { points: point((x) => x.val), color: trace.second, label: "验证", width: 2 },
                    ...(revealed ? [{ points: point((x) => x.fresh), color: trace.theory, label: "另抽的模拟新样本", dashed: true }] : []),
                  ]}
                  markers={[
                    ...(s ? [{ x: radius, y: s.val * 100, color: trace.second }] : []),
                    ...(tested ? [{ x: radius, y: s.test * 100, color: trace.third, label: "测试" }] : []),
                  ]}
                />
                <figcaption className="mt-1 text-caption text-muted-foreground">七个半径各训练一个分类器，按记录（行）数的准确率；同一样本的三行各算一条。评过测试集后，虚线显示另抽的模拟新样本</figcaption>
              </figure>
            </div>
          </div>
        </LabStage>
        <LabControls columns={2}>
          <ControlField label="怎么分" className="col-span-full">
            <Segmented aria-label="怎么分" size="sm" value={mode} onValueChange={(v) => setMode(v as SplitMode)} options={SPLIT_OPTIONS} />
          </ControlField>
          <SliderField label="半径" value={ri} onChange={(v) => setRi(Math.round(v))} min={0} max={RADII.length - 1} step={1} format={(v) => num(RADII[Math.round(v)])} color={trace.second} />
          <SwitchField label={SEEN_SWITCH} checked={showSeen} onChange={setShowSeen} hint="验证集里，同一样本的另一条近似测量在训练集里的行" />
          <ControlField label="测试集" className="col-span-full">
            <Button size="sm" variant="secondary" onClick={test} disabled={!s}>
              {TEST_BUTTON}
            </Button>
          </ControlField>
        </LabControls>
        <LabReadouts>
          <Readout label="训练" value={s ? pct(s.train) : "…"} color={trace.weights} />
          <Readout label="验证" value={s ? pct(s.val) : "…"} color={trace.second} />
          <Readout label="测试" value={tested ? pct(s.test) : "锁着"} color={trace.third} />
          <Readout label="模拟新样本" value={s && revealed ? pct(s.fresh) : "锁着"} color={trace.theory} sub="评测试集后显示" />
        </LabReadouts>
        <LabNote tone={note.tone}>{note.text}</LabNote>
        <Challenge id={CHALLENGE_ID} goals={goals} onRestart={reset} />
      </Lab>
      <MyModelCard
        stage="classifier"
        ready={j.ready && !!s}
        summary={s ? `半径 ${num(radius)} 的鼓包分类器；验证 ${pct(s.val)}，测试 ${pct(s.test)}（测试集只用了一次）` : ""}
        state={myState}
        need="先修好划分，只看验证集挑出半径，再用测试集评一次（只评这一个半径），才能存"
      />
    </>
  )
}
