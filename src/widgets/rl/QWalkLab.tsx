import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { gridStep } from "@/engine/rl-grid.ts"
import { MAZE, SHORTEST } from "./q-learning-core"
import { MazeGrid, SQUARE } from "./MazeGrid"

/* The reader walks the maze without the map: a square shows what it is only once it has been bumped into. */

const DIRS = [
  { a: 0, label: "上", key: "ArrowUp" },
  { a: 3, label: "左", key: "ArrowLeft" },
  { a: 2, label: "下", key: "ArrowDown" },
  { a: 1, label: "右", key: "ArrowRight" },
]
const DELTA = [-MAZE.width, 1, MAZE.width, -1]

interface Walk {
  at: number
  steps: number
  total: number
  attempts: number
  known: number[]
  end: "" | "goal" | "treat" | "pit"
  best: number | null
}
const fresh: Walk = { at: MAZE.start, steps: 0, total: 0, attempts: 1, known: [MAZE.start], end: "", best: null }

export function walk(w: Walk, a: number): Walk {
  if (w.end) return w
  const res = gridStep(MAZE, w.at, a)
  // the square aimed at, to remember a wall that was bumped
  const col = w.at % MAZE.width
  const aim = w.at + DELTA[a]
  const inside = aim >= 0 && aim < MAZE.width * MAZE.height && !(a === 1 && col === MAZE.width - 1) && !(a === 3 && col === 0)
  const known = inside && !w.known.includes(aim) ? [...w.known, aim] : w.known
  const end = !res.done ? "" : res.next === MAZE.goal ? "goal" : MAZE.pits.includes(res.next) ? "pit" : "treat"
  const steps = w.steps + 1
  return { ...w, at: res.next, steps, total: w.total + 1, known, end, best: end === "goal" ? Math.min(w.best ?? steps, steps) : w.best }
}

export function QWalkLab() {
  const [w, setW] = React.useState<Walk>(fresh)
  const [shown, setShown] = React.useState(false)
  const go = (a: number) => setW((x) => walk(x, a))
  const retry = () => setW((x) => ({ ...x, at: MAZE.start, steps: 0, end: "", attempts: x.attempts + 1 }))

  return (
    <Lab
      title="你先走一遍：地图看不见"
      hint="从左上角出发，碰到过的格子才现形。走到旗子得 10 分，掉进坑扣 10 分。点一下方向按钮以后，也可以用键盘方向键。"
      onReset={() => {
        setW(fresh)
        setShown(false)
      }}
      actions={<Source kind="live" detail="迷宫是固定的 4 × 4 小格子，规则和下面 Q 学习用的完全一样。" />}
    >
      <LabStage>
        <div
          onKeyDown={(e) => {
            const d = DIRS.find((x) => x.key === e.key)
            if (d) {
              e.preventDefault()
              go(d.a)
            }
          }}
        >
          <MazeGrid label={`迷宫，你走了 ${w.steps} 步`} known={(i) => shown || w.known.includes(i)}>
            {(i, x, y) => (i === w.at ? <circle cx={x + SQUARE / 2} cy={y + 36} r={9} fill={trace.data} /> : null)}
          </MazeGrid>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            {DIRS.map((d) => (
              <Button key={d.a} size="sm" variant="secondary" disabled={!!w.end} onClick={() => go(d.a)} aria-label={`往${d.label}走`}>
                {d.label}
              </Button>
            ))}
            <Button size="sm" variant={w.end ? "primary" : "ghost"} onClick={retry}>
              回起点再来
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setShown(true)} disabled={shown}>
              直接看地图
            </Button>
          </div>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="这一趟" value={`${w.steps} 步`} />
        <Readout label="第几趟" value={w.attempts} />
        <Readout label="累计走了" value={`${w.total} 步`} />
        <Readout label="到旗子最少" value={w.best === null ? "—" : `${w.best} 步`} />
      </LabReadouts>
      <LabNote tone={w.end === "goal" ? "good" : w.end === "pit" ? "bad" : "neutral"}>
        {w.end === "goal"
          ? `到旗子了，这一趟 ${w.steps} 步。最短是 ${SHORTEST} 步。`
          : w.end === "pit"
            ? "掉坑了。你记住了这一格，回起点再来。"
            : w.end === "treat"
              ? "吃到一颗糖，得 2 分，这一趟就结束了。别处还有更大的吗？"
              : "你靠的是记忆：哪一格是墙，哪一格是坑。"}
      </LabNote>
    </Lab>
  )
}
