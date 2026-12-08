import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace, useWidth } from "@/lab"
import { EST_C, TRUTH_C } from "./SpreadLab"
import { pct, pct1, pts } from "./stat-format"
import { BATCHES, DEFAULT_N, INTERVAL_N_STEPS, LEAN_EASY_SHARE, POOL, SEED, TRUE_P, Z95, batch, coverage, rightChance, type Interval, type Sampling } from "./statistics"

/*
 * 「一百次考试，一百个区间」: a hundred exams, each with the 95% interval worked out from that exam alone (its estimate
 * ± 1.96 × √(est(1 − est)/n)), stacked one per row against the true accuracy. The reader sets the questions per exam
 * (25 … 1600) and how the questions are drawn: at random, or leaning easy (65% easy questions instead of half).
 * At random the intervals narrow as the exams grow and about 95 of 100 keep covering the true accuracy; leaning easy
 * they narrow round the wrong value, and fewer and fewer cover it. 「再考一百次」 shows the next hundred exams.
 */

export const LAB_TITLE = "一百次考试，一百个区间"
export const SAMPLING_LABEL: Record<Sampling, string> = { random: "等机会随机抽", easy: "偏向简单题" }
export const AGAIN_LABEL = "再考一百次"
export const COVER_C = trace.good
export const MISS_C = trace.error

/** What one batch shows: its intervals, how many cover, their average half-width and the average estimate. Exported for the tests. */
export function summary(b: number, n: number, sampling: Sampling) {
  const rows = batch(b, n, sampling)
  const half = rows.reduce((s, r) => s + Z95 * r.se, 0) / rows.length
  const mean = rows.reduce((s, r) => s + r.est, 0) / rows.length
  // exams with 5 or fewer right (or wrong) answers: below the textbook's own bar for this interval
  const thin = rows.filter((r) => r.right <= 5 || n - r.right <= 5).length
  return { rows, covered: coverage(rows), half, mean, thin }
}

/** A word for exams too lopsided for the ±1.96 rule (5 or fewer right or wrong), when the batch has any. */
const warn = (s: { thin: number }) => (s.thin > 0 ? `其中 ${s.thin} 次考试答对或答错的题不到 6 道，这样画的线只是粗略的近似。` : "")

/** The plain-words reading. Exported for the tests. */
export function note(n: number, sampling: Sampling, s: ReturnType<typeof summary>, b = 1): { tone: "neutral" | "warn" | "bad"; text: string } {
  const truth = pct(TRUE_P)
  if (sampling === "random")
    return {
      tone: "neutral",
      text: `${SAMPLING_LABEL.random}，每次 ${n} 道：区间平均半宽 ${pts(s.half)} 个百分点，100 个里 ${s.covered} 个盖住了真实正确率 ${truth}。在这个模拟里，把题数拉大，区间平均变窄，盖住的仍是 90 多个。${warn(s)}${b === 0 && n === 100 ? "这一批是挑来演示的，点「再考一百次」看别的批。" : ""}`,
    }
  const head = `偏向简单题，每次 ${n} 道：一百个估计平均 ${pct1(s.mean)}，整体偏高。区间平均半宽 ${pts(s.half)} 个百分点，100 个里 ${s.covered} 个盖住真实正确率 ${truth}。${warn(s)}`
  if (s.covered >= 80) return { tone: "warn", text: `${head}题少时区间宽，偏差藏在里面。把题数拉大看看。` }
  return { tone: "bad", text: `${head}抽法相同，题越多，区间平均越窄，越集中到偏高的位置。加题消不掉偏差。` }
}

function Rows({ rows }: { rows: Interval[] }) {
  const [ref, width] = useWidth<HTMLDivElement>(560)
  const W = Math.max(280, width)
  const H = 300
  const L = 14
  const R = 14
  const top = 26
  const bottom = 26
  const X0 = 0.4
  const X1 = 1
  const sx = (v: number) => L + ((Math.min(X1, Math.max(X0, v)) - X0) / (X1 - X0)) * (W - L - R)
  const step = (H - top - bottom) / rows.length
  const ticks = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block h-auto w-full" role="img" aria-label={`${rows.length} 个近似画法的 95% 置信区间，${coverage(rows)} 个盖住了真实正确率 ${pct(TRUE_P)}`}>
        {rows.map((r, k) => {
          const y = top + step * (k + 0.5)
          const c = r.covers ? COVER_C : MISS_C
          return (
            <g key={r.i}>
              <line x1={sx(r.lo)} x2={Math.max(sx(r.hi), sx(r.lo) + 1)} y1={y} y2={y} stroke={c} strokeWidth={Math.max(1, step * 0.55)} strokeLinecap="round" opacity={r.covers ? 0.7 : 1} />
              <circle cx={sx(r.est)} cy={y} r={Math.max(1.2, step * 0.45)} fill={c} />
            </g>
          )
        })}
        <line x1={sx(TRUE_P)} x2={sx(TRUE_P)} y1={top - 6} y2={H - bottom} stroke={TRUTH_C} strokeWidth={1.25} strokeDasharray="4 3" />
        <text x={sx(TRUE_P)} y={top - 12} textAnchor="middle" fontSize={12} fill="var(--foreground)" className="tabular">
          真实正确率 {pct(TRUE_P)}
        </text>
        <line x1={L} x2={W - R} y1={H - bottom} y2={H - bottom} stroke="var(--border)" />
        {ticks.map((v) => (
          <text key={v} x={sx(v)} y={H - 6} fontSize={12} textAnchor={v === X0 ? "start" : v === X1 ? "end" : "middle"} fill="var(--muted-foreground)" className="tabular">
            {pct(v)}
          </text>
        ))}
      </svg>
    </div>
  )
}

export function IntervalsLab() {
  const [n, setN] = React.useState<number>(DEFAULT_N)
  const [sampling, setSampling] = React.useState<Sampling>("random")
  const [b, setB] = React.useState(0)
  const s = summary(b, n, sampling)
  const nt = note(n, sampling, s, b)
  const idx = Math.max(0, INTERVAL_N_STEPS.indexOf(n as (typeof INTERVAL_N_STEPS)[number]))
  const reset = () => {
    setN(DEFAULT_N)
    setSampling("random")
    setB(0)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint="先看盖住真实正确率的有几个；再换成偏向简单题，把题数拉大。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`题库是设定出来的：简单题、难题各占一半，模型答对的机会是 ${pct(POOL.easyP)} 和 ${pct(POOL.hardP)}，所以真实正确率是 ${pct(TRUE_P)}。等机会随机抽时，每次抽一道题，答对的机会是 ${pct(rightChance("random"))}。偏向简单题时，抽中简单题的机会是 ${pct(LEAN_EASY_SHARE)}，答对的机会变成 ${pct(rightChance("easy"))}。每场答对几道按二项分布当场抽（种子 ${SEED}，两个实验共用同一组伪随机数。题数和每次抽到的题答对的机会相同时，同编号考试的答对数相同）。第 1 批是挑来演示的：试过几个种子，选了 100 道时正好 95 个盖住的一批。区间只用这一次考试的结果近似画出：正确率 ± 1.96 × √(正确率 × 错误率 ÷ 题数)。`}
        />
      }
    >
      <LabStage>
        <Rows rows={s.rows} />
        <p className="m-0 mt-1 text-caption text-muted-foreground">
          每一排是一次考试：点是这次的正确率，线是它的 95% 置信区间（近似画法）。<span style={{ color: COVER_C }}>盖住</span>虚线的和<span style={{ color: MISS_C }}>没盖住</span>的分两种颜色（超出画面的部分画到边上）。
        </p>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="每次考几道题" value={idx} onChange={(i) => setN(INTERVAL_N_STEPS[Math.round(i)])} min={0} max={INTERVAL_N_STEPS.length - 1} step={1} format={(i) => `${INTERVAL_N_STEPS[Math.round(i)]} 道`} color={EST_C} />
        <ControlField label="怎么抽题">
          <Segmented aria-label="怎么抽题" size="sm" value={sampling} onValueChange={(v) => setSampling(v as Sampling)} options={(["random", "easy"] as const).map((m) => ({ value: m, label: SAMPLING_LABEL[m] }))} />
        </ControlField>
        <ControlField label={`这一百次（第 ${b + 1} 批，共 ${BATCHES} 批）`} className="col-span-full">
          <Button variant="secondary" size="sm" onClick={() => setB((x) => (x + 1) % BATCHES)}>
            {AGAIN_LABEL}
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="盖住真实正确率" value={`${s.covered} / 100`} color={COVER_C} />
        <Readout label="区间平均半宽" value={`${pts(s.half)} 个百分点`} sub="往两边各伸这么远" />
        <Readout label="一百个估计的平均" value={pct1(s.mean)} color={EST_C} sub={`真实正确率 ${pct(TRUE_P)}`} />
      </LabReadouts>
      <LabNote tone={nt.tone}>{nt.text}</LabNote>
    </Lab>
  )
}
