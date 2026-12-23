import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { HOOP, RANGE, SIGMA, expectedScore, heightAt, noise, reinforce, throwShot, type Knobs, type Shot } from "@/engine/rl-pg.ts"
import { LR, SHOTS, START } from "./policy-gradient-core"

/* The reader turns two knobs and throws; then REINFORCE turns the same two, against the same noise. */

const W = 320
const H = 190
const X = (m: number) => 20 + m * 62
const Y = (m: number) => 150 - m * 55

export function path(k: Knobs, to = 4.6): string {
  let d = ""
  for (let i = 0; i <= 40; i++) {
    const x = (to * i) / 40
    const y = heightAt(k, x)
    if (y < -0.6) break
    d += `${d ? "L" : "M"}${X(x).toFixed(1)} ${Y(Math.min(y, 2.6)).toFixed(1)}`
  }
  return d
}

const sum = (s: Shot[]) => s.reduce((a, x) => a + x.reward, 0)
const hits = (s: Shot[]) => s.filter((x) => x.hit).length

export function PgThrowLab() {
  const [seed, setSeed] = React.useState(1)
  const [knobs, setKnobs] = React.useState<Knobs>(START)
  const [shots, setShots] = React.useState<Shot[]>([])
  const [peek, setPeek] = React.useState(false)
  const z = React.useMemo(() => noise(seed, SHOTS), [seed])
  const algo = React.useMemo(() => reinforce(START, seed, SHOTS, LR, true), [seed])
  const done = peek || shots.length >= SHOTS
  const last = shots[shots.length - 1]
  // where the two knobs point: the direction is the angle, the length the speed; not the path the ball will take
  const turn = (knobs.angle * Math.PI) / 180
  const aim = { x: Math.cos(turn) * knobs.speed * 0.12, y: Math.sin(turn) * knobs.speed * 0.12 }
  const throwOne = () => setShots((s) => (s.length >= SHOTS ? s : [...s, throwShot(knobs, z[s.length])]))
  const again = (next: number) => {
    setSeed(next)
    setShots([])
    setKnobs(START)
    setPeek(false)
  }

  return (
    <Lab title="你拧两个旋钮，算法也拧这两个" hint="定好出手角度和速度，投一球。每一球都会带一点手抖。一共 30 球。" onReset={() => again(1)} actions={<Source kind="live" detail={`轨迹按不计空气阻力的抛体公式当场算；手抖是种子 ${seed} 的正态噪声（角度 ±${SIGMA.angle}°、速度 ±${SIGMA.speed} 米/秒为一个标准差）。你和算法的第 n 球用同一份手抖。`} />}>
      <LabStage>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={last ? `第 ${shots.length} 球，得分 ${last.reward.toFixed(2)}` : "篮圈和出手点"} className="mx-auto block w-full max-w-md">
          <line x1={0} x2={W} y1={Y(-0.6)} y2={Y(-0.6)} stroke="var(--border)" />
          <circle cx={X(0)} cy={Y(0)} r={3} fill={trace.data} />
          {!done && <line x1={X(0)} y1={Y(0)} x2={X(aim.x)} y2={Y(aim.y)} stroke={trace.data} strokeWidth={3} strokeLinecap="round" />}
          <line x1={X(HOOP.x)} x2={X(HOOP.x)} y1={Y(HOOP.y - 0.2)} y2={Y(HOOP.y + 0.2)} stroke={trace.good} strokeWidth={4} />
          <text x={X(HOOP.x)} y={Y(HOOP.y + 0.2) - 6} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
            篮圈
          </text>
          {shots.slice(-6, -1).map((s, i) => (
            <path key={shots.length - i} d={path(s.shot)} fill="none" stroke="var(--faint-foreground)" strokeWidth={1} />
          ))}
          {last && <path d={path(last.shot)} fill="none" stroke={last.hit ? trace.good : trace.data} strokeWidth={2} />}
          {done && <path d={path(algo.final)} fill="none" stroke={trace.weights} strokeWidth={2} strokeDasharray="5 4" />}
        </svg>
        <div className="mt-2 flex flex-wrap justify-center gap-2">
          <Button size="sm" variant="primary" disabled={done} onClick={throwOne}>
            投一球
          </Button>
          <Button size="sm" variant="ghost" disabled={done} onClick={() => setPeek(true)}>
            直接看算法
          </Button>
          <Button size="sm" variant="secondary" onClick={() => again(seed + 1)}>
            换一局
          </Button>
        </div>
      </LabStage>
      <LabControls columns={2}>
        <SliderField label="出手角度" value={knobs.angle} onChange={(angle) => setKnobs((k) => ({ ...k, angle }))} min={RANGE.angle[0]} max={RANGE.angle[1]} step={0.5} format={(v) => `${v.toFixed(1)}°`} disabled={done} />
        <SliderField label="出手速度" value={knobs.speed} onChange={(speed) => setKnobs((k) => ({ ...k, speed }))} min={RANGE.speed[0]} max={RANGE.speed[1]} step={0.05} format={(v) => `${v.toFixed(2)} 米/秒`} disabled={done} />
      </LabControls>
      <LabReadouts>
        <Readout label="这一球得分" value={last ? last.reward.toFixed(2) : "—"} sub="正中圈心是 1" />
        <Readout label="你的总分" value={sum(shots).toFixed(1)} sub={`${shots.length} / ${SHOTS} 球，进 ${hits(shots)} 个`} color={trace.data} />
        <Readout label="算法总分" value={done ? sum(algo.shots).toFixed(1) : "—"} sub={done ? `进 ${hits(algo.shots)} 个` : "投完才显示"} color={trace.weights} />
      </LabReadouts>
      <LabNote>
        {!done
          ? "手里伸出的短线是你定的角度，线越长，出手越快。算法从同一组起始旋钮出发，每投一球，按这球得分比平时高多少，挪一下旋钮。"
          : `算法停在 ${algo.final.angle.toFixed(1)}°、${algo.final.speed.toFixed(2)} 米/秒（虚线），照这组旋钮继续投，平均每球约 ${expectedScore(algo.final).toFixed(2)} 分；你现在的旋钮是 ${expectedScore(knobs).toFixed(2)} 分。一局的高低有手抖的运气。`}
      </LabNote>
    </Lab>
  )
}
