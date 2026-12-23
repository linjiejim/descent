import * as React from "react"
import { Lab, LabControls, LabNote, LabReadouts, LabStage, Plot, Readout, SliderField, Source, trace } from "@/lab"
import { EPS, LONG, PULLS, SEEDS, averageEps, averageOf } from "./reward-core"

/* The same three players, averaged over many groups of machines: what one game cannot show. */

const points = (v: number[]) => v.map((y, i) => [i + 1, y / (i + 1)] as const)

export function RewardAverageLab() {
  const [eps, setEps] = React.useState(EPS)
  // hundreds of games a player: computed after the page is up, not during the first render
  const [data, setData] = React.useState<{ greedy: number[]; ucb: number[]; eps: number[] } | null>(null)
  React.useEffect(() => {
    const id = setTimeout(() => setData({ greedy: averageOf("greedy"), ucb: averageOf("ucb"), eps: averageEps(eps) }), 0)
    return () => clearTimeout(id)
  }, [eps])

  const at = (v: number[] | undefined, n: number) => (v ? v[n - 1].toFixed(1) : "…")
  return (
    <Lab title={`${SEEDS} 组机器的平均`} hint="拖 ε：每次有多大的概率不看战绩、随便拉一台。" onReset={() => setEps(EPS)} actions={<Source kind="live" detail={`${SEEDS} 组机器（种子 1 到 ${SEEDS}），每组 ${LONG} 次拉杆，在浏览器里当场跑完再平均。`} />}>
      <LabStage>
        <Plot
          height={170}
          ariaLabel="三种玩法到第几次为止平均每次得几分"
          x={{ min: 1, max: LONG, label: "第几次" }}
          y={{ min: 0.4, max: 0.8, label: "到这时平均每次得分" }}
          lines={[{ x: PULLS, label: "30 次" }]}
          series={
            data
              ? [
                  { points: points(data.greedy), color: trace.data, label: "纯贪心" },
                  { points: points(data.eps), color: trace.loss, label: `ε = ${eps.toFixed(2)}` },
                  { points: points(data.ucb), color: trace.weights, label: "UCB" },
                ]
              : []
          }
        />
      </LabStage>
      <LabControls>
        <SliderField label="探索率 ε" value={eps} onChange={setEps} min={0} max={1} step={0.05} format={(v) => v.toFixed(2)} color={trace.loss} />
      </LabControls>
      <LabReadouts>
        <Readout label="纯贪心" value={at(data?.greedy, PULLS)} sub={`30 次总分；${LONG} 次 ${at(data?.greedy, LONG)}`} color={trace.data} />
        <Readout label={`ε = ${eps.toFixed(2)}`} value={at(data?.eps, PULLS)} sub={`30 次总分；${LONG} 次 ${at(data?.eps, LONG)}`} color={trace.loss} />
        <Readout label="UCB" value={at(data?.ucb, PULLS)} sub={`30 次总分；${LONG} 次 ${at(data?.ucb, LONG)}`} color={trace.weights} />
      </LabReadouts>
      <LabNote>
        {eps === 0
          ? "ε = 0 就是纯贪心：两条线重合或几乎重合。"
          : eps >= 0.5
            ? "大半时候都在乱拉：战绩记下了，却很少用。比一比 200 次的总分。"
            : "开头试别的机器要付出代价；次数多了，找到好机器的好处才显出来。"}
      </LabNote>
    </Lab>
  )
}
