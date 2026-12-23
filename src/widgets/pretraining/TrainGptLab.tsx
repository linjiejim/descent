import * as React from "react"
import { Pause, Play, RotateCcw } from "lucide-react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, MyModelCard, Readout, Source, trace, type Goal } from "@/lab"
import { useTrainer } from "@/engine"
import { GOAL_OK, GOAL_VAL, MAX_STEPS, MODEL, OPENINGS, REPORT_EVERY, SEED, TRAIN, corpusStats, loss2, measure, passes, pct, type Probe } from "./train-gpt-core.ts"
import type { PackedGPT } from "./train-gpt-pack.ts"
import { loadCorpus, loadRun, setMine, useLoaded, type SavedGPT } from "./train-gpt-store.ts"
import { LossCurves, SKILLS, SkillChart, Writing } from "./train-gpt-view.tsx"
import type { ProbeEvent } from "./train-gpt.worker.ts"

/*
 * 「亲手训练一个小 GPT」(关、养): a character GPT of 2 layers trained from random numbers in the reader's browser, in a
 * worker. At each checkpoint the worker looks at the model (train-gpt-core probe); the time line walks back through
 * those looks. 「直接看记录」 shows a run recorded by scripts/data/pretraining/train-gpt-run.ts instead.
 * The card of 「我的模型」 keeps the reader's own weights once a checkpoint passes the challenge.
 */

export const CHALLENGE_ID = "pretraining/train-gpt:gpt"


export function TrainGptLab() {
  const corpus = useLoaded(loadCorpus)
  const [showRun, setShowRun] = React.useState(false)
  const run = useLoaded(loadRun, showRun)
  const [live, setLive] = React.useState<Probe[]>([])
  const [kept, setKept] = React.useState<{ probe: Probe; model: PackedGPT } | null>(null)
  const [picked, setPicked] = React.useState<number | null>(null)
  const [opening, setOpening] = React.useState(0)
  const [seed, setSeed] = React.useState(SEED)
  const [unsupported, setUnsupported] = React.useState(false)

  const createWorker = React.useCallback(() => {
    const w = new Worker(new URL("./train-gpt.worker.ts", import.meta.url), { type: "module" })
    w.addEventListener("message", (e: MessageEvent<ProbeEvent>) => {
      if (e.data.type !== "probe") return
      const { probe: p, packed } = e.data
      setLive((all) => [...all.filter((q) => q.step < p.step), p])
      if (p.couplets.length >= 2) setMine({ step: p.step, couplets: p.couplets })
      if (packed) setKept({ probe: p, model: packed })
    })
    return w
  }, [])
  const t = useTrainer({ createWorker })
  const s = t.state

  const real = React.useMemo(() => {
    if (!corpus.data) return undefined
    const stats = corpusStats(corpus.data)
    return measure(stats, stats.heldLines)
  }, [corpus.data])

  const probes = showRun ? (run.data?.probes ?? []) : live
  const losses = showRun ? (run.data?.losses ?? []) : s.losses
  const at = probes.length === 0 ? -1 : picked === null ? probes.length - 1 : Math.min(picked, probes.length - 1)
  const now = at >= 0 ? probes[at] : null
  const started = s.status !== "idle" || s.step > 0

  const begin = (nextSeed: number) => {
    if (!corpus.data) return
    if (typeof Worker === "undefined") return setUnsupported(true)
    setShowRun(false)
    setLive([])
    setKept(null)
    setMine(null)
    setPicked(null)
    setSeed(nextSeed)
    t.init({ text: corpus.data, seed: nextSeed, model: MODEL, train: TRAIN }, { reportEvery: REPORT_EVERY, sampleEvery: 0, maxSteps: MAX_STEPS })
    t.start()
  }
  const reset = () => {
    if (started) t.pause()
    setShowRun(false)
    setLive([])
    setKept(null)
    setMine(null)
    setPicked(null)
    if (started) t.reset()
  }

  const lossNow = losses.length ? losses.slice(-25).reduce((a, b) => a + b, 0) / Math.min(25, losses.length) : null
  const best = live.find(passes)
  const goals: Goal[] = [
    {
      id: "ok",
      text: `某个停靠点上，合格联句达到 ${pct(GOAL_OK)}`,
      met: live.some((p) => p.ok >= GOAL_OK),
      status: live.length ? `现在最高 ${pct(Math.max(...live.map((p) => p.ok)))}` : "还没训练",
      hint: "多训一会儿。合格联句要到几百步以后才多起来。",
    },
    {
      id: "val",
      text: `同一个停靠点上，验证损失不高于 ${GOAL_VAL}`,
      met: !!best,
      status: live.length ? `现在最低 ${loss2(Math.min(...live.map((p) => p.valLoss)))}` : "还没训练",
      hint: "验证损失是在没拿来训练的联句上算的。训得太久它反而会升。",
    },
  ]
  const saved: SavedGPT | undefined = kept ? { step: kept.probe.step, ok: kept.probe.ok, valLoss: kept.probe.valLoss, couplets: kept.probe.couplets, model: kept.model } : undefined
  const example = kept?.probe.couplets[0]?.text
  const summary = kept ? `第 ${kept.probe.step} 步：合格联句 ${pct(kept.probe.ok)}，验证损失 ${loss2(kept.probe.valLoss)}${example ? `。它写过：${example}` : ""}` : ""

  const status = s.status === "running" ? "训练中" : s.status === "paused" ? "已暂停" : s.status === "done" ? `训完 ${MAX_STEPS} 步` : s.status === "starting" ? "准备中" : "还没开始"

  return (
    <>
      <Lab
        title="亲手训练一个小 GPT"
        hint="点「开始训练」。训着训着，拖时间轴回看每个停靠点写成什么样。"
        onReset={reset}
        actions={
          showRun ? (
            <Source kind="precomputed" detail="scripts/data/pretraining/train-gpt-run.ts 用课程引擎离线训练的一次记录：同样的模型和设置，种子 1。" />
          ) : (
            <Source kind="live" detail={`课程引擎在你的浏览器后台线程里训练：${MODEL.nLayer} 层、${MODEL.nHead} 头、宽 ${MODEL.nEmbd}、上下文 ${MODEL.blockSize} 个字，每步 ${TRAIN.batchSize} 段，学习率 ${TRAIN.lr}。训练联句取自《全唐诗》。`} />
          )
        }
      >
        <LabControls>
          <ControlField label="训练" className="col-span-full">
            {s.status === "running" ? (
              <Button size="sm" onClick={t.pause}>
                <Pause aria-hidden /> 暂停
              </Button>
            ) : s.status === "paused" ? (
              <Button size="sm" onClick={t.resume}>
                <Play aria-hidden /> 继续
              </Button>
            ) : (
              <Button size="sm" disabled={!corpus.data || s.status === "starting"} onClick={() => begin(SEED)}>
                <Play aria-hidden /> {s.status === "done" ? "从头再训" : "开始训练"}
              </Button>
            )}
            <Button size="sm" variant="secondary" disabled={!corpus.data || s.status === "starting"} onClick={() => begin(seed + 1)}>
              <RotateCcw aria-hidden /> 换个种子重训
            </Button>
            <Button size="sm" variant="secondary" aria-pressed={showRun} onClick={() => { setShowRun((v) => !v); setPicked(null) }}>
              {showRun ? "回到我自己训的" : "直接看一份训好的记录"}
            </Button>
          </ControlField>
          <ControlField label="续写的开头" className="col-span-full">
            {OPENINGS.map((o, i) => (
              <Button key={o} size="sm" variant={i === opening ? "primary" : "secondary"} aria-pressed={i === opening} onClick={() => setOpening(i)}>
                {o}
              </Button>
            ))}
          </ControlField>
        </LabControls>
        <LabStage>
          {now ? (
            <div className="flex flex-col gap-3">
              <div className="min-h-24">
                <div className="mb-1 text-caption text-muted-foreground">第 {now.step} 步时，接着「{OPENINGS[opening]}」写到行末（最多 30 个字）</div>
                <Writing text={now.writes[opening]} opening={OPENINGS[opening]} />
              </div>
              <label className="flex flex-col gap-1 text-small text-foreground">
                时间轴：拖回看每个停靠点
                <input type="range" min={0} max={probes.length - 1} step={1} value={at} aria-valuetext={`第 ${now.step} 步`} onChange={(e) => setPicked(Number(e.target.value) === probes.length - 1 ? null : Number(e.target.value))} className="w-full accent-foreground" />
                <span className="tabular flex justify-between text-caption text-muted-foreground">
                  <span>第 {probes[0].step} 步</span>
                  <span>现在看第 {now.step} 步</span>
                  <span>第 {probes[probes.length - 1].step} 步</span>
                </span>
              </label>
              <div>
                <div className="mb-1 text-caption text-muted-foreground">这一步另外写的几联里，合格的（最多列 3 联）</div>
                {now.couplets.length ? (
                  <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-body">
                    {now.couplets.slice(0, 3).map((c) => (
                      <li key={c.text}>
                        {c.text}
                        {c.copied && <span className="ml-2 text-caption text-muted-foreground">和训练集里某一联一字不差</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="m-0 text-body text-muted-foreground">一联合格的也没有。</p>
                )}
              </div>
              <div className="@container">
                <div className="grid gap-4 @[34rem]:grid-cols-2">
                  <figure className="m-0 min-w-0">
                    <SkillChart probes={probes} selected={at} real={real} />
                    <figcaption className="mt-1 flex flex-wrap gap-x-3 text-caption text-muted-foreground">
                      {SKILLS.map((k) => (
                        <span key={k.id} title={k.hint} className="flex items-center gap-1">
                          <span aria-hidden className="inline-block size-2 rounded-full" style={{ background: k.color }} />
                          {k.label}
                        </span>
                      ))}
                      <span>虚线：没训练过的原句，搭配见过多少</span>
                    </figcaption>
                  </figure>
                  <figure className="m-0 min-w-0">
                    <LossCurves losses={losses} probes={probes} maxStep={MAX_STEPS} chance={Math.log(showRun ? (run.data?.vocab ?? 302) : s.vocabSize || 302)} selected={at} />
                    <figcaption className="mt-1 text-caption text-muted-foreground">实线训练损失（每 25 步平均），虚线验证损失，横虚线是瞎猜</figcaption>
                  </figure>
                </div>
              </div>
            </div>
          ) : (
            <p className="m-0 py-8 text-center text-body text-muted-foreground">
              {showRun ? (run.error ? "记录载入失败" : "记录载入中…") : corpus.error ? "训练用的联句载入失败" : "模型还没开始训练。点「开始训练」，第 0 步它只会乱写。"}
            </p>
          )}
        </LabStage>
        <LabReadouts>
          <Readout label="步数" value={showRun ? MAX_STEPS : s.step} sub={showRun ? "记录" : `${status}${s.status === "running" && s.stepsPerSec > 0 ? `，每秒 ${Math.round(s.stepsPerSec)} 步` : ""}`} />
          <Readout label="训练损失" value={lossNow === null ? "—" : loss2(lossNow)} color={trace.loss} sub="最近 25 步平均" />
          <Readout label="验证损失" value={now ? loss2(now.valLoss) : "—"} color={trace.second} sub={now ? `第 ${now.step} 步` : undefined} />
          {SKILLS.map((k) => (
            <Readout key={k.id} label={k.label} value={now ? pct(k.read(now)) : "—"} color={k.color} sub={now && real && (k.id === "pair" || k.id === "common") ? `原句 ${pct(real[k.id])}` : now ? `第 ${now.step} 步` : undefined} />
          ))}
        </LabReadouts>
        {unsupported && <LabNote tone="bad">这个环境开不了后台线程，没法训练。可以点「直接看一份训好的记录」。</LabNote>}
        {s.error && <LabNote tone="bad">训练出错了：{s.error}</LabNote>}
        {!started && !showRun && <LabNote>手机上会慢一些。训练时页面可以正常滚动，随时能暂停。</LabNote>}
        {now && !showRun && passes(now) && <LabNote tone="good">第 {now.step} 步过线了：合格联句 {pct(now.ok)}，验证损失 {loss2(now.valLoss)}。往下可以把它存起来。</LabNote>}
        {now && now.step >= 1600 && (
          <LabNote tone="warn">
            {now.valLoss > Math.min(...probes.map((p) => p.valLoss)) + 0.05
              ? "步数多了以后看两条损失线：训练损失还在往下，验证损失已经回头往上。这叫过拟合。"
              : "步数多了以后看两条损失线：训练损失往下走得多，验证损失几乎不跟了。两条线拉开的这段，是只对练过的联句有用的部分。"}
          </LabNote>
        )}
        <Challenge id={CHALLENGE_ID} goals={goals} onRestart={reset} />
      </Lab>
      <MyModelCard stage="gpt" ready={!!kept} summary={summary} state={saved} need={`上面自己训到合格联句 ${pct(GOAL_OK)}、验证损失不高于 ${GOAL_VAL}，才能存`} />
    </>
  )
}

