import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { BALLS, BINS, LOOKS, NOISE, RANGE, TOUCH, attempt, balls, score, type World } from "./embodied-core"

/* frontier/embodied: see → say → do, one ball at a time, all worked out in the browser. */
const WAYS = [
  { id: "none", name: "动一次就完", looks: 0, seesHand: false },
  { id: "ball", name: `再看球，改 ${LOOKS} 次`, looks: LOOKS, seesHand: false },
  { id: "both", name: `球和手都看，改 ${LOOKS} 次`, looks: LOOKS, seesHand: true },
] as const
const ALL = balls()
const sx = (x: number) => 200 + x * 5
const sy = (y: number) => 215 - y * 5

export function EmbodiedArmLab() {
  const [way, setWay] = React.useState<(typeof WAYS)[number]["id"]>("none")
  const [shift, setShift] = React.useState(0)
  const [longer, setLonger] = React.useState(0)
  const [bins, setBins] = React.useState(64)
  const [ball, setBall] = React.useState(0)
  const [at, setAt] = React.useState(0)
  const { looks, seesHand } = WAYS.find((w) => w.id === way)!
  const world = React.useMemo<World>(() => ({ shift, longer: longer / 100, bins, looks, seesHand }), [shift, longer, bins, looks, seesHand])
  const steps = React.useMemo(() => attempt(ALL[ball], world, ball), [world, ball])
  const all = React.useMemo(() => score(world), [world])
  const now = steps[Math.min(at, steps.length - 1)]
  const rounded = now.miss.toFixed(1)
  const touched = now.miss <= TOUCH
  const missText = !touched && rounded === TOUCH.toFixed(1) ? `略大于 ${TOUCH} 厘米` : `${rounded} 厘米`
  const target = ALL[ball]
  const back = () => setAt(0)
  return (
    <Lab
      title="看、说、做"
      actions={<Source kind="live" detail={`平面上的两节机械臂，全是几何计算。「说」这一步是一段规则程序，代替模型，把看到的坐标分格写出来；相机抖动的标准差为 ${NOISE} 厘米，随机数有固定种子。`} />}
    >
      <LabStage>
        <svg viewBox="0 0 400 315" className="w-full" role="img" aria-label={`第 ${now === steps[0] ? 1 : at + 1} 次动作后，指尖离球心${missText}`}>
          <circle cx={sx(target.x)} cy={sy(target.y)} r={TOUCH * 5} fill={trace.error} />
          <circle cx={sx(now.seenBall.x)} cy={sy(now.seenBall.y)} r={TOUCH * 5} fill="none" stroke={trace.error} strokeDasharray="3 3" strokeWidth={1.5} />
          <path d={`M${sx(0)} ${sy(0)}L${sx(now.elbow.x)} ${sy(now.elbow.y)}L${sx(now.hand.x)} ${sy(now.hand.y)}`} fill="none" stroke={trace.data} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={sx(now.hand.x)} cy={sy(now.hand.y)} r={4} fill="var(--foreground)" />
          <circle cx={sx(0)} cy={sy(0)} r={7} fill="var(--foreground)" />
        </svg>
        <p className="text-small text-muted-foreground">红实心是球真正的位置，虚线圈是相机看到的位置，手臂末端的小圆点是指尖。指尖离球心不超过 {TOUCH} 厘米就算碰到。</p>
        <p className="tabular mt-2 text-body">
          指令：碰红球。规则程序「说」：<b>x 第 {now.said[0]} 格，y 第 {now.said[1]} 格</b>（共 {bins} 格，每格 {(2 * RANGE / bins).toFixed(2)} 厘米）
        </p>
      </LabStage>
      <LabReadouts>
        <Readout label="指尖到球心的距离" value={missText} sub={touched ? "碰到了" : "没碰到"} />
        <Readout label={`${BALLS} 个球里最后碰到`} value={`${all.touched} 个`} sub={`中位偏差 ${all.typical.toFixed(1)} 厘米`} />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="怎么纠正" className="flex flex-wrap items-center gap-1.5">
          {WAYS.map((w) => (
            <Button key={w.id} size="sm" variant={way === w.id ? "primary" : "secondary"} aria-pressed={way === w.id} onClick={() => { setWay(w.id); back() }}>
              {w.name}
            </Button>
          ))}
        </div>
        <SliderField label="相机装偏（右、上各偏几厘米）" value={shift} onChange={(v) => { setShift(v); back() }} min={0} max={6} step={1} format={(v) => `${v} 厘米`} />
        <SliderField label="真机的前臂比图纸长" value={longer} onChange={(v) => { setLonger(v); back() }} min={0} max={10} step={2} format={(v) => `${v}%`} />
        <div role="group" aria-label="坐标分几格" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small">坐标分几格</span>
          {BINS.map((b) => (
            <Button key={b} size="sm" variant={bins === b ? "primary" : "secondary"} aria-pressed={bins === b} onClick={() => { setBins(b); back() }}>
              {b}
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant="secondary" disabled={at >= steps.length - 1} onClick={() => setAt((i) => i + 1)}>
            看下一次修正
          </Button>
          <Button size="sm" variant="secondary" onClick={() => { setBall((i) => (i + 1) % BALLS); back() }}>
            换一个球
          </Button>
        </div>
      </LabControls>
      <LabNote tone={touched ? "good" : "warn"}>
        现在画的是第 {Math.min(at, steps.length - 1) + 1} 次动作，共 {steps.length} 次。「{BALLS} 个球」按全部做完来数。
      </LabNote>
    </Lab>
  )
}
