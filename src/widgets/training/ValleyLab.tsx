import * as React from "react"
import { Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, Segmented, SliderField, Source, type Goal } from "@/lab"
import { DIVERGED_LOSS, LANDSCAPE, N, STARTS } from "@/widgets/fit/descent"
import { f3, fLoss, fLr } from "@/widgets/fit/format"
import { LossMap, MAP_FRAME, clampPx, clippedPath, mapBox, scales } from "@/widgets/fit/plots"
import {
  BAR,
  BETA2,
  BETA_RANGE,
  DEFAULTS,
  gdFastest,
  HORIZON,
  LR_RANGE,
  METHODS,
  METHOD_NAMES,
  momentumGoal,
  firstStep,
  momentumLimit,
  optimize,
  type Method,
  type OptRun,
  type Settings,
} from "./optimizers"
import { METHOD_COLORS } from "./palette"

/*
 * 「同一条山谷，三种走法」: 梯度下降's narrow valley again, from the same start A, walked by plain gradient descent,
 * momentum or Adam. Every run is the engine's, HORIZON steps long, recomputed as a slider moves (two runs of a few
 * hundred steps on twelve points: about a millisecond). Left the contours with the path, the same-rate gradient
 * descent dashed behind it; right how far the loss is from its lowest value. The goals are judged in `judge`, here.
 */

export const CHALLENGE_ID = "training/optimizers:valley"


const METHOD_OPTIONS = METHODS.map((m) => ({ value: m, label: METHOD_NAMES[m] }))

/** A step count the way the readouts and notes say it. */
export function settledText(run: OptRun): string {
  if (run.diverged) return "发散"
  if (run.settled === null) return `${HORIZON} 步内没有`
  return `第 ${run.settled} 步起`
}

const fBeta = (v: number) => v.toFixed(2)

/** The run with these settings and gradient descent at the same rate (the dashed path). */
export function runsFor(s: Settings): { run: OptRun; ghost: OptRun } {
  const run = optimize(s)
  const ghost = s.method === "gd" ? run : optimize({ method: "gd", lr: s.lr, beta: 0 })
  return { run, ghost }
}

/** Each goal from the runs, one place. Exported for the tests. */
export function judge(s: Settings, run: OptRun, ghost: OptRun) {
  return {
    fast: s.method === "momentum" && run.settled !== null && run.settled <= momentumGoal(),
    slower: s.method === "momentum" && run.settled !== null && ghost.settled !== null && run.settled > ghost.settled,
    pastLine: s.method === "adam" && s.lr > LANDSCAPE.threshold && ghost.diverged && run.settled !== null,
  }
}

/** The run in plain words. Exported for the tests. */
export function note(s: Settings, run: OptRun, ghost: OptRun): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const lr = fLr(s.lr)
  const T = fLr(LANDSCAPE.threshold)
  const step = firstStep(run)
  const versus =
    s.method === "gd"
      ? ""
      : ghost.diverged
        ? `同一个学习率的梯度下降发散了（超过了它的界线 ${T}）。`
        : ghost.settled === null
          ? `同一个学习率的梯度下降 ${HORIZON} 步内没稳定下来。`
          : run.settled !== null && run.settled > ghost.settled
            ? `同一个学习率的梯度下降只要 ${ghost.settled} 步：这一组反而慢了。`
            : `同一个学习率的梯度下降要 ${ghost.settled} 步。`
  if (run.diverged) {
    if (s.method === "gd") return { tone: "bad", text: `发散了：学习率 ${lr} 超过了梯度下降的界线 ${T}，横着山谷每一步都越跳越远。` }
    if (s.method === "momentum")
      return { tone: "bad", text: `发散了：加了动量，界线放宽到 2 × (1 + 动量系数) ÷ 弯得最急的方向的弯曲程度，动量系数 ${fBeta(s.beta)} 时是 ${fLr(momentumLimit(s.beta))}，学习率 ${lr} 超过了它。` }
    return { tone: "bad", text: `发散了：Adam 的步子大约是学习率那么大，学习率 ${lr} 配动量系数 ${fBeta(s.beta)}，在谷底附近越晃越远。` }
  }
  const where = run.settled === null ? `${HORIZON} 步内还没稳定在目标线 ${fLoss(BAR)} 以下。` : `第 ${run.settled} 步起稳定在目标线 ${fLoss(BAR)} 以下。`
  if (s.method === "gd") {
    const how = s.lr > LANDSCAPE.overshoot ? "横着山谷每一步都越过谷底，来回跳" : "不来回跳，顺着山谷一点点挪"
    return { tone: run.settled === null ? "warn" : "neutral", text: `梯度下降，学习率 ${lr}：${how}；${where}` }
  }
  if (s.method === "momentum") {
    const slower = run.settled !== null && ghost.settled !== null && run.settled > ghost.settled
    return {
      tone: slower || run.settled === null ? "warn" : "good",
      text: `动量，学习率 ${lr}、动量系数 ${fBeta(s.beta)}：第一步和梯度下降一模一样，之后速度一边打折一边加上新的梯度。${where}${versus}`,
    }
  }
  const stepText = step ? `第一步斜率 w 挪了 ${f3(step.dw)}，截距 b 挪了 ${f3(step.db)}，都约是学习率那么大，虽然这里两个梯度差了 ${(Math.abs(run.points[0].gw) / Math.abs(run.points[0].gb)).toFixed(1)} 倍。` : ""
  return { tone: run.settled === null ? "warn" : "neutral", text: `Adam，学习率 ${lr}、β1 ${fBeta(s.beta)}：${stepText}${where}${versus}` }
}

function Path({ run, color, dashed }: { run: OptRun; color: string; dashed?: boolean }) {
  const { sx, sy } = scales(MAP_FRAME)
  const box = mapBox()
  const pts = run.points.map((p) => [clampPx(sx(p.w)), clampPx(sy(p.b))] as const)
  const inside = ([x, y]: readonly [number, number]) => x >= box.left && x <= box.right && y >= box.top && y <= box.bottom
  const last = pts[pts.length - 1]
  return (
    <>
      {pts.length > 1 && <path d={clippedPath(pts, box)} fill="none" stroke={color} strokeWidth={dashed ? 1.25 : 1.5} strokeDasharray={dashed ? "4 3" : undefined} strokeOpacity={dashed ? 0.7 : 1} strokeLinejoin="round" />}
      {!dashed && pts.slice(1, 41).filter(inside).map(([x, y], i) => <circle key={i} cx={x} cy={y} r={1.75} fill={color} />)}
      {!dashed && !run.diverged && inside(last) && <circle cx={last[0]} cy={last[1]} r={4} fill={color} stroke="var(--background)" strokeWidth={1} />}
    </>
  )
}

function StartMark() {
  const { sx, sy } = scales(MAP_FRAME)
  const x = sx(STARTS.A.w)
  const y = sy(STARTS.A.b)
  return (
    <>
      <circle cx={x} cy={y} r={4} fill="var(--background)" stroke="var(--foreground)" strokeWidth={1.25} />
      <text x={x - 7} y={y - 6} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
        A
      </text>
    </>
  )
}

/** How far the loss is from its lowest value, on a log scale, for the run and its dashed gradient descent. */
const GAP_FLOOR = 1e-6
const GAP_CEIL = 100
const SUPER: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" }
export const fPow = (v: number) => {
  const k = Math.round(Math.log10(v))
  return k === 0 ? "1" : k === 1 ? "10" : k === 2 ? "100" : `10${String(k).replace(/./g, (c) => SUPER[c] ?? c)}`
}
export const gapPoints = (run: OptRun) =>
  run.points.map((p, i) => {
    const gap = p.loss - LANDSCAPE.minLoss
    return [i, gap > GAP_CEIL ? Number.NaN : Math.max(GAP_FLOOR, gap)] as const
  })

export function xMaxFor(run: OptRun, ghost: OptRun): number {
  const last = (r: OptRun) => (r.diverged ? r.points.length - 1 : (r.settled ?? HORIZON))
  return Math.min(HORIZON, Math.max(40, Math.ceil((Math.max(last(run), last(ghost)) * 1.25) / 20) * 20))
}

function GapChart({ s, run, ghost }: { s: Settings; run: OptRun; ghost: OptRun }) {
  const xMax = xMaxFor(run, ghost)
  const clip = (pts: ReturnType<typeof gapPoints>) => pts.filter(([i]) => i <= xMax)
  const series = [
    ...(s.method === "gd" ? [] : [{ points: clip(gapPoints(ghost)), color: METHOD_COLORS.gd, dashed: true, label: "梯度下降，同一个学习率" }]),
    { points: clip(gapPoints(run)), color: METHOD_COLORS[s.method], label: METHOD_NAMES[s.method] },
  ]
  return (
    <Plot
      height={170}
      hover={false}
      ariaLabel={`离最低的损失还差多少：${METHOD_NAMES[s.method]}${settledText(run)}`}
      x={{ min: 0, max: xMax, label: "步数" }}
      y={{ min: GAP_FLOOR, max: GAP_CEIL, log: true, ticks: [1e-6, 1e-4, 1e-2, 1, 100], format: fPow }}
      series={series}
      lines={[{ y: BAR - LANDSCAPE.minLoss, label: "目标线" }]}
    />
  )
}

export function ValleyLab() {
  const [s, setS] = React.useState<Settings>(DEFAULTS)
  const { run, ghost } = React.useMemo(() => runsFor(s), [s])
  const j = judge(s, run, ghost)
  const n = note(s, run, ghost)
  const step = firstStep(run)
  const set = (patch: Partial<Settings>) => setS((prev) => ({ ...prev, ...patch }))
  const reset = () => setS(DEFAULTS)
  const T = fLr(LANDSCAPE.threshold)

  const now = `现在：${METHOD_NAMES[s.method]}${settledText(run)}`
  const goals: Goal[] = [
    {
      id: "fast",
      text: `用动量：从 A 出发，${momentumGoal()} 步以内稳定在目标线 ${fLoss(BAR)} 以下（梯度下降最快要 ${gdFastest().steps} 步）`,
      met: j.fast,
      status: s.method === "momentum" ? now : "现在选的不是动量",
      hint: "学习率别太小，动量系数也别太大：两个一起挪。看左边的路径，横着来回跳就减一点，顺着挪得慢就加一点。",
    },
    {
      id: "slower",
      text: "找一组设置：加了动量，反而比同一个学习率的梯度下降慢（两个都要稳定下来）",
      met: j.slower,
      status: s.method !== "momentum" ? "现在选的不是动量" : `现在：动量${settledText(run)}，梯度下降${settledText(ghost)}`,
      hint: "先选一个梯度下降自己就走得不慢的学习率（0.2 以上），再把动量系数往大拖，看路径冲过谷底以后晃多久。",
    },
    {
      id: "past-line",
      text: `用 Adam：选一个学习率，大到同一个学习率的梯度下降在 ${HORIZON} 步里发散（损失冲过 ${DIVERGED_LOSS}），Adam 照样稳定在目标线以下`,
      met: j.pastLine,
      status: s.method !== "adam" ? "现在选的不是 Adam" : `现在：学习率 ${fLr(s.lr)}，梯度下降${settledText(ghost)}，Adam${settledText(run)}`,
      hint: `刚过 ${T} 时虚线（梯度下降）还没冲出去，要再大一点：从 0.266 试起，动量系数用 0.9。`,
    },
  ]

  return (
    <Lab
      title="同一条山谷，三种走法"
      hint="换一种走法，选学习率和动量系数。盯住两样：路径有没有来回跳，和第一步每个参数各挪了多远。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`每一步都由课程引擎当场算：Linear 做预测，mse 算损失，backward 求梯度，再交给 SGD（动量系数为 0 就是梯度下降）或 AdamW（权重衰减设为 0，就是 Adam，β2 取 ${BETA2}）。数据和起点 A 是梯度下降一节的同一组 ${N} 个点；每种设置算 ${HORIZON} 步。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-2">
            <figure className="m-0 min-w-0">
              <LossMap label={`损失等高线和${METHOD_NAMES[s.method]}走过的路`}>
                {s.method !== "gd" && <Path run={ghost} color={METHOD_COLORS.gd} dashed />}
                <Path run={run} color={METHOD_COLORS[s.method]} />
                <StartMark />
              </LossMap>
              <figcaption className="mt-1 text-caption text-muted-foreground">
                损失等高线（叉是最低点），横轴是斜率 w，纵轴是截距 b，图上每个点是一条直线。实线是{METHOD_NAMES[s.method]}走过的路{s.method === "gd" ? "；切到动量或 Adam，会多出一条虚线，是同一个学习率的梯度下降" : "，虚线是同一个学习率的梯度下降"}，点是前 40 步。
              </figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              <GapChart s={s} run={run} ghost={ghost} />
              <figcaption className="mt-1 text-caption text-muted-foreground">
                离最低的损失（{fLoss(LANDSCAPE.minLoss)}）还差多少，纵轴是对数刻度。虚的横线是目标线：损失 {fLoss(BAR)}（比最低值高约 0.001）。降到它以下，并且到第 {HORIZON} 步都不再回去，才算稳定。
              </figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="走法" className="col-span-full">
          <Segmented aria-label="走法" size="sm" value={s.method} onValueChange={(v) => set({ method: v as Method })} options={METHOD_OPTIONS} />
        </ControlField>
        <SliderField label="学习率" value={s.lr} onChange={(v) => set({ lr: v })} min={LR_RANGE.min} max={LR_RANGE.max} log format={fLr} color={METHOD_COLORS[s.method]} />
        <SliderField
          label={s.method === "gd" ? "动量系数（梯度下降不用）" : s.method === "adam" ? "动量系数 β1" : "动量系数 β"}
          value={s.beta}
          onChange={(v) => set({ beta: Math.round(v * 100) / 100 })}
          min={BETA_RANGE.min}
          max={BETA_RANGE.max}
          step={BETA_RANGE.step}
          format={fBeta}
          disabled={s.method === "gd"}
        />
      </LabControls>
      <LabReadouts>
        <Readout label={`${METHOD_NAMES[s.method]}：稳定在线下`} value={settledText(run)} color={METHOD_COLORS[s.method]} />
        <Readout label="梯度下降，同一个学习率" value={s.method === "gd" ? "—" : settledText(ghost)} sub={s.method === "gd" ? "现在选的就是它" : undefined} />
        <Readout label="第一步斜率 w 挪了" value={step ? f3(step.dw) : "—"} />
        <Readout label="第一步截距 b 挪了" value={step ? f3(step.db) : "—"} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
