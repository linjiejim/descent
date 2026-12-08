import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabStage, Plot, Segmented, Source, SwitchField, trace, type Goal } from "@/lab"
import { cn } from "jim-learn/kit/lib"
import { BOOST_DEFAULTS } from "./which-gbdt"
import { CASES, FEE_TABLE, LINEAR, METHODS, METHOD_ORDER, NET, SIZES, TEST_ROWS, WAVE_LEN, caseById, type CaseId, type MethodId } from "./which-model"
import { fScore } from "./which-format"
import { cancelQueued, dataset, start, useCase, type CaseState } from "./which-runner"
import { best, verdict } from "./which-verdict"

/*
 * 「诊断台」: four problems. For each, the reader first picks the method class to try (the diagnosis, locked once
 * checked), then 检验 trains every applicable class on the training rows, in the browser, and scores them on rows
 * they never saw. A switch then changes one condition of the case (the price table, the useless columns, the
 * amount of data, a hand-made feature) and trains again. The goals are judged here, from the held-out scores.
 */

export const CHALLENGE_ID = "classic/which-model:diagnose"

const METHOD_COLOR: Record<MethodId, string> = { rule: trace.good, linear: trace.second, trees: trace.fourth, net: trace.weights }

/** What the reader has done on one case. */
interface CaseRecord {
  pick: MethodId | null
  checked: boolean
  variant: boolean
}
const GOAL_HINT: Record<CaseId, string> = {
  fee: "有价目表这样的明文规定：规则直接算，模型学的只是近似。想想片子第 2 章。",
  renew: "每行一个会员、每列有含义的量：想想片子第 3 章。",
  sales: "只有 20 天：想想片子第 4 章，旋钮多的模型遇到少量数据会怎样。",
  wave: "原始的 64 个采样点，信息藏在点和点之间的起伏里：想想片子第 5 章。",
}
const EMPTY: CaseRecord = { pick: null, checked: false, variant: false }

// ── the data, as the case reaches you ────────────────────────────────────────
function FeePreview() {
  const ds = dataset("fee", false)
  const rows = ds.xTrain.slice(0, 3).map((x, i) => ({ w: x[0], zone: FEE_TABLE[x.slice(1).indexOf(1)].zone, fee: ds.yTrain[i] }))
  return (
    <div className="grid gap-3 @[30rem]:grid-cols-2">
      <table className="w-full text-small tabular">
        <caption className="mb-1 text-left text-caption text-muted-foreground">价目表（元）</caption>
        <thead>
          <tr className="text-muted-foreground">
            <th className="text-left font-medium">区域</th>
            <th className="text-right font-medium">首重 1 公斤</th>
            <th className="text-right font-medium">续重每公斤</th>
          </tr>
        </thead>
        <tbody>
          {FEE_TABLE.map((z) => (
            <tr key={z.zone}>
              <td>{z.zone}</td>
              <td className="text-right">{z.first}</td>
              <td className="text-right">{z.extra}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className="w-full text-small tabular">
        <caption className="mb-1 text-left text-caption text-muted-foreground">历史订单 {SIZES.fee[0]} 条，前三条</caption>
        <thead>
          <tr className="text-muted-foreground">
            <th className="text-left font-medium">重量（公斤）</th>
            <th className="text-left font-medium">区域</th>
            <th className="text-right font-medium">运费（元）</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>{r.w.toFixed(2)}</td>
              <td>{r.zone}</td>
              <td className="text-right">{r.fee}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function ColumnsPreview({ id }: { id: "renew" | "sales" }) {
  const ds = dataset(id, false)
  const label = id === "renew" ? `${SIZES.renew[0]} 个老会员，每人 ${ds.columns.length} 项资料，另有续订结果（最后一格）` : `${SIZES.sales[0]} 天，每天 ${ds.columns.length} 项输入，另有实际卖了几杯（最后一格）`
  const shown = id === "renew" ? 3 : 4
  const cell = (c: string, v: number) => (c === "自动续费" || c === "周末" || c === "下雨" || c === "附近有活动" ? (v ? "是" : "否") : String(v))
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-caption tabular">
        <caption className="mb-1 text-left text-caption text-muted-foreground">{label}</caption>
        <thead>
          <tr className="text-muted-foreground">
            {ds.columns.map((c) => (
              <th key={c} className="px-1 text-left font-medium align-bottom">
                {c}
              </th>
            ))}
            <th className="px-1 text-left font-medium align-bottom">{id === "renew" ? "续了吗" : "卖了几杯"}</th>
          </tr>
        </thead>
        <tbody>
          {ds.xTrain.slice(0, shown).map((x, i) => (
            <tr key={i}>
              {x.map((v, c) => (
                <td key={c} className="px-1">
                  {cell(ds.columns[c], v)}
                </td>
              ))}
              <td className="px-1 font-medium">{id === "renew" ? (ds.yTrain[i] ? "续了" : "没续") : ds.yTrain[i]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function WavePreview() {
  const ds = dataset("wave", false)
  const normal = ds.xTrain[ds.yTrain.indexOf(0)]
  const faulty = ds.xTrain[ds.yTrain.indexOf(1)]
  const pts = (s: number[]) => s.map((v, t) => [t + 1, v] as const)
  return (
    <figure className="m-0">
      <Plot
        height={150}
        hover={false}
        ariaLabel="两段振动波形：一段正常，一段有故障"
        x={{ min: 1, max: WAVE_LEN, label: "第几个采样点（隔固定时间记一次）" }}
        y={{ min: -2.5, max: 2.5, ticks: [-2, 0, 2], label: "振动幅度" }}
        series={[
          { points: pts(normal), label: "正常", color: trace.data },
          { points: pts(faulty), label: "有故障", color: trace.error },
        ]}
      />
      <figcaption className="mt-1 text-caption text-muted-foreground">
        训练数据里各举一段：每段 {WAVE_LEN} 个采样点，训练片段约半数带故障
      </figcaption>
    </figure>
  )
}

function Preview({ id }: { id: CaseId }) {
  if (id === "fee") return <FeePreview />
  if (id === "wave") return <WavePreview />
  return <ColumnsPreview id={id} />
}

// ── the results ──────────────────────────────────────────────────────────────
function Results({ id, state, pick, variant }: { id: CaseId; state: CaseState; pick: MethodId | null; variant: boolean }) {
  const def = caseById(id)
  const top = best(id, state.results)
  const values = def.methods.map((m) => state.results[m]?.test).filter((v): v is number => v !== undefined)
  // errors from 0; accuracies on one 0–100% scale with a mark at 50% (a coin toss), so a score under 50% is not drawn as "above"
  const span = def.metric === "mae" ? Math.max(1, ...values) * 1.1 : 100
  const width = (v: number) => Math.max(0.5, Math.min(100, (100 * v) / span))
  const topScore = top ? fScore(def, state.results[top]!.test) : null
  return (
    <div className="grid gap-1.5" aria-live="polite">
      <p className="m-0 text-caption text-muted-foreground">
        {def.metric === "mae" ? `逐条取预测与实际的绝对差，再平均。单位为${def.unit}，越小越好。` : "成绩是准确率，越高越好。条按 0 到 100% 画，竖线是 50%（瞎猜）。"}留出数据有 {TEST_ROWS[def.id]} 行，训练时没用过。
      </p>
      <div className="grid grid-cols-[5.5rem_1fr_4.6rem] items-end gap-x-2 text-caption text-muted-foreground">
        <span>方法</span>
        <span className="text-right">留出数据上</span>
        <span className="text-right">训练数据上</span>
      </div>
      {METHOD_ORDER.map((m) => {
        const r = state.results[m]
        const applies = def.methods.includes(m)
        const isPick = pick === m && !variant
        const r0 = state.results[m]
        const isTop = topScore !== null && applies && r0 !== undefined && fScore(def, r0.test) === topScore
        return (
          <div key={m} className={cn("grid grid-cols-[5.5rem_1fr_4.6rem] items-center gap-x-2 rounded-md py-0.5", isPick && "bg-muted")}>
            <span className="pl-1 text-small">
              <span className={cn(isTop && "font-semibold")}>{METHODS[m].label}</span>
              {isPick && <span className="block text-caption text-muted-foreground">你的诊断</span>}
            </span>
            {!applies ? (
              <span className="text-small text-muted-foreground">没有现成的规则可写</span>
            ) : r ? (
              <span className="flex min-w-0 items-center gap-2">
                <span className="relative h-3 min-w-0 flex-1 rounded-sm bg-sunken">
                  <span className="absolute inset-y-0 left-0 rounded-sm" style={{ width: `${width(r.test)}%`, background: METHOD_COLOR[m] }} />
                  {def.metric === "accuracy" && <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/60" aria-hidden />}
                </span>
                <span className={cn("w-[4.2rem] shrink-0 text-right text-small tabular", isTop && "font-semibold")}>{fScore(def, r.test)}</span>
              </span>
            ) : (
              <span className="text-small text-muted-foreground">{state.current === m ? "训练中…" : "等待"}</span>
            )}
            <span className="text-right text-small tabular text-muted-foreground">{applies && r ? (m === "rule" ? "—" : fScore(def, r.train)) : ""}</span>
          </div>
        )
      })}
      {!state.done && (
        <div className="h-1 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label="训练进度" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(state.progress * 100)}>
          <div className="h-full" style={{ width: `${Math.round(state.progress * 100)}%`, background: trace.loss }} />
        </div>
      )}
    </div>
  )
}

// ── the lab ──────────────────────────────────────────────────────────────────
export function WhichModelLab() {
  const [active, setActive] = React.useState<CaseId>("fee")
  const [records, setRecords] = React.useState<Record<CaseId, CaseRecord>>(() => ({ fee: EMPTY, renew: EMPTY, sales: EMPTY, wave: EMPTY }))
  React.useEffect(() => () => cancelQueued(), [])
  const rec = records[active]
  const def = caseById(active)
  const update = (id: CaseId, patch: Partial<CaseRecord>) => setRecords((r) => ({ ...r, [id]: { ...r[id], ...patch } }))

  const state = useCase(active, rec.checked && rec.variant)
  const base = useCase(active, false)
  // the goals: the diagnosis given before checking, against the default condition's held-out scores
  const fee = useCase("fee", false)
  const renew = useCase("renew", false)
  const sales = useCase("sales", false)
  const wave = useCase("wave", false)
  const states: Record<CaseId, CaseState> = { fee, renew, sales, wave }

  const check = () => {
    update(active, { checked: true })
    start(active, false)
  }
  const setVariant = (v: boolean) => {
    update(active, { variant: v })
    start(active, v)
  }
  const reset = () => {
    setRecords({ fee: EMPTY, renew: EMPTY, sales: EMPTY, wave: EMPTY })
    setActive("fee")
  }

  const goals: Goal[] = CASES.map((c, i) => {
    const r = records[c.id]
    const top = best(c.id, states[c.id].results)
    return {
      id: c.id,
      text: `案子 ${i + 1}「${c.title}」：默认条件下，你押的那一类留出成绩最好`,
      met: r.checked && top !== null && r.pick === top,
      status: !r.checked ? "还没检验" : top === null ? "正在训练" : r.pick === top ? "对了" : `你选了${r.pick ? METHODS[r.pick].label : "（没选）"}，最好的是${METHODS[top].label}`,
      hint: GOAL_HINT[c.id],
    }
  })

  const shown = rec.checked ? verdict(active, rec.checked && rec.variant, state.results, rec.pick, base.results) : null

  return (
    <Lab
      title="诊断台：四个案子"
      hint="先押哪一类方法的留出成绩最好，再点「检验」：浏览器现场算出各方法在留出数据上的成绩。"
      onReset={reset}
      actions={
        <Source
          kind="live"
          detail={`四份数据都是用固定随机种子当场生成的合成数据，按各自那一类问题的典型样子造的（「猜续订」的标签由几道门槛加随机噪声决定，「听故障」的故障是一阵持续的细小高频抖动）。检验时，各方法的成绩都在你的浏览器里现场算出（「写规则」直接按价目表算，不训练；同一个案子、同一个条件的结果会复用，改价目表时旧模型不重训）：线性模型和神经网络用课程引擎（Linear、MLP、AdamW），线性模型全量数据 ${LINEAR.steps} 步；神经网络两层隐藏层各 ${NET.hidden} 个单元、ReLU，另有输出层，每批最多 ${NET.batch} 行，${NET.steps} 步；树模型集成是梯度提升树，${BOOST_DEFAULTS.rounds} 棵、每棵树最多分裂 ${BOOST_DEFAULTS.depth} 层、学习率 ${BOOST_DEFAULTS.eta}。三类都用同一组设置，没有针对某个案子细调。成绩在训练时没见过的留出数据上算。`}
        />
      }
    >
      <LabStage>
        <div className="@container grid gap-3">
          <Segmented
            aria-label="案子"
            size="sm"
            value={active}
            onValueChange={(v) => setActive(v)}
            options={CASES.map((c, i) => ({ value: c.id, label: `${i + 1} ${c.title}` }))}
          />
          <p className="m-0 text-body">{def.brief}</p>
          <Preview id={active} />
        </div>
      </LabStage>
      <LabControls columns={1}>
        <ControlField label="你的诊断：押哪一类方法留出成绩最好？">
          <div role="radiogroup" aria-label="你的诊断" className="flex flex-wrap gap-1.5">
            {METHOD_ORDER.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={rec.pick === m}
                disabled={rec.checked}
                onClick={() => update(active, { pick: m })}
                className={cn(
                  "min-h-(--control-sm) rounded-md border px-2.5 text-small transition-colors duration-(--duration-fast) enabled:hover:bg-accent disabled:cursor-default",
                  rec.pick === m ? "border-foreground bg-muted font-medium" : "border-input",
                  rec.checked && rec.pick !== m && "text-muted-foreground",
                )}
              >
                {METHODS[m].label}
              </button>
            ))}
          </div>
        </ControlField>
        <ControlField label="检验">
          <Button size="sm" variant="secondary" onClick={check} disabled={rec.checked || rec.pick === null}>
            {rec.checked ? (state.done ? "已检验" : "检验中…") : rec.pick === null ? "先选一类方法" : "检验：现场算各方法的成绩"}
          </Button>
        </ControlField>
        <SwitchField
          label={`改一个条件：${def.variant.label}`}
          checked={rec.checked && rec.variant}
          onChange={(v) => rec.checked && setVariant(v)}
          hint={rec.checked ? (rec.variant ? def.variant.on : def.variant.off) : "检验之后才能改"}
        />
      </LabControls>
      {rec.checked && (
        <LabStage plain>
          <Results id={active} state={state} pick={rec.pick} variant={rec.variant} />
        </LabStage>
      )}
      {shown ? <LabNote tone={shown.tone}>{shown.text}</LabNote> : <LabNote>{rec.pick === null ? "先读案子，选一类方法。" : `你的诊断：${METHODS[rec.pick].label}。点「检验」。`}</LabNote>}
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
