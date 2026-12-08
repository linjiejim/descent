import * as React from "react"
import { Button, Challenge, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, onFrame, percent, trace, type Goal } from "@/lab"
import { DATA, DATASET_IDS, GOALS, RANGE, TRAIN, dataset, done, judge, outputs, paramCount, picture, silentNeurons, startRun, trainSteps, type DatasetId, type Run } from "./depth"
import { NetPlane, PlaneLegend } from "./plane"
import type { Partition } from "./regions"

/*
 * 「搭一个网络，把两类点分开」: the reader picks the data, how many hidden layers and how many ReLUs in each, and
 * trains the course engine's MLP on the 200 points (depth.ts). The picture is the network itself, cut exactly into
 * its flat pieces (regions.ts): first-layer creases are straight lines, later layers' turn where they cross earlier
 * ones. Training runs a few steps per animation frame (at most STEP_BUDGET_MS), so the creases are seen moving; the
 * whole run is ~1000 steps of a tiny network, well under a second of work. The goals are judged in depth.ts judge().
 */

export const CHALLENGE_ID = "neurons/depth:split"
export const LAB_TITLE = "搭一个网络，把两类点分开"

export const DEFAULTS = { data: "circles" as DatasetId, depth: 1, width: 2, seed: 1 }

/** Main-thread work per frame while training, and how often the picture is recut while it runs. */
const STEP_BUDGET_MS = 8
const STEPS_PER_FRAME = 12
const RECUT_MS = 90

const DATA_OPTIONS = DATASET_IDS.map((id) => ({ value: id, label: dataset(id).name }))

/**
 * What the picture, the readouts and the note show together: the network's state at one step. The picture is recut
 * only every RECUT_MS while training, so the wrong points and the step are read at the same moment as the pieces.
 */
export interface Shot {
  part: Partition
  step: number
  /** Indices of the points the network gets wrong at this step. */
  wrong: Set<number>
  /** How many points it puts in class 1. */
  ones: number
}

export function shotOf(run: Run, part: Partition): Shot {
  const z = outputs(run)
  const wrong = new Set<number>()
  z.forEach((v, i) => {
    if ((v > 0 ? 1 : 0) !== run.data.labels[i]) wrong.add(i)
  })
  return { part, step: run.step, wrong, ones: z.reduce((n, v) => n + (v > 0 ? 1 : 0), 0) }
}

/** The plain-words state. Exported for the tests. */
export function note(run: Run, part: Partition, running: boolean, shot: Shot = shotOf(run, part)): { tone: "neutral" | "good" | "warn" | "bad"; text: string } {
  const wrong = shot.wrong.size
  const neurons = run.width * run.depth
  const pieces = part.pieces.length
  const seen = new Set(part.creases.filter((c) => c.layer === 0).map((c) => c.neuron)).size
  const shape =
    run.depth === 1
      ? `一层 ${run.width} 个神经元：最多 ${run.width} 道直的折痕（画面里看得到 ${seen} 道）`
      : `${run.depth} 层、每层 ${run.width} 个，共 ${neurons} 个神经元：第 1 层的折痕是直线，后面几层的折痕有可能在它们那里拐弯`
  if (shot.step === 0) return { tone: "neutral", text: `${shape}，画面里切出 ${pieces} 块。现在的权重是随机的起点，还没训练：点「训练」。` }
  if (running) return { tone: "neutral", text: `训练中：第 ${shot.step} 步，分错 ${wrong} 个点，画面里 ${pieces} 块。` }
  if (!done(run)) return { tone: "neutral", text: `停在第 ${shot.step} 步，分错 ${wrong} 个点。点「继续」训完 ${TRAIN.steps} 步。` }
  const silent = silentNeurons(run)
  const silentText = silent > 0 ? `有 ${silent} 个神经元在全部 ${run.data.points.length} 个点上都关着，对这些点什么也传不出去。` : ""
  if (wrong === 0) return { tone: "good", text: `${shape}，画面里 ${pieces} 块，${run.data.points.length} 个点全部分对。${silentText}` }
  if (shot.ones === 0 || shot.ones === run.data.points.length)
    return { tone: "bad", text: `训练结束时，所有点都分到了同一类。${silentText}可以点「换一个起点」再训一次。` }
  return {
    tone: "warn",
    text: `${shape}，画面里 ${pieces} 块，训完还分错 ${wrong} 个点。${silentText}可以换一个起点，或者改层数、宽度再试。`,
  }
}

export function DepthLab() {
  const [data, setData] = React.useState<DatasetId>(DEFAULTS.data)
  const [depth, setDepth] = React.useState(DEFAULTS.depth)
  const [width, setWidth] = React.useState(DEFAULTS.width)
  const [seed, setSeed] = React.useState(DEFAULTS.seed)
  const run = React.useRef<Run | null>(null)
  if (!run.current) run.current = startRun(DEFAULTS.data, DEFAULTS.width, DEFAULTS.depth, DEFAULTS.seed)
  const [snap, setSnap] = React.useState<Shot>(() => shotOf(run.current!, picture(run.current!)))
  const [running, setRunning] = React.useState(false)
  const [, setTick] = React.useState(0)
  const lastCut = React.useRef(0)

  const restart = React.useCallback((id: DatasetId, w: number, d: number, s: number) => {
    run.current = startRun(id, w, d, s)
    setRunning(false)
    setSnap(shotOf(run.current, picture(run.current)))
    setTick((n) => n + 1)
  }, [])

  // a few steps per frame, under a time budget; the picture is recut every RECUT_MS and once at the end
  React.useEffect(() => {
    if (!running) return
    return onFrame((_, now) => {
      const r = run.current!
      const t0 = performance.now()
      while (!done(r) && performance.now() - t0 < STEP_BUDGET_MS) trainSteps(r, STEPS_PER_FRAME)
      const finished = done(r)
      if (finished || now - lastCut.current > RECUT_MS) {
        lastCut.current = now
        setSnap(shotOf(r, picture(r)))
      }
      if (finished) setRunning(false)
      setTick((n) => n + 1)
    })
  }, [running])

  const change = (next: Partial<{ data: DatasetId; depth: number; width: number; seed: number }>) => {
    const v = { data, depth, width, seed, ...next }
    setData(v.data)
    setDepth(v.depth)
    setWidth(v.width)
    setSeed(v.seed)
    restart(v.data, v.width, v.depth, v.seed)
  }
  const resetAll = () => change(DEFAULTS)

  const r = run.current!
  const part = snap.part
  const wrong = snap.wrong
  const j = judge(r)
  const n = note(r, part, running, snap)
  const neurons = width * depth
  const trained = done(r)

  const goals: Goal[] = [
    {
      id: "ring",
      text: `圆环：只用 ${GOALS.ring.depth} 层，不超过 ${GOALS.ring.maxWidth} 个神经元，训完把 ${DATA.n} 个点全部分对`,
      met: j.ring,
      status:
        data !== GOALS.ring.data
          ? "现在选的不是圆环"
          : depth !== GOALS.ring.depth
            ? `现在是 ${depth} 层`
            : width > GOALS.ring.maxWidth
              ? `现在一层 ${width} 个，多了`
              : trained
                ? `训完分错 ${wrong.size} 个`
                : "还没训完",
      hint: "一层里每个神经元最多一道直的折痕。中间的圆盘要被围起来，最少要几道？训完还有错，先换一个起点再试。",
    },
    {
      id: "spiral",
      text: `螺旋：神经元一共不超过 ${GOALS.spiral.maxNeurons} 个，训完把 ${DATA.n} 个点全部分对`,
      met: j.spiral,
      status: data !== GOALS.spiral.data ? "现在选的不是螺旋" : neurons > GOALS.spiral.maxNeurons ? `现在一共 ${neurons} 个，多了` : trained ? `训完分错 ${wrong.size} 个` : "还没训完",
      hint: `一层 ${GOALS.spiral.maxNeurons} 个，或者两层各 ${GOALS.spiral.maxNeurons / 2} 个，都试试。同一个网络，起点不同，结果可能差很多：训完还有错就换一个起点。`,
    },
  ]

  const action = running ? "暂停" : snap.step === 0 ? "训练" : trained ? "再训一次" : "继续"
  const onAction = () => {
    if (running) {
      setRunning(false)
      setSnap(shotOf(r, picture(r)))
    } else if (trained) {
      restart(data, width, depth, seed)
      setRunning(true)
    } else setRunning(true)
  }

  return (
    <Lab
      title={LAB_TITLE}
      hint="选数据、层数和每层几个神经元，点「训练」。盯住折痕：第一层的都是直线，后面几层的有可能拐弯。"
      onReset={resetAll}
      actions={
        <Source
          kind="live"
          detail={`课程引擎当场训练：MLP（隐藏层用 ReLU，最后一层输出一个数，大于 0 算一类），${DATA.n} 个点全部一起算，二元交叉熵做损失，Adam 优化器，学习率 ${TRAIN.lr}，训练 ${TRAIN.steps} 步。点用固定种子 ${DATA.seed} 生成，起点 n 就是用种子 n 抽初始权重。折痕、块数和分界线由网络的权重逐个神经元做几何切分得到，不是采样；极小的块会丢掉，斜率相同的相邻段按容差合并。`}
        />
      }
    >
      <LabStage>
        <div className="@container">
          <div className="mx-auto max-w-[26rem]">
            <NetPlane
              data={r.data}
              part={part}
              wrong={snap.step > 0 ? wrong : new Set()}
              label={`${r.data.name}，${depth} 层每层 ${width} 个神经元，${snap.step === 0 ? "还没训练" : `训练 ${snap.step} 步，分错 ${wrong.size} 个点`}，画面里 ${part.pieces.length} 块`}
            />
            <PlaneLegend depth={depth} />
          </div>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="数据" className="col-span-full">
          <Segmented aria-label="数据" size="sm" value={data} onValueChange={(v) => change({ data: v as DatasetId })} options={DATA_OPTIONS} />
        </ControlField>
        <SliderField label="层数" value={depth} onChange={(v) => change({ depth: Math.round(v) })} min={RANGE.depth.min} max={RANGE.depth.max} step={1} format={(v) => `${Math.round(v)} 层`} color={trace.fourth} />
        <SliderField label="每层神经元" value={width} onChange={(v) => change({ width: Math.round(v) })} min={RANGE.width.min} max={RANGE.width.max} step={1} format={(v) => `${Math.round(v)} 个`} color={trace.weights} />
        <ControlField label="训练" className="col-span-full">
          <Button size="sm" variant="secondary" onClick={onAction}>
            {action}
          </Button>
          <Button size="sm" variant="ghost" onClick={() => change({ seed: seed + 1 })}>
            换一个起点
          </Button>
        </ControlField>
      </LabControls>
      <LabReadouts>
        <Readout label="神经元" value={neurons} sub={`参数 ${paramCount(width, depth)} 个`} />
        <Readout label="块数" value={part.pieces.length} sub={snap.step === 0 ? "画面里" : `画面里，第 ${snap.step} 步`} />
        <Readout label="分错的点" value={snap.step === 0 ? "—" : `${wrong.size} / ${DATA.n}`} color={trace.error} sub={snap.step === 0 ? "还没训练" : `准确率 ${percent(1 - wrong.size / DATA.n, 1)}`} />
        <Readout label="训练" value={`${snap.step} / ${TRAIN.steps} 步`} sub={`起点 ${seed}`} />
      </LabReadouts>
      <LabNote tone={n.tone}>{n.text}</LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={resetAll} goals={goals} />
    </Lab>
  )
}
