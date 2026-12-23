import * as React from "react"
import { Button, Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace, type Goal } from "@/lab"
import { ACTIONS } from "@/engine/rl-grid.ts"
import { DEFAULTS, EPISODES, MAZE, SHORTEST, after, isShortest } from "./q-learning-core"
import { MazeGrid, SQUARE } from "./MazeGrid"

/* Q-learning from nothing on the same maze: scrub the episodes and watch the values spread back from the flag. */

export const CHALLENGE_ID = "rl/q-learning:shortest"
const ARROWS = ["↑", "→", "↓", "←"]

export function QTrainLab() {
  const [s, setS] = React.useState(DEFAULTS)
  const [episodes, setEpisodes] = React.useState(EPISODES)
  const [seed, setSeed] = React.useState(1)
  const [picked, setPicked] = React.useState(MAZE.start)
  const run = React.useMemo(() => after(s, episodes, seed), [s, episodes, seed])
  const full = React.useMemo(() => after(s, EPISODES, seed).path, [s, seed])
  const early = React.useMemo(() => after(s, 100, seed).path, [s, seed])
  const reset = () => {
    setS(DEFAULTS)
    setEpisodes(EPISODES)
    setSeed(1)
    setPicked(MAZE.start)
  }
  const set = (k: keyof typeof DEFAULTS) => (v: number) => setS((x) => ({ ...x, [k]: v }))
  const terminal = (i: number) => i === MAZE.goal || MAZE.pits.includes(i) || MAZE.treats.includes(i)
  const reached = run.history.filter((h) => h.reachedGoal).length
  const where = run.path.path[run.path.path.length - 1]
  const toTreat = MAZE.treats.includes(where)
  const goals: Goal[] = [
    { id: "shortest", text: `种子 ${seed}：练满 ${EPISODES} 局，照表走出 ${SHORTEST} 步到旗子`, met: isShortest(full), status: isShortest(full) ? "做到了" : "还没有", hint: "看照表走到了哪里。如果停在糖上，想想它有没有见过旗子。" },
    { id: "fast", text: `练 100 局就做到同样的事`, met: isShortest(early), status: isShortest(early) ? "做到了" : "还没有", hint: "让它多走些没走过的格子，再让新分数快一点往回传。" },
  ]

  return (
    <Lab title="Q 表从零学起" hint="拖「练了几局」看分数怎么从终点往回传。点一个格子看它四个动作的 Q 值。" onReset={reset} actions={<Source kind="live" detail={`课程引擎里的表格 Q 学习在浏览器里当场跑，随机数用种子 ${seed}。一局最多 100 步。每步不给分，旗子 +10，糖 +2，坑 −10。`} />}>
      <LabStage>
        <MazeGrid
          label={`Q 表，练了 ${episodes} 局`}
          fill={(i) => {
            if (terminal(i) || MAZE.walls.includes(i)) return null
            const v = Math.max(...run.q[i])
            return v === 0 ? null : { color: v > 0 ? trace.good : trace.error, opacity: Math.min(0.55, Math.abs(v) / 14) }
          }}
        >
          {(i, x, y) => {
            if (terminal(i) || MAZE.walls.includes(i)) return null
            const v = Math.max(...run.q[i])
            const a = run.q[i].indexOf(v)
            const touched = run.q[i].some((q) => q !== 0)
            return (
              <g onClick={() => setPicked(i)} style={{ cursor: "pointer" }}>
                <rect x={x} y={y} width={SQUARE} height={SQUARE} fill="transparent" stroke={i === picked ? "var(--foreground)" : "none"} strokeWidth={2} />
                {i === MAZE.start && (
                  <text x={x + 5} y={y + 13} fontSize={10} fill="var(--muted-foreground)">
                    起
                  </text>
                )}
                <text x={x + SQUARE / 2} y={y + 28} textAnchor="middle" fontSize={16} fill="var(--foreground)">
                  {touched && v !== 0 ? ARROWS[a] : "·"}
                </text>
                <text x={x + SQUARE / 2} y={y + 46} textAnchor="middle" fontSize={11} className="tabular" fill="var(--muted-foreground)">
                  {v.toFixed(1)}
                </text>
              </g>
            )
          }}
        </MazeGrid>
        <p className="m-0 mt-2 text-center text-caption text-muted-foreground tabular">
          {MAZE.walls.includes(picked) || terminal(picked) ? "" : `第 ${Math.floor(picked / MAZE.width) + 1} 行第 ${(picked % MAZE.width) + 1} 列：${ACTIONS.map((n, a) => `${n} ${run.q[picked][a].toFixed(2)}`).join("，")}`}
        </p>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="练了几局" value={episodes} onChange={setEpisodes} min={0} max={EPISODES} step={1} format={(v) => `${v} 局`} />
        <SliderField label="学习率 α" value={s.alpha} onChange={set("alpha")} min={0.05} max={1} step={0.05} format={(v) => v.toFixed(2)} />
        <SliderField label="折扣 γ" value={s.gamma} onChange={set("gamma")} min={0.5} max={1} step={0.01} format={(v) => v.toFixed(2)} />
        <SliderField label="探索率 ε" value={s.epsilon} onChange={set("epsilon")} min={0} max={1} step={0.05} format={(v) => v.toFixed(2)} />
        <div className="col-span-full">
          <Button size="sm" variant="secondary" onClick={() => setSeed((x) => x + 1)}>
            换个种子
          </Button>
        </div>
      </LabControls>
      <LabReadouts>
        <Readout label="照表走" value={run.path.reachedGoal ? `${run.path.path.length - 1} 步到旗子` : toTreat ? `${run.path.path.length - 1} 步到糖` : "没到终点"} sub="不探索，每格走分最高的方向" />
        <Readout label="训练里到过旗子" value={`${reached} 局`} />
        <Readout label="起点最高的 Q" value={Math.max(...run.q[MAZE.start]).toFixed(2)} />
      </LabReadouts>
      <LabNote tone={isShortest(run.path) ? "good" : toTreat ? "warn" : "neutral"}>
        {episodes === 0
          ? "还没练过：所有格子的所有动作都是 0。"
          : isShortest(run.path)
            ? `照表走 ${SHORTEST} 步到旗子。起点的分 ${Math.max(...run.q[MAZE.start]).toFixed(2)}，是从旗子那头一格一格传过来的。`
            : toTreat
              ? "照表走会去吃糖。要么旗子的分还没传到起点，要么折扣太小，远处的 10 分打完折还不如近处的 2 分。"
              : Math.max(...run.q[MAZE.start]) > 0
                ? "起点已经有分，照表走还是没到终点：看看沿路有没有几个方向并列最高。折扣等于 1 时，绕路不扣分，容易来回打转。"
                : "照表走还到不了终点：分数还没传到起点。"}
      </LabNote>
      <Challenge id={CHALLENGE_ID} onRestart={reset} goals={goals} />
    </Lab>
  )
}
