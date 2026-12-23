import * as React from "react"
import { cn } from "jim-learn/kit/lib"
import { Button, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { BATCHES, matches, matrix, model, round } from "./clip-model"
import { caption, coverage } from "./shapes-set"
import { Picture } from "./Picture"

/* multimodal/clip: match six pictures to six captions, then see the same job done by two small encoders. */

const LETTER = ["甲", "乙", "丙", "丁", "戊", "己"]
const share = (v: number) => `${Math.round(v * 1000) / 10}%`
const EMPTY: (number | null)[] = [null, null, null, null, null, null]

export function ClipLab() {
  const [n, setN] = React.useState(0)
  const [batch, setBatch] = React.useState(32)
  const [guess, setGuess] = React.useState(EMPTY)
  const [open, setOpen] = React.useState(false)
  const { pictures, captions } = React.useMemo(() => round(n), [n])
  const m = React.useMemo(() => (open ? matrix(pictures, captions, batch) : null), [open, pictures, captions, batch])
  const truth = matches(pictures, captions)
  const mine = guess.filter((g, i) => g === truth[i]).length
  const its = m ? m.pick.filter((g, i) => g === truth[i]).length : 0
  const next = () => {
    setN((v) => v + 1)
    setGuess(EMPTY)
    setOpen(false)
  }
  return (
    <Lab
      title="给图配文字"
      actions={<Source kind="live" detail="图和文字两个小编码器，只用「认出哪句配哪图」训练，脚本 scripts/data/multimodal/clip-train.py（种子 1，各训 2500 步）；浏览器和离线评测都用 8 位像素。相似度和双向损失在浏览器里现算。" />}
      onReset={() => {
        setN(0)
        setBatch(32)
        setGuess(EMPTY)
        setOpen(false)
      }}
    >
      <LabStage>
        <p className="mb-2 text-small text-muted-foreground">先给每张图选一句话。6 句是：{captions.map((c, i) => `${LETTER[i]} ${c}`).join("，")}。</p>
        <div className="@container">
          <ol className="grid grid-cols-2 gap-3 @[30rem]:grid-cols-3">
            {pictures.map((s, i) => (
              <li key={`${n}-${i}`} data-card={i} className="flex flex-col gap-1.5">
                <div className="mx-auto w-full max-w-28">
                  <Picture cov={coverage(s)} color={s.color} label={`第 ${i + 1} 张图：${caption(s)}`} />
                </div>
                <div role="group" aria-label={`第 ${i + 1} 张图配哪一句`} className="grid grid-cols-6 gap-0.5">
                  {captions.map((c, j) => (
                    <Button key={j} size="sm" className="min-w-0 px-0" variant={guess[i] === j ? "primary" : "secondary"} aria-pressed={guess[i] === j} aria-label={c} disabled={open} onClick={() => setGuess((g) => g.map((v, k) => (k === i ? j : v)))}>
                      {LETTER[j]}
                    </Button>
                  ))}
                </div>
                {open && m && (
                  <p className={cn("text-small", m.pick[i] === truth[i] ? "text-muted-foreground" : "font-medium text-foreground")}>
                    模型选 {LETTER[m.pick[i]]}，{m.pick[i] === truth[i] ? "对" : "错"}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </div>
        {m && (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-small" data-matrix>
              <caption className="mb-1 text-left text-caption text-muted-foreground">每行一张图，每列一句话。数字是余弦相似度，底色越深，这行选它的概率越高。框线标出正确配对。</caption>
              <thead>
                <tr>
                  <th scope="col" className="font-normal text-muted-foreground">
                    图
                  </th>
                  {captions.map((c, j) => (
                    <th key={j} scope="col" title={c} className="font-medium">
                      {LETTER[j]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {m.cos.map((row, i) => (
                  <tr key={i}>
                    <th scope="row" className="font-normal text-muted-foreground">
                      {i + 1}
                    </th>
                    {row.map((v, j) => (
                      <td key={j} className={cn("tabular relative p-1 text-center", j === truth[i] && "ring-1 ring-ring ring-inset")}>
                        <span aria-hidden className="absolute inset-0.5" style={{ background: trace.data, opacity: 0.4 * m.p[i][j] }} />
                        <span className="relative">{v.toFixed(2)}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </LabStage>
      <LabReadouts>
        <Readout label="你配对了" value={open && guess.some((g) => g !== null) ? `${mine} / 6` : "—"} />
        <Readout label="模型配对了" value={open ? `${its} / 6` : "—"} />
        <Readout label="这一批的双向平均损失" value={m ? m.loss.toFixed(2) : "—"} sub={`等概率猜是 ${Math.log(captions.length).toFixed(2)}`} />
        <Readout label="1000 张新图、48 句里选一" value={share(model(batch).test)} />
      </LabReadouts>
      <LabControls>
        <div role="group" aria-label="用哪个模型" className="flex flex-wrap items-center gap-1.5">
          <span className="text-small text-muted-foreground">训练时一批</span>
          {BATCHES.map((b) => (
            <Button key={b} size="sm" variant={batch === b ? "primary" : "secondary"} aria-pressed={batch === b} onClick={() => setBatch(b)}>
              {b} 对
            </Button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={open || guess.some((g) => g === null)} onClick={() => setOpen(true)}>
            揭晓
          </Button>
          <Button size="sm" variant="secondary" disabled={open} onClick={() => setOpen(true)}>
            直接看答案
          </Button>
          <Button size="sm" variant="secondary" onClick={next}>
            换一局
          </Button>
        </div>
      </LabControls>
      <LabNote>
        {open
          ? `这一局模型配对了 ${its} 个。换一个「训练时一批几对」的模型，看同一局的矩阵。`
          : "有一张是基准图。和它比，其余五张的描述各只改了颜色、形状或个数中的一项。六张都选好才能揭晓。"}
      </LabNote>
    </Lab>
  )
}
