import * as React from "react"
import { Play, Square } from "lucide-react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, MyModelCard, Readout, Source, trace, useMyModel, type Goal } from "@/lab"
import type { PackedGPT } from "../pretraining/train-gpt-pack.ts"
import { corpusStats, loss2, pct, trainLossAt } from "../pretraining/train-gpt-core.ts"
import { loadCorpus, useLoaded, type SavedGPT } from "../pretraining/train-gpt-store.ts"
import { ANSWER_FROM, A, BATCH, DATA_SIZES, END, GOAL_FOLLOW, LR, PER_TOPIC, Q, STEPS, TOPICS, examples, copyCounts, scoreAnswers, type Judged } from "./sft-core.ts"
import { loadBase, loadSftRun, type SavedSft, type SftLook } from "./sft-store.ts"
import { Answer, Tokens } from "./sft-view.tsx"
import type { SftEvent, SftStart } from "./sft.worker.ts"

/*
 * 「给小 GPT 做一次微调」(调、养): the pretrained small GPT learns the chat template 「<问>字<答>联句<完>」 in a
 * worker; before and after get the same input. 「直接看记录」 shows runs recorded by scripts/data/post-training/sft-run.ts.
 * The card of 「我的模型」 keeps the fine-tuned weights of a run that passed.
 */

export const CHALLENGE_ID = "post-training/sft:follow"
const SIZE_LABEL: Record<number, string> = { 16: "16 联", 100: "100 联", 913: "全部 913 联" }

interface Live {
  nData: number
  looks: SftLook[]
  losses: number[]
  unseen: Judged | null
  model: PackedGPT | null
}

export function SftLab() {
  const corpus = useLoaded(loadCorpus)
  const base = useLoaded(loadBase)
  const my = useMyModel()
  const mine = (my.saves.gpt?.state as SavedGPT | undefined)?.model
  const [useMine, setUseMine] = React.useState(false)
  const [topic, setTopic] = React.useState(0)
  const [nData, setNData] = React.useState<number>(DATA_SIZES[DATA_SIZES.length - 1])
  const [live, setLive] = React.useState<Live | null>(null)
  const [running, setRunning] = React.useState(false)
  const [showRun, setShowRun] = React.useState(false)
  const [failed, setFailed] = React.useState<string | null>(null)
  const run = useLoaded(loadSftRun, showRun)
  const worker = React.useRef<Worker | null>(null)

  const stop = () => {
    worker.current?.terminate()
    worker.current = null
    setRunning(false)
  }
  React.useEffect(() => () => worker.current?.terminate(), [])

  const start = () => {
    const from = useMine && mine ? mine : base.data
    if (!from || !corpus.data) return
    stop()
    setShowRun(false)
    setFailed(null)
    if (typeof Worker === "undefined") return setFailed("这个环境开不了后台线程，没法训练。可以点「直接看记录」。")
    setLive({ nData, looks: [], losses: [], unseen: null, model: null })
    const w = new Worker(new URL("./sft.worker.ts", import.meta.url), { type: "module" })
    worker.current = w
    w.onmessage = (e: MessageEvent<SftEvent>) => {
      if (worker.current !== w) return
      const m = e.data
      setLive((l) => {
        if (!l) return l
        if (m.type === "loss") return { ...l, losses: [...l.losses, m.loss] }
        if (m.type === "look") return { ...l, looks: [...l.looks, { step: m.step, judged: m.judged }] }
        return { ...l, model: m.model, unseen: m.unseen }
      })
      if (m.type === "done") stop()
    }
    w.onerror = (e) => {
      if (worker.current !== w) return
      setFailed(`训练出错了：${e.message}`)
      stop()
    }
    w.postMessage({ base: from, corpus: corpus.data, nData } satisfies SftStart)
  }
  const reset = () => {
    stop()
    setLive(null)
    setFailed(null)
    setShowRun(false)
    setTopic(0)
  }

  const training = React.useMemo(() => {
    if (!corpus.data) return null
    return new Set(examples({ lines: corpusStats(corpus.data).trainLines }, nData))
  }, [corpus.data, nData])
  const recorded = React.useMemo(() => {
    const row = run.data?.runs.find((r) => r.nData === nData)
    if (!showRun || !row || !training) return
    // The original recording allowed template tokens. Regrade the saved answers.
    const looks = row.looks.map(({ step, judged }) => ({ step, judged: scoreAnswers(judged.answers, training) }))
    return { ...row, looks, unseen: scoreAnswers(row.unseen.answers, training) }
  }, [showRun, run.data, training, nData])
  const selectSize = (n: number) => {
    if (n === nData) return
    setNData(n)
    setLive(null)
    setFailed(null)
  }
  const selectBase = (personal: boolean) => {
    if (personal === useMine) return
    setUseMine(personal)
    setLive(null)
    setFailed(null)
  }
  const data = showRun ? recorded : live
  const looks = data?.looks ?? []
  const first = looks[0]
  const last = looks.at(-1)
  const losses = data?.losses ?? []
  const step = losses.length
  const lossNow = trainLossAt(losses, step)
  const ch = TOPICS[topic]
  const answersAt = (l: SftLook | undefined) => l?.judged.answers.filter((a) => a.ch === ch).slice(0, 3) ?? []

  const example = training && [...training].find((l) => l.startsWith(ch))
  const { obedient, matches } = copyCounts(last?.judged.answers ?? [], training ?? new Set<string>())
  const sample = [Q, ch, A, ...Array.from(example ?? ""), END]

  const done = !showRun && live?.model && last ? { judged: last.judged, model: live.model, nData: live.nData } : null
  const passed = done && done.judged.follow >= GOAL_FOLLOW ? done : null
  const goals: Goal[] = [
    {
      id: "follow",
      text: `自己微调一次，训完时听话率不低于 ${pct(GOAL_FOLLOW)}`,
      met: !!passed,
      status: done ? `这次 ${pct(done.judged.follow)}` : showRun ? "记录不算，要自己训" : "还没训完",
      hint: "看一看微调数据选了多少联。",
    },
  ]
  const summary = passed ? `用 ${SIZE_LABEL[passed.nData]} 微调：听话率 ${pct(passed.judged.follow)}（${passed.judged.asked} 问）` : ""
  const saved: SavedSft | undefined = passed ? { model: passed.model, nData: passed.nData, follow: passed.judged.follow } : undefined

  return (
    <>
      <Lab
        title="给小 GPT 做一次微调"
        hint="选题目字和数据量，点「开始微调」。左右两栏给模型的是同一个输入。"
        onReset={reset}
        actions={
          showRun ? (
            <Source kind="precomputed" detail="scripts/data/post-training/sft-run.ts 用课程引擎离线跑的记录：内置小 GPT，三种数据量各一次，种子固定。按保存的回答重新判分。保存模型时权重压缩到 8 位，再加载问同样的题，结果可能不同。" />
          ) : (
            <Source kind="live" detail={`在你的浏览器后台线程里训练。底子是预训练那一章的小 GPT；模板的三个 token 新加进词表。每步 ${BATCH} 条，学习率 ${LR}，共 ${STEPS} 步，只在回答部分算损失。`} />
          )
        }
      >
        <LabControls>
          <ControlField label="题目字（要求回答用它开头）" className="col-span-full">
            {TOPICS.map((t, i) => (
              <Button key={t} size="sm" variant={i === topic ? "primary" : "secondary"} aria-pressed={i === topic} onClick={() => setTopic(i)}>
                {t}
              </Button>
            ))}
          </ControlField>
          <ControlField label="微调数据（训练联句里抽多少联）" className="col-span-full">
            {DATA_SIZES.map((n) => (
              <Button key={n} size="sm" variant={n === nData ? "primary" : "secondary"} aria-pressed={n === nData} disabled={running} onClick={() => selectSize(n)}>
                {SIZE_LABEL[n]}
              </Button>
            ))}
          </ControlField>
          {mine && !showRun && (
            <ControlField label="底子" className="col-span-full">
              <Button size="sm" variant={useMine ? "secondary" : "primary"} aria-pressed={!useMine} disabled={running} onClick={() => selectBase(false)}>
                内置的小 GPT
              </Button>
              <Button size="sm" variant={useMine ? "primary" : "secondary"} aria-pressed={useMine} disabled={running} onClick={() => selectBase(true)}>
                我在 4.1 训的那个
              </Button>
            </ControlField>
          )}
          <ControlField label="训练" className="col-span-full">
            {running ? (
              <Button size="sm" variant="primary" onClick={stop}>
                <Square aria-hidden /> 停
              </Button>
            ) : (
              <Button size="sm" variant="primary" disabled={!corpus.data || !base.data} onClick={start}>
                <Play aria-hidden /> {live ? "从头再微调" : "开始微调"}
              </Button>
            )}
            <Button size="sm" variant="secondary" aria-pressed={showRun} disabled={running} onClick={() => setShowRun((v) => !v)}>
              {showRun ? "回到我自己训的" : "直接看记录"}
            </Button>
          </ControlField>
        </LabControls>
        <LabStage>
          <div className="flex flex-col gap-3">
            <p className="m-0 text-small text-muted-foreground">
              给模型的输入：<Tokens tokens={[Q, ch, A]} />
            </p>
            <div className="@container">
              <div className="grid gap-4 @[34rem]:grid-cols-2">
                {[
                  { title: "微调前", look: first },
                  { title: last && last.step > 0 ? `微调到第 ${last.step} 步` : "微调后", look: last && last.step > 0 ? last : undefined },
                ].map((col, i) => (
                  <section key={i} className="min-w-0">
                    <div className="mb-1 text-caption text-muted-foreground">{col.title}，问三次</div>
                    {col.look ? (
                      <ul className="m-0 flex list-none flex-col gap-1 p-0">
                        {answersAt(col.look).map((a, j) => (
                          <Answer key={j} ch={ch} text={a.text} copied={training?.has(a.text)} />
                        ))}
                      </ul>
                    ) : (
                      <p className="m-0 text-body text-muted-foreground">{running ? "训练中…" : showRun ? "记录载入中…" : "还没有。"}</p>
                    )}
                  </section>
                ))}
              </div>
            </div>
            {looks.length > 1 && <FollowChart looks={looks} />}
            {training && (example ? (
              <div>
                <div className="mb-1 text-caption text-muted-foreground">本次微调数据中的一条，绿框里的 token 计入损失</div>
                <Tokens tokens={sample} on={(i) => i > ANSWER_FROM} />
              </div>
            ) : <p className="m-0 text-small text-muted-foreground">这组微调数据里没有以「{ch}」开头的联句。</p>)}
          </div>
        </LabStage>
        <LabReadouts>
          <Readout label="步数" value={data ? step : "—"} sub={`一共 ${STEPS} 步`} />
          <Readout label="训练损失" value={lossNow === null ? "—" : loss2(lossNow)} color={trace.loss} sub="最近 25 步平均" />
          <Readout label="听话率" value={last ? pct(last.judged.follow) : "—"} color={trace.good} sub={`${TOPICS.length} 个题目字各问 ${PER_TOPIC} 次`} />
          <Readout label="是联句" value={last ? pct(last.judged.form) : "—"} sub="五个汉字，逗号，五个汉字，句号" />
          <Readout label="照抄本次微调数据" value={last ? pct(last.judged.copied) : "—"} sub="占全部回答的比例" />
          <Readout label="没教过的题目字" value={data?.unseen ? pct(data.unseen.follow) : "—"} sub="听话率，训完才量" />
        </LabReadouts>
        {!showRun && failed && <LabNote tone="bad">{failed}</LabNote>}
        {showRun && (run.error || corpus.error) && <LabNote tone="bad">记录载入失败</LabNote>}
        {data?.unseen && obedient > 0 && <LabNote tone={matches > obedient / 2 ? "warn" : undefined}>这次有 {obedient} 个回答听话，其中 {matches} 个和本次微调数据一字不差。</LabNote>}
        {data?.unseen && last && data.unseen.follow < last.judged.follow / 2 && <LabNote>题目字换成微调时从没当过开头的字，这一次听话率只有 {pct(data.unseen.follow)}。</LabNote>}
        <Challenge id={CHALLENGE_ID} goals={goals} onRestart={reset} />
      </Lab>
      <MyModelCard stage="sft" ready={!!passed} summary={summary} state={saved} need={`上面自己微调到听话率 ${pct(GOAL_FOLLOW)} 以上，才能存`} />
    </>
  )
}

/** 听话率 and 照抄 against fine-tuning steps. */
function FollowChart({ looks }: { looks: readonly SftLook[] }) {
  const W = 320
  const H = 120
  const PAD = { l: 34, r: 8, t: 8, b: 20 }
  const x = (s: number) => PAD.l + ((W - PAD.l - PAD.r) * s) / STEPS
  const y = (v: number) => H - PAD.b - (H - PAD.t - PAD.b) * v
  const path = (read: (j: Judged) => number) => looks.map((l, i) => `${i ? "L" : "M"}${x(l.step).toFixed(1)} ${y(read(l.judged)).toFixed(1)}`).join("")
  return (
    <figure className="m-0 max-w-md">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="听话率和照抄比例随微调步数的变化" className="w-full">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} stroke="var(--border)" />
            <text x={PAD.l - 4} y={y(v) + 4} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
              {pct(v)}
            </text>
          </g>
        ))}
        <path d={path((j) => j.follow)} fill="none" stroke={trace.good} strokeWidth={2} />
        <path d={path((j) => j.copied)} fill="none" stroke={trace.fourth} strokeWidth={2} strokeDasharray="4 3" />
        {[0, STEPS].map((s) => (
          <text key={s} x={x(s)} y={H - 5} textAnchor={s ? "end" : "start"} fontSize={12} fill="var(--muted-foreground)">
            第 {s} 步
          </text>
        ))}
      </svg>
      <figcaption className="text-caption text-muted-foreground">实线听话率，虚线照抄本次微调数据的比例</figcaption>
    </figure>
  )
}
