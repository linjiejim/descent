import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { BATCH, KEPT, OLD_SHARES, STEPS, TESTED, TRAIN, logits, run } from "./continual-learning-core"

/* frontier/continual-learning: learn A, then B, and watch the picture of A. Everything is trained here, now. */
const W = 48
const H = 24
const GRID = Array.from({ length: W * H }, (_, i) => ({ x: -2 + ((i % W) + 0.5) * (4 / W), y: 1 - (Math.floor(i / W) + 0.5) * (2 / H) }))
const WAVE = Array.from({ length: 49 }, (_, i) => {
  const x = i / 24
  return `${i ? "L" : "M"}${(x + 2) * 100},${(1 - 0.5 * Math.sin(3 * x)) * 100}`
}).join("")
export const pct = (x: number) => `${(x * 100).toFixed(1)}%`

export function ContinualLearningLab() {
  const [old, setOld] = React.useState(0)
  const [kept, setKept] = React.useState(50)
  const [seed, setSeed] = React.useState(1)
  const [after, setAfter] = React.useState<"a" | "b">("a")
  const result = React.useMemo(() => run({ seed, old, kept }), [seed, old, kept])
  const shown = after === "a" ? result.afterA : result.afterB
  const z = React.useMemo(() => logits(shown.net, GRID), [shown])
  return (
    <Lab
      title="先学甲，再学乙"
      actions={<Source kind="live" detail={`两层隐藏层各 24 个神经元的小网络。甲、乙各 ${TRAIN} 个训练点，各练 ${STEPS} 步、每步 ${BATCH} 个点；答对率在另外抽的 ${TESTED} 个点上数。`} />}
    >
      <LabStage>
        <svg viewBox="0 0 400 200" className="w-full" role="img" aria-label={`学完${after === "a" ? "甲" : "乙"}以后，网络把哪些点判成「是」`}>
          {GRID.map((_, i) => (
            <rect key={i} x={(i % W) * (400 / W)} y={Math.floor(i / W) * (200 / H)} width={400 / W} height={200 / H} fill={z[i] > 0 ? trace.data : "var(--muted)"} opacity={z[i] > 0 ? 0.55 : 1} />
          ))}
          <circle cx={100} cy={100} r={80} fill="none" stroke={trace.loss} strokeWidth={2.5} />
          <path d={WAVE} fill="none" stroke={trace.loss} strokeWidth={2.5} />
          <line x1={200} y1={0} x2={200} y2={200} stroke="var(--foreground)" strokeDasharray="4 4" />
        </svg>
        <p className="text-small text-muted-foreground">左半边是任务甲：圆圈里算「是」。右半边是任务乙：波浪线上方算「是」。橙线是标准答案，蓝色是网络现在判「是」的地方。</p>
      </LabStage>
      <LabReadouts>
        <Readout label="甲答对" value={pct(shown.a)} sub={after === "b" ? `学完甲时 ${pct(result.afterA.a)}` : "还没学乙"} />
        <Readout label="乙答对" value={pct(shown.b)} sub={after === "a" ? "还没学乙，约等于瞎猜" : `学乙之前 ${pct(result.afterA.b)}`} />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="看哪一刻" className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant={after === "a" ? "primary" : "secondary"} aria-pressed={after === "a"} onClick={() => setAfter("a")}>
            学完甲
          </Button>
          <Button size="sm" variant={after === "b" ? "primary" : "secondary"} aria-pressed={after === "b"} onClick={() => setAfter("b")}>
            接着学完乙
          </Button>
        </div>
        <div role="group" aria-label="学乙时每批抽几次旧点" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">每批 {BATCH} 个，旧点抽几次</span>
          {OLD_SHARES.map((n) => (
            <Button key={n} size="sm" variant={old === n ? "primary" : "secondary"} aria-pressed={old === n} onClick={() => { setOld(n); setAfter("b") }}>
              {n}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="甲的旧点留下几个" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">旧点留下</span>
          {KEPT.map((n) => (
            <Button key={n} size="sm" variant={kept === n ? "primary" : "secondary"} aria-pressed={kept === n} onClick={() => { setKept(n); setAfter("b") }}>
              {n}
            </Button>
          ))}
        </div>
        <Button size="sm" variant="secondary" onClick={() => setSeed((s) => (s === 1 ? 2 : 1))}>
          换一次训练（种子 {seed}）
        </Button>
      </LabControls>
      <LabNote tone={after === "b" && result.afterB.a < result.afterA.a - 0.1 ? "warn" : "neutral"}>
        {after === "a" ? "现在网络只见过甲。按「接着学完乙」，盯住左半边的蓝色。" : old === 0 ? "学乙时没混旧点，这一批只算乙的错误。" : `学乙时每批复习甲 ${old} 次，从留下的 ${kept} 个点里随机抽，允许重复。`}
      </LabNote>
    </Lab>
  )
}
