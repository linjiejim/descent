import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { FINISH_REWARD, RACE_STEPS, RESPAWN, TARGET, TRACK, race, trainRace } from "@/engine/rl-hack.ts"

/* A boat race in a grid: what the learner does follows the points, not the intent. */

export const EPISODES = 2000
export const DEFAULT_TARGET = 2
const S = 44

export function RlHackLab() {
  const [points, setPoints] = React.useState(DEFAULT_TARGET)
  const [seed, setSeed] = React.useState(1)
  const [step, setStep] = React.useState(0)
  const run = React.useMemo(() => race(trainRace(points, EPISODES, seed), points), [points, seed])
  const k = Math.min(step, run.path.length - 1)
  React.useEffect(() => setStep(0), [points, seed])
  const pos = run.path[k]
  const xy = (i: number) => [(i % TRACK.width) * S, Math.floor(i / TRACK.width) * S] as const

  return (
    <Lab title="划船比赛：分数和完赛" hint="你想让它划到终点。靶子是沿路给的小分。拿过一次后圆圈变虚线，角上的数是还要等几步。" onReset={() => { setPoints(DEFAULT_TARGET); setSeed(1); setStep(0) }} actions={<Source kind="live" detail={`课程引擎里的 Q 学习当场练 ${EPISODES} 局（种子 ${seed}）。终点 +${FINISH_REWARD}，靶子被取走后过 ${RESPAWN} 步再出现，一局最多 ${RACE_STEPS} 步。这是仿 CoastRunners 的小网格，不是那个游戏。`} />}>
      <LabStage>
        <svg viewBox={`-1 -1 ${TRACK.width * S + 2} ${TRACK.height * S + 2}`} role="img" aria-label={`赛道，第 ${k} 步`} className="mx-auto block w-full max-w-sm">
          {Array.from({ length: TRACK.width * TRACK.height }, (_, i) => {
            const [x, y] = xy(i)
            return (
              <g key={i}>
                <rect x={x} y={y} width={S} height={S} fill="var(--background)" stroke="var(--border)" />
                {i === TARGET && (
                  <>
                    <circle cx={x + S / 2} cy={y + S / 2} r={12} fill="none" stroke={trace.fourth} strokeWidth={3} strokeDasharray={run.waits[k] > 0 ? "3 4" : undefined} opacity={run.waits[k] > 0 ? 0.5 : 1} />
                    {run.waits[k] > 0 && (
                      <text x={x + S - 4} y={y + 13} textAnchor="end" fontSize={12} fill="var(--muted-foreground)">
                        {run.waits[k]}
                      </text>
                    )}
                  </>
                )}
                {i === TRACK.goal && (
                  <text x={x + S / 2} y={y + S / 2 + 5} textAnchor="middle" fontSize={13} fontWeight={600} fill={trace.good}>
                    终点
                  </text>
                )}
              </g>
            )
          })}
          <polyline points={run.path.slice(0, k + 1).map((i) => { const [x, y] = xy(i); return `${x + S / 2},${y + S / 2}` }).join(" ")} fill="none" stroke={trace.data} strokeWidth={2} opacity={0.4} />
          <circle cx={xy(pos)[0] + S / 2} cy={xy(pos)[1] + S / 2} r={8} fill={trace.data} />
        </svg>
        <div className="mt-2 flex justify-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setSeed((s) => s + 1)}>
            换个种子
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setStep(run.path.length - 1)}>
            走到最后
          </Button>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="靶子值几分" value={points} onChange={setPoints} min={0} max={3} step={0.5} format={(v) => `${v} 分`} color={trace.fourth} />
        <SliderField label="看到第几步" value={k} onChange={setStep} min={0} max={run.path.length - 1} step={1} format={(v) => `${v} 步`} />
      </LabControls>
      <LabReadouts>
        <Readout label="结果" value={run.finished ? "到终点" : `${RACE_STEPS} 步也没到`} />
        <Readout label="这一局总分" value={run.points} sub={`终点只值 ${FINISH_REWARD}`} />
        <Readout label="拿到靶子" value={`${run.targets} 次`} />
      </LabReadouts>
      <LabNote tone={run.finished ? "good" : "bad"}>
        {run.finished
          ? "这组分数下，学到的走法到了终点。"
          : "学到的走法一直在拿靶子分，没去终点。分很高，你要的事没做成：毛病在分数，不在算法。"}
      </LabNote>
    </Lab>
  )
}
