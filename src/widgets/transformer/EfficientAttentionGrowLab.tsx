import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, MyModelCard, Readout, Source } from "@/lab"
import { loadWeights, useTrainer, type UseTrainerOptions } from "@/engine"
import { HELD_OUT, MAX_STEPS, PASS, copied, setup } from "./efficient-attention-core"

/* transformer/efficient-attention: train a two-layer Transformer in the browser to copy three symbols. */

type Score = ReturnType<typeof copied> & { step: number; params: number }

export function EfficientAttentionGrowLab({ options }: { options?: UseTrainerOptions }) {
  const t = useTrainer(options)
  const { status, step, losses, error } = t.state
  const [score, setScore] = React.useState<Score | null>(null)
  const [started, setStarted] = React.useState(false)
  const scored = React.useRef(-1)
  const running = status === "running"
  const stopped = started && (status === "paused" || status === "done")

  // grade the weights whenever training stops
  const exportWeights = t.exportWeights
  React.useEffect(() => {
    if (!stopped || step === 0 || scored.current === step) return
    scored.current = step
    let live = true
    void exportWeights().then((buf) => {
      if (!live) return
      const { model, tokenizer } = loadWeights(buf)
      setScore({ ...copied(model, tokenizer!), step, params: model.numParams() })
    })
    return () => {
      live = false
    }
  }, [stopped, step, exportWeights])

  const [unsupported, setUnsupported] = React.useState(false)
  const start = () => {
    if (!options?.createWorker && typeof Worker === "undefined") return setUnsupported(true)
    if (!started) {
      setStarted(true)
      t.init(setup(1), { reportEvery: 10, maxSteps: MAX_STEPS })
      t.start()
    } else if (running) t.pause()
    else t.resume()
  }
  const reset = () => {
    scored.current = -1
    setScore(null)
    t.reset(1)
  }
  const passed = !!score && score.right / score.of >= PASS
  return (
    <>
      <Lab title="现训一个小 Transformer：照抄三个符号" actions={<Source kind="live" />}>
        <LabStage>
          <p className="text-small text-muted-foreground">
            训练文本是一行行「甲丙乙=甲丙乙」这样的照抄。有 {HELD_OUT} 种三符号的组合从来不出现在训练里，考的就是它们。
          </p>
          {score && (
            <ul className="mt-2 flex flex-col gap-1 text-small">
              {score.sample.map((r) => (
                <li key={r.ask}>
                  <span className="text-foreground">
                    {r.ask}={r.got}
                  </span>
                  <span className="ml-2 text-muted-foreground">{r.got === r.ask ? "抄对了" : "抄错了"}</span>
                </li>
              ))}
            </ul>
          )}
        </LabStage>
        <LabReadouts>
          <Readout label="训练步数" value={`${step} / ${MAX_STEPS}`} />
          <Readout label="最近一步的损失" value={losses.length ? losses[losses.length - 1].toFixed(2) : "—"} />
          <Readout label="没练过的组合抄对" value={score ? `${score.right} / ${score.of}` : "—"} sub={score ? `第 ${score.step} 步量的` : "暂停或训完时量"} />
        </LabReadouts>
        <LabControls>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={start} disabled={status === "done" || status === "starting"}>
              {running ? "暂停" : started && step > 0 ? "继续训练" : "开始训练"}
            </Button>
            <Button size="sm" variant="secondary" onClick={reset} disabled={!started}>
              重来
            </Button>
          </div>
        </LabControls>
        <LabNote tone={error || unsupported ? "bad" : passed ? "good" : "neutral"}>
          {(unsupported ? "这个浏览器不支持后台线程，没法现场训练。" : error) ?? (passed ? "过线了，可以把这次的训练成绩记进「我的模型」。存的是成绩，不是权重。" : `目标：没练过的组合抄对至少 ${Math.ceil(HELD_OUT * PASS)} 个。`)}
        </LabNote>
      </Lab>
      <MyModelCard
        stage="transformer"
        ready={passed}
        need={`抄对至少 ${Math.ceil(HELD_OUT * PASS)} 个没练过的组合才能记`}
        summary={score ? `两层 Transformer，${score.params} 个参数，第 ${score.step} 步，没练过的组合抄对 ${score.right}/${score.of}` : ""}
        state={score ? { step: score.step, params: score.params, right: score.right, of: score.of } : undefined}
      />
    </>
  )
}
