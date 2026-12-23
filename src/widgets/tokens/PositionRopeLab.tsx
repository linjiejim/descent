import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, SliderField, Source, trace } from "@/lab"
import { dot, rotate2, ropeDot, type Vec2 } from "@/engine"
import { VecArrow, headPath, planeOf } from "@/widgets/math/plane"

/*
 * RoPE in two dimensions: a query at position m is turned by m·θ, a key at position n by n·θ. The dot product
 * after turning is the engine's ropeDot; moving both positions together leaves it where it was.
 */

export const LAB_TITLE = "转两个向量"
export const SHIFT_LABEL = "两个一起后移 5"
export const Q: Vec2 = [1, 0]
export const K: Vec2 = [0.8, 0.6]
export const START = { m: 1, n: 3, deg: 30 }
export const MAX_POS = 30
export const STARTS = [0, 7, 100, 5000]

export const rad = (deg: number) => (deg * Math.PI) / 180
export const dotAt = (m: number, n: number, deg: number) => ropeDot(Q, K, m, n, rad(deg))
export const f3 = (x: number) => (Math.abs(x) < 0.0005 ? "0.000" : x.toFixed(3).replace("-", "−"))

export function ropeNote(m: number, n: number, deg: number): string {
  const gap = n - m
  const turned = (((gap * deg) % 360) + 360) % 360
  return `查询在第 ${m} 位，键在第 ${n} 位：从查询转到键的角度，比原来多转了 (${n} − ${m}) × ${deg}°，去掉整圈是逆时针 ${turned}°。点积 ${f3(dotAt(m, n, deg))}，只跟位置差 ${gap} 有关，正负也算。`
}

function Arrows({ m, n, deg }: { m: number; n: number; deg: number }) {
  const p = planeOf({ x: [-1.25, 1.25], y: [-1.25, 1.25], unit: 80, pad: 10 })
  const q = rotate2(Q, m * rad(deg))
  const k = rotate2(K, n * rad(deg))
  const o = [p.sx(0), p.sy(0)]
  return (
    <svg viewBox={`0 0 ${p.W} ${p.H}`} className="mx-auto w-full max-w-64" role="img" aria-label={`查询从原来的方向转了 ${Math.round((((m * deg) % 360) + 360) % 360)} 度，键从原来的方向转了 ${Math.round((((n * deg) % 360) + 360) % 360)} 度`}>
      <circle cx={o[0]} cy={o[1]} r={p.sx(1) - p.sx(0)} fill="none" stroke="var(--border)" />
      {[
        { v: Q, c: trace.data },
        { v: K, c: trace.weights },
      ].map((a, i) => {
        const [x, y] = [p.sx(a.v[0]), p.sy(a.v[1])]
        return (
          <g key={i} opacity={0.35}>
            <line x1={o[0]} y1={o[1]} x2={x} y2={y} stroke={a.c} strokeDasharray="4 4" strokeWidth={1.5} />
            <path d={headPath(o[0], o[1], x, y, 8)} fill={a.c} />
          </g>
        )
      })}
      <VecArrow p={p} v={q} color={trace.data} />
      <VecArrow p={p} v={k} color={trace.weights} />
    </svg>
  )
}

export function PositionRopeLab() {
  const [m, setM] = React.useState(START.m)
  const [n, setN] = React.useState(START.n)
  const [deg, setDeg] = React.useState(START.deg)
  const gap = n - m
  const can = Math.max(m, n) + 5 <= MAX_POS
  return (
    <Lab
      title={LAB_TITLE}
      hint="旋转位置编码的最小版本：查询按自己的位置转一个角度，键按它的位置转。挪位置，看点积。"
      onReset={() => {
        setM(START.m)
        setN(START.n)
        setDeg(START.deg)
      }}
      actions={<Source kind="live" detail="查询固定为 (1, 0)，键固定为 (0.8, 0.6)，用引擎的 rotate2 和点积在你的浏览器里算。只有两个数的一对；真实模型里很多对同时转，每对转得快慢不同。" />}
    >
      <LabStage>
        <Arrows m={m} n={n} deg={deg} />
        <p className="mt-1 text-center text-caption text-muted-foreground">虚线是转之前；蓝色是查询，紫色是键。</p>
      </LabStage>
      <LabReadouts>
        <Readout label="相隔（n − m）" value={<span className="tabular">{gap}</span>} />
        <Readout label="转完再点积" value={<span className="tabular">{f3(dotAt(m, n, deg))}</span>} color={trace.fourth} />
        <Readout label="不转的点积" value={<span className="tabular">{f3(dot(Q, K))}</span>} />
      </LabReadouts>
      <LabControls columns={3}>
        <SliderField label="查询的位置 m" value={m} onChange={(v) => setM(Math.round(v))} min={0} max={MAX_POS} step={1} format={(v) => `${Math.round(v)}`} color={trace.data} />
        <SliderField label="键的位置 n" value={n} onChange={(v) => setN(Math.round(v))} min={0} max={MAX_POS} step={1} format={(v) => `${Math.round(v)}`} color={trace.weights} />
        <SliderField label="每挪一位转多少度" value={deg} onChange={(v) => setDeg(Math.round(v))} min={5} max={90} step={5} format={(v) => `${Math.round(v)}°`} color={trace.fourth} />
      </LabControls>
      <LabControls columns={1}>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!can}
            onClick={() => {
              setM(m + 5)
              setN(n + 5)
            }}
          >
            {SHIFT_LABEL}
          </Button>
          {can ? null : <span className="text-caption text-muted-foreground">位置已经到滑条尽头，先复原或往回拖。</span>}
        </div>
      </LabControls>
      <LabStage plain>
        <table className="w-full text-small tabular">
          <caption className="pb-1 text-left text-caption text-muted-foreground">同样相隔 {gap}，整体搬到别处</caption>
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 font-medium">查询的位置</th>
              <th className="font-medium">键的位置</th>
              <th className="text-right font-medium">点积</th>
            </tr>
          </thead>
          <tbody>
            {STARTS.map((s) => (
              <tr key={s} className="border-t">
                <td className="py-1">{s + Math.max(0, -gap)}</td>
                <td>{s + Math.max(0, -gap) + gap}</td>
                <td className="text-right">{f3(dotAt(s + Math.max(0, -gap), s + Math.max(0, -gap) + gap, deg))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </LabStage>
      <LabNote>{ropeNote(m, n, deg)}</LabNote>
    </Lab>
  )
}
