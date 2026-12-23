import * as React from "react"
import { Button, Lab, LabNote, LabReadouts, LabStage, Plot, Readout, Source, trace } from "@/lab"
import { cumulative, emptyPlay, estimate, makeBandit, pull, runBandit, type Play } from "@/engine/rl-bandit.ts"
import { ARMS, PLAYERS, PULLS } from "./reward-core"

/*
 * The race: thirty pulls on five machines whose odds are hidden, then the same thirty for ε-greedy and UCB on the
 * same machines and the same luck.
 */

const series = (play: Play) => [[0, 0] as const, ...cumulative(play.rewards).map((v, i) => [i + 1, v] as const)]
const total = (play: Play) => play.rewards.reduce((a, b) => a + b, 0)

export function RewardBanditLab() {
  const [seed, setSeed] = React.useState(1)
  const env = React.useMemo(() => makeBandit(seed, ARMS, PULLS), [seed])
  const [play, setPlay] = React.useState<Play>(() => emptyPlay(ARMS))
  const [peek, setPeek] = React.useState(false)
  const done = peek || play.arms.length >= PULLS
  const rivals = React.useMemo(() => ({ eps: runBandit(env, PLAYERS.eps.policy, PULLS), ucb: runBandit(env, PLAYERS.ucb.policy, PULLS) }), [env])
  const best = env.p.indexOf(Math.max(...env.p))

  const choose = (arm: number) => setPlay((p) => (peek || p.arms.length >= PULLS ? p : pull(env, p, arm)))
  const again = (next: number) => {
    setSeed(next)
    setPlay(emptyPlay(ARMS))
    setPeek(false)
  }
  const last = play.arms.length - 1

  return (
    <Lab title="你和两个算法比拉杆" hint="五台机器，赢的概率各不相同，事先都不告诉你。一共拉 30 次。点一下机器以后，也可以按键盘 1 到 5。" onReset={() => again(1)} actions={<Source kind="live" detail="每台机器的概率和每次拉杆的输赢，由种子在浏览器里当场生成。同一台机器的第 n 次拉杆，结果对你和两个算法是一样的。" />}>
      <LabStage>
        <div
          onKeyDown={(e) => {
            const k = Number(e.key)
            if (k >= 1 && k <= ARMS) choose(k - 1)
          }}
        >
          <div className="grid grid-cols-5 gap-1.5">
            {env.p.map((p, a) => (
              <div key={a} className="min-w-0 text-center">
                <Button size="sm" variant="secondary" className="w-full px-1" disabled={done} onClick={() => choose(a)} aria-label={`拉 ${a + 1} 号机器`}>
                  {a + 1} 号
                </Button>
                <p className="m-0 mt-1 text-caption text-muted-foreground tabular">
                  {play.wins[a]} 赢 / {play.n[a]} 次
                </p>
                <p className="m-0 text-caption text-muted-foreground tabular">{play.n[a] ? `平均 ${estimate(play, a).toFixed(2)}` : "还没试"}</p>
                {done && (
                  <p className="m-0 text-caption font-medium tabular" style={a === best ? { color: trace.good } : undefined}>
                    真实 {Math.round(p * 100)}%
                  </p>
                )}
              </div>
            ))}
          </div>
          <p className="m-0 mt-2 text-caption text-muted-foreground" aria-live="polite">
            {last >= 0 ? `第 ${play.arms.length} 次拉了 ${play.arms[last] + 1} 号：${play.rewards[last] ? "赢，得 1 分" : "没赢"}` : "选一台开始。"}
          </p>
          <Plot
            height={140}
            ariaLabel={`累计得分：你现在 ${total(play)} 分`}
            x={{ min: 0, max: PULLS, label: "第几次" }}
            y={{ min: 0, max: PULLS, label: "累计得分" }}
            series={[
              { points: series(play), color: trace.data, label: "你" },
              ...(done
                ? [
                    { points: series(rivals.eps), color: trace.loss, label: "ε-贪心" },
                    { points: series(rivals.ucb), color: trace.weights, label: "UCB" },
                  ]
                : []),
            ]}
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => again(seed + 1)}>
            换一组机器
          </Button>
          <Button size="sm" variant="ghost" disabled={done} onClick={() => setPeek(true)}>
            直接看答案
          </Button>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="你的得分" value={total(play)} sub={`拉了 ${play.arms.length} / ${PULLS} 次`} color={trace.data} />
        <Readout label="ε-贪心" value={done ? total(rivals.eps) : "—"} sub="拉完才显示" color={trace.loss} />
        <Readout label="UCB" value={done ? total(rivals.ucb) : "—"} sub="拉完才显示" color={trace.weights} />
      </LabReadouts>
      <LabNote>
        {!done
          ? "你看得到的只有每台的战绩。战绩好的那台，是真的好，还是运气好？"
          : `这一组里 ${best + 1} 号最好（${Math.round(env.p[best] * 100)}%）。${play.arms.length ? `你有 ${play.n[best]} 次拉在它上面，ε-贪心 ${rivals.eps.n[best]} 次，UCB ${rivals.ucb.n[best]} 次。` : ""}只拉 30 次，一局的高低很大一部分是运气，下面看很多局的平均。`}
      </LabNote>
    </Lab>
  )
}
