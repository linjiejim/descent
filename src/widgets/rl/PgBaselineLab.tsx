import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, ControlField, SliderField, Source, trace } from "@/lab"
import { LR, SEEDS, below, finals, mean } from "./policy-gradient-core"

/* The same algorithm on many seeds, with and without the baseline: where each one ends. */

const W = 320
const H = 120
const x = (v: number) => 30 + v * 280

function Row({ xs, y, color, label }: { xs: number[]; y: number; color: string; label: string }) {
  return (
    <g>
      <text x={0} y={y + 4} fontSize={11} fill="var(--muted-foreground)">
        {label}
      </text>
      {xs.map((v, i) => (
        <circle key={i} cx={x(v)} cy={y + ((i * 7) % 23) - 11} r={2.2} fill={color} opacity={0.55} />
      ))}
    </g>
  )
}

export function PgBaselineLab() {
  const [shots, setShots] = React.useState<"30" | "100">("100")
  const [lr, setLr] = React.useState(LR)
  const [data, setData] = React.useState<{ with: number[]; without: number[] } | null>(null)
  React.useEffect(() => {
    const id = setTimeout(() => setData({ with: finals(Number(shots), true, lr), without: finals(Number(shots), false, lr) }), 0)
    return () => clearTimeout(id)
  }, [shots, lr])

  return (
    <Lab title={`${SEEDS} 个种子：有基线和没基线`} hint="每个点是一个种子最后停下的旋钮，照它继续投，平均每球能得几分。越靠右越好。" onReset={() => { setShots("100"); setLr(LR) }} actions={<Source kind="live" detail={`${SEEDS} 个种子（1 到 ${SEEDS}），都从同一组旋钮出发，在浏览器里当场跑完；平均得分按手抖的分布数值积分。`} />}>
      <LabStage>
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="两排点：各种子最后的平均得分" className="mx-auto block w-full max-w-md">
          {[0, 0.5, 1].map((v) => (
            <g key={v}>
              <line x1={x(v)} x2={x(v)} y1={4} y2={102} stroke="var(--border)" strokeDasharray="3 3" />
              <text x={x(v)} y={115} textAnchor="middle" fontSize={11} fill="var(--muted-foreground)">
                {v} 分
              </text>
            </g>
          ))}
          {data && <Row xs={data.with} y={30} color={trace.weights} label="有" />}
          {data && <Row xs={data.without} y={76} color={trace.error} label="没有" />}
        </svg>
      </LabStage>
      <LabControls columns={2}>
        <ControlField label="投几球">
          <Segmented aria-label="投几球" size="sm" value={shots} onValueChange={setShots} options={[{ value: "30", label: "30 球" }, { value: "100", label: "100 球" }]} />
        </ControlField>
        <SliderField label="步子大小" value={lr} onChange={setLr} min={0.2} max={4} step={0.2} format={(v) => v.toFixed(1)} />
      </LabControls>
      <LabReadouts>
        <Readout label="有基线：平均" value={data ? mean(data.with).toFixed(2) : "…"} sub={data ? `不到 0.5 分的 ${below(data.with, 0.5)} 个` : undefined} color={trace.weights} />
        <Readout label="没基线：平均" value={data ? mean(data.without).toFixed(2) : "…"} sub={data ? `不到 0.5 分的 ${below(data.without, 0.5)} 个` : undefined} color={trace.error} />
      </LabReadouts>
      <LabNote>
        {lr <= 0.4 ? "步子很小：两种都走得慢。" : lr >= 3 ? "步子很大：旋钮容易一下子跳远，种子之间差得更开。" : "两种用的是同一批种子和同样的步子，第一球都只看不挪，只差减不减基线。"}
      </LabNote>
    </Lab>
  )
}
