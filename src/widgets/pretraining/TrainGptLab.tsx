import * as React from "react"
import { Pause, Play, RotateCcw } from "lucide-react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, MyModelCard, Readout, Source, trace, type Goal } from "@/lab"
import { useTrainer } from "@/engine"
import { GOAL_OK, GOAL_VAL, LOSS_WINDOW, MAX_STEPS, MODEL, OPENINGS, PROBE_SAMPLES, REPORT_EVERY, SEED, TRAIN, corpusStats, loss2, measure, passes, pct, trainLossAt, type Probe } from "./train-gpt-core.ts"
import type { PackedGPT } from "./train-gpt-pack.ts"
import { loadCorpus, loadRun, setMine, setTrained, useLoaded, type SavedGPT } from "./train-gpt-store.ts"
import numbers from "./train-gpt-numbers.json"
import { LossCurves, SKILLS, SkillChart, Writing } from "./train-gpt-view.tsx"
import type { ProbeEvent } from "./train-gpt.worker.ts"

/*
 * 「亲手训练一个小 GPT」(关、养): a character GPT of 2 layers trained from random numbers in the reader's browser, in a
 * worker. At each checkpoint the worker looks at the model (train-gpt-core probe); the time line walks back through
 * those looks. 「直接看记录」 shows a run recorded by scripts/data/pretraining/train-gpt-run.ts instead.
 * Every reading follows the stop picked on the time line. The card of 「我的模型」 keeps the weights of that stop,
 * when it passes the challenge.
 */

export const CHALLENGE_ID = "pretraining/train-gpt:gpt"


export function TrainGptLab() {
  const corpus = useLoaded(loadCorpus)
  const [showRun, setShowRun] = React.useState(false)
  const run = useLoaded(loadRun, showRun)
  const [live, setLive] = React.useState<Probe[]>([])
  /** the weights of every passing stop of this run */
  const [packs, setPacks] = React.useState<Record<number, PackedGPT>>({})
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
      setMine({ step: p.step, couplets: p.couplets })
      if (packed) setPacks((all) => ({ ...all, [p.step]: packed }))
    })
    return w
  }, [])
  const t = useTrainer({ createWorker })
  const s = t.state

  const real = React.useMemo(() => {
    if (!corpus.data) return undefined
    const stats = corpusStats(corpus.data)
    return { ...measure(stats, stats.heldLines), count: stats.heldLines.length }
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
    setPacks({})
    setMine(null)
    setTrained(null)
    setPicked(null)
    setSeed(nextSeed)
    t.init({ text: corpus.data, seed: nextSeed, model: MODEL, train: TRAIN }, { reportEvery: REPORT_EVERY, sampleEvery: 0, maxSteps: MAX_STEPS })
    t.start()
  }
  const reset = () => {
    if (started) t.pause()
    setShowRun(false)
    setLive([])
    setPacks({})
    setMine(null)
    setTrained(null)
    setPicked(null)
    if (started) t.reset()
  }

  const lossNow = now ? trainLossAt(losses, now.step) : null
  const best = live.find(passes)
  const goals: Goal[] = [
    {
      id: "ok",
      text: `某个停靠点上，合格联句达到 ${pct(GOAL_OK)}`,
      met: live.some((p) => p.ok >= GOAL_OK),
      status: live.length ? `现在最高 ${pct(Math.max(...live.map((p) => p.ok)))}` : showRun ? "记录不算，要自己训" : "还没训练",
      hint: "多训一会儿。合格联句要到几百步以后才多起来。",
    },
    {
      id: "val",
      text: `同一个停靠点上，验证损失不高于 ${GOAL_VAL}`,
      met: !!best,
      status: live.length ? `现在最低 ${loss2(Math.min(...live.map((p) => p.valLoss)))}` : showRun ? "记录不算，要自己训" : "还没训练",
      hint: "验证损失是在没拿来训练的文本上算的。训得太久它可能反而升高。",
    },
  ]

  // the stop that would be kept: the one picked on the time line, when it passes
  const keepable = !showRun && now && passes(now) && packs[now.step] ? { probe: now, model: packs[now.step] } : null
  const saved: SavedGPT | undefined = keepable ? { step: keepable.probe.step, seed, ok: keepable.probe.ok, valLoss: keepable.probe.valLoss, couplets: keepable.probe.couplets, model: keepable.model } : undefined
  const example = keepable?.probe.couplets[0]?.text
  const summary = keepable ? `第 ${keepable.probe.step} 步：合格联句 ${pct(keepable.probe.ok)}，验证损失 ${loss2(keepable.probe.valLoss)}${example ? `。它写过：${example}` : ""}` : ""
  const need = !showRun && now && best ? `第 ${now.step} 步没过线，不能存。拖到过线的停靠点。` : `上面自己训到合格联句 ${pct(GOAL_OK)}、验证损失不高于 ${GOAL_VAL}，才能存`

  // 「写一首」 uses the picked stop when it passes, else the latest passing one
  const writerStep = keepable ? keepable.probe.step : [...live].reverse().find((p) => passes(p) && packs[p.step])?.step
  React.useEffect(() => {
    if (writerStep !== undefined && packs[writerStep]) setTrained({ step: writerStep, seed, model: packs[writerStep] })
  }, [writerStep, packs, seed])

  // what the two loss lines did up to the picked stop
  const upTo = probes.slice(0, at + 1)
  const low = upTo.length ? upTo.reduce((a, b) => (b.valLoss < a.valLoss ? b : a)) : null
  const lowTrain = low ? trainLossAt(losses, low.step) : null

  const status = s.status === "running" ? "训练中" : s.status === "paused" ? "已暂停" : s.status === "done" ? `训完 ${MAX_STEPS} 步` : s.status === "starting" ? "准备中" : "还没开始"

  return (
    <>
      <Lab
        title="亲手训练一个小 GPT"
        hint="点「开始训练」。训着训着，拖时间轴回看每个停靠点写成什么样。"
        onReset={reset}
        actions={
          showRun ? (
            <Source kind="precomputed" detail="scripts/data/pretraining/train-gpt-run.ts 用课程引擎离线训练的一次记录：同样的模型和设置，种子 1。浏览器和 Node 的浮点计算略有出入，你现场训出的数不会和这份记录一字不差。" />
          ) : (
            <Source kind="live" detail={`课程引擎在你的浏览器后台线程里训练：${MODEL.nLayer} 层、${MODEL.nHead} 头、宽 ${MODEL.nEmbd}、上下文 ${MODEL.blockSize} 个字，每步 ${TRAIN.batchSize} 段，学习率 ${TRAIN.lr}。训练联句取自《全唐诗》。`} />
          )
        }
      >
        <LabControls>
          <ControlField label="训练" className="col-span-full">
            {s.status === "running" ? (
              <Button size="sm" variant="primary" onClick={t.pause}>
                <Pause aria-hidden /> 暂停
              </Button>
            ) : s.status === "paused" ? (
              <Button size="sm" variant="primary" onClick={t.resume}>
                <Play aria-hidden /> 继续
              </Button>
            ) : (
              <Button size="sm" variant="primary" disabled={!corpus.data || s.status === "starting"} onClick={() => begin(SEED)}>
                <Play aria-hidden /> {s.status === "done" ? "从头再训" : "开始训练"}
              </Button>
            )}
            <Button size="sm" variant="secondary" disabled={!corpus.data || s.status === "starting"} onClick={() => begin(seed + 1)} title="换初始参数、抽到的片段和验证片段；续写用的随机数不变">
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
                <div className="mb-1 text-caption text-muted-foreground">第 {now.step} 步时，接着「{OPENINGS[opening]}」写到换行（含开头最多 30 个 token）</div>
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
                <div className="mb-1 text-caption text-muted-foreground">这一步另外试写 {PROBE_SAMPLES} 次，合格的（最多列 3 联）</div>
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
                      {real && <span>虚线表示留出的 {real.count} 联原句中「搭配见过」的比例</span>}
                    </figcaption>
                  </figure>
                  <figure className="m-0 min-w-0">
                    <LossCurves losses={losses} probes={probes} maxStep={MAX_STEPS} chance={Math.log(showRun ? (run.data?.vocab ?? numbers.vocab) : s.vocabSize || numbers.vocab)} selected={at} />
                    <figcaption className="mt-1 text-caption text-muted-foreground">实线训练损失（每 {LOSS_WINDOW} 步平均，从第 {LOSS_WINDOW} 步画起），虚线验证损失，横虚线是瞎猜</figcaption>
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
          <Readout label="步数" value={now ? now.step : 0} sub={showRun ? `记录，一共 ${MAX_STEPS} 步` : s.status === "idle" ? status : s.status === "done" ? status : `${status}，训到 ${s.step} 步${s.status === "running" && s.stepsPerSec > 0 ? `，每秒 ${Math.round(s.stepsPerSec)} 步` : ""}`} />
          <Readout label="训练损失" value={lossNow === null ? "—" : loss2(lossNow)} color={trace.loss} sub={lossNow === null ? `从第 ${LOSS_WINDOW} 步起` : `截至第 ${now!.step} 步，最近 ${LOSS_WINDOW} 步平均`} />
          <Readout label="验证损失" value={now ? loss2(now.valLoss) : "—"} color={trace.second} sub={now ? `第 ${now.step} 步` : undefined} />
          {SKILLS.map((k) => (
            <Readout key={k.id} label={k.label} value={now ? pct(k.read(now)) : "—"} color={k.color} sub={now && real && (k.id === "pair" || k.id === "common") ? `第 ${now.step} 步，留出原句 ${pct(real[k.id])}` : now ? `第 ${now.step} 步` : undefined} />
          ))}
        </LabReadouts>
        {unsupported && <LabNote tone="bad">这个环境开不了后台线程，没法训练。可以点「直接看一份训好的记录」。</LabNote>}
        {s.error && <LabNote tone="bad">训练出错了：{s.error}</LabNote>}
        {!started && !showRun && <LabNote>手机上会慢一些。训练时页面可以正常滚动，随时能暂停。</LabNote>}
        {showRun && <LabNote>记录只供回看。过关和存档只认你自己训练的同一个停靠点：合格联句至少 {pct(GOAL_OK)}，验证损失至多 {GOAL_VAL}。</LabNote>}
        {now && !showRun && passes(now) && <LabNote tone="good">第 {now.step} 步过线了：合格联句 {pct(now.ok)}，验证损失 {loss2(now.valLoss)}。下面可以把这一步存起来，往后还能用它写一首。</LabNote>}
        {now && low && lowTrain !== null && lossNow !== null && now.step >= 1600 && now.valLoss > low.valLoss + 0.05 && lossNow < lowTrain && (
          <LabNote tone="warn">
            到第 {now.step} 步为止，验证损失最低在第 {low.step} 步（{loss2(low.valLoss)}），这一步是 {loss2(now.valLoss)}；训练损失从 {loss2(lowTrain)} 降到 {loss2(lossNow)}。两条线这样一直分开下去，就是过拟合的信号。
          </LabNote>
        )}
        <Challenge id={CHALLENGE_ID} goals={goals} onRestart={reset} />
      </Lab>
      <MyModelCard stage="gpt" ready={!!keepable} summary={summary} state={saved} need={need} />
    </>
  )
}

