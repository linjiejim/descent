import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace, useWidth } from "@/lab"
import { pct0 } from "./noise-format"
import { DISC, P_STRONG, P_WEAK, N_GAME, ROUNDS, binomialPmf, guessAtLeast, round, ruleRight, ruleScore, type Round } from "./noise"

/*
 * 「谁更强，连判 20 局」: two models, one of them 1 percentage point stronger, sit the same 100 questions; the reader sees
 * the two scores and names the stronger, twenty times. Afterwards the rule 「挑分高的」 sits the same twenty rounds, and
 * the exact distribution of correct counts over many twenty-round games says how much one game can tell.
 */

export const DUEL_TITLE = "谁更强，连判 20 局"
export const PICK_LABEL = ["甲更强", "乙更强"] as const
export const SKIP_LABEL = "直接看答案"
export const NEXT_GAME_LABEL = "换一局"
const NAME = ["甲", "乙"] as const

const rounds = (game: number) => Array.from({ length: ROUNDS }, (_, i) => round(game, i))

function Dots({ all, picks }: { all: Round[]; picks: number[] }) {
  return (
    <ol className="m-0 flex list-none flex-wrap gap-1 p-0" aria-label="每一局的对错">
      {all.map((r, i) => {
        const p = picks[i]
        const state = p === undefined ? "还没判" : p === r.strongAt ? "判对" : "判错"
        return (
          <li
            key={i}
            className="flex size-6 items-center justify-center rounded-full border text-caption tabular"
            style={p === undefined ? undefined : { borderColor: p === r.strongAt ? trace.good : trace.error, color: p === r.strongAt ? trace.good : trace.error }}
            title={`第 ${i + 1} 局：${state}`}
          >
            {p === undefined ? i + 1 : p === r.strongAt ? "✓" : "✗"}
            <span className="sr-only">
              第 {i + 1} 局{state}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** The exact share of twenty-round games with k right: the rule, and coin-tossing. */
function Spread({ mine }: { mine: number }) {
  const [ref, width] = useWidth<HTMLDivElement>(560)
  const W = Math.max(280, width)
  const H = 170
  const L = 8
  const R = 8
  const top = 24
  const bottom = 26
  const rule = binomialPmf(ROUNDS, ruleRight(N_GAME))
  const coin = binomialPmf(ROUNDS, 0.5)
  const peak = Math.max(...rule, ...coin)
  const step = (W - L - R) / (ROUNDS + 1)
  const h = (v: number) => (v / peak) * (H - top - bottom)
  return (
    <div ref={ref}>
      <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block h-auto w-full" role="img" aria-label={`很多个 20 局里判对几局的分布。挑分高的平均判对 ${(ROUNDS * ruleRight(N_GAME)).toFixed(1)} 局，抛硬币 ${ROUNDS / 2} 局；你这一局判对 ${mine} 局`}>
        {rule.map((v, k) => (
          <g key={k}>
            <rect x={L + k * step + step * 0.12} y={H - bottom - h(coin[k])} width={step * 0.36} height={h(coin[k])} fill="var(--muted-foreground)" opacity={0.45} />
            <rect x={L + k * step + step * 0.52} y={H - bottom - h(v)} width={step * 0.36} height={h(v)} fill={trace.data} />
            {k % 5 === 0 && (
              <text x={L + k * step + step / 2} y={H - 8} textAnchor="middle" fontSize={12} fill="var(--muted-foreground)" className="tabular">
                {k}
              </text>
            )}
          </g>
        ))}
        <line x1={L} x2={W - R} y1={H - bottom} y2={H - bottom} stroke="var(--border)" />
        <path d={`M${L + mine * step + step / 2} ${top - 4}l-5 -9h10z`} fill={trace.third} />
        <text x={L + mine * step + step / 2 + (mine > 14 ? -9 : 9)} y={top - 6} textAnchor={mine > 14 ? "end" : "start"} fontSize={12} fill="var(--foreground)">
          你这一局
        </text>
      </svg>
    </div>
  )
}

export function NoiseDuelLab() {
  const [game, setGame] = React.useState(0)
  const [picks, setPicks] = React.useState<number[]>([])
  const [auto, setAuto] = React.useState(0)
  const all = React.useMemo(() => rounds(game), [game])
  const done = picks.length >= ROUNDS
  const now = all[Math.min(picks.length, ROUNDS - 1)]
  const last = picks.length ? all[picks.length - 1] : null
  const right = picks.filter((p, i) => p === all[i].strongAt).length
  const p = ruleRight(N_GAME)
  const restart = (g: number) => {
    setGame(g)
    setPicks([])
    setAuto(0)
  }
  const skip = () => {
    setAuto(ROUNDS - picks.length)
    setPicks(all.map((r, i) => picks[i] ?? r.autoPick))
  }
  return (
    <Lab
      title={DUEL_TITLE}
      hint="看两个模型的分数，点你认为更强的那个。20 局判完，和「挑分高的」比一比。"
      onReset={() => restart(0)}
      actions={
        <Source
          kind="live"
          detail={`设定出来的模拟：两个模型在一个很大的题库上真实正确率是 ${pct0(P_STRONG)} 和 ${pct0(P_WEAK)}，题库里有 ${pct0(DISC)} 的题只有一个答对。每局独立随机抽 ${N_GAME} 道给两个模型同答。哪个叫甲、哪个叫乙，每局随机。分数按带种子的伪随机数在你的浏览器里当场抽，「很多局」的分布按二项分布当场精确算。`}
        />
      }
    >
      <LabStage>
        {!done ? (
          <div className="flex flex-col items-center gap-3">
            <p className="m-0 text-small text-muted-foreground">
              第 {picks.length + 1} / {ROUNDS} 局：两个模型答同一批 {N_GAME} 道题
            </p>
            <div className="flex w-full justify-center gap-3">
              {NAME.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => setPicks((ps) => [...ps, i])}
                  className="flex min-w-32 flex-col items-center gap-1 rounded-lg border bg-background px-4 py-3 hover:bg-muted"
                >
                  <span className="text-small text-muted-foreground">模型{name}</span>
                  <span className="text-heading font-semibold tabular">{now.scores[i]} 分</span>
                  <span className="text-small">{PICK_LABEL[i]}</span>
                </button>
              ))}
            </div>
            {now.rule === null && <p className="m-0 text-caption text-muted-foreground">这一局同分，也得挑一个。</p>}
          </div>
        ) : (
          <Spread mine={right} />
        )}
        {last && (
          <p className="m-0 mt-2 text-center text-small" role="status">
            第 {picks.length} 局：实际是{NAME[last.strongAt]}更强，这一局{picks[picks.length - 1] === last.strongAt ? "判对了" : "判错了"}。
          </p>
        )}
        {done && (
          <p className="m-0 mt-1 text-caption text-muted-foreground">
            横着是 20 局里判对几局，柱高是占多少：<span style={{ color: trace.data }}>■</span> 挑分高的 <span className="text-muted-foreground">■</span> 抛硬币
          </p>
        )}
        <div className="mt-3">
          <Dots all={all} picks={picks} />
        </div>
      </LabStage>
      <LabControls>
        <div className="col-span-full flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={skip} disabled={done}>
            {SKIP_LABEL}
          </Button>
          <Button variant="secondary" size="sm" onClick={() => restart(game + 1)}>
            {NEXT_GAME_LABEL}
          </Button>
        </div>
      </LabControls>
      {done && (
        <LabReadouts>
          <Readout label="这一局判对" value={`${right} / ${ROUNDS}`} color={trace.third} sub={auto ? `其中 ${auto} 局是自动按分高填的，同分随机选一个` : "你自己判的"} />
          <Readout label="同样 20 局，挑分高的" value={`${ruleScore(all)} / ${ROUNDS}`} color={trace.data} sub="同分按平均算半局，可能和随机补答不同" />
          <Readout label="挑分高的，长远看每局判对" value={pct0(p)} color={trace.data} sub="按这个设定精确算" />
          <Readout label="只抛硬币，至少判对这么多的概率" value={pct0(guessAtLeast(right))} sub={`20 局里判对 ${right} 局以上的机会`} />
        </LabReadouts>
      )}
      <LabNote>
        {done
          ? `这一局你判对 ${right} 局。挑分高的在很多局里平均判对 ${(ROUNDS * p).toFixed(1)} 局，抛硬币平均 ${ROUNDS / 2} 局。只看 20 局通常很难分出高下，可以换几套题再比。`
          : "两个分数摆在眼前，实力只差 1 分。"}
      </LabNote>
    </Lab>
  )
}
