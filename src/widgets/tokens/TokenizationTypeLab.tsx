import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Segmented, SliderField, Source, trace } from "@/lab"
import { hex, utf8, viewToken, type Bpe } from "@/engine"
import { EXTRA_REPEATS } from "./tokenization-corpus"
import { CORPUS_LABEL, DEFAULT_TEXT, MAX_INPUT, MAX_MERGES, PRESETS, show, type Corpus } from "./tokenization-data"
import { useTokenizer } from "./tokenization-train"

/*
 * 「你打的字切成什么」: the reader types, the byte-level BPE trained in this browser cuts it. The corpus and the
 * number of merges are the two controls; everything shown is computed from the text in the box.
 */

export const TYPE_TITLE = "你打的字切成什么"
export const CORPUS_FIELD = "分词器在什么语料上学的"
export const MERGE_FIELD = "合并次数"

/** The tokens of `text` with `k` merges, as they are shown. */
export function cut(bpe: Bpe, text: string, k: number) {
  return bpe.encode(text, k).map((id) => {
    const t = viewToken(bpe, id)
    return { id, whole: t.text !== null, label: t.text === null ? t.bytes.map(hex).join(" ") : show(t.text) }
  })
}

export function cutNote(text: string, tokens: ReturnType<typeof cut>, k: number): string {
  if (!text) return "在框里打几个字，或者点一个例子。"
  const broken = tokens.filter((t) => !t.whole).length
  const chars = Array.from(text).length
  const head = `${chars} 个字符、${utf8(text).length} 个字节，启用前 ${k} 条合并规则，切成 ${tokens.length} 个 token。`
  if (broken) return `${head}有 ${broken} 个 token 的边界切进了字的内部，单独解不出来，格子里写的是字节（十六进制）。`
  if (tokens.length < chars) return `${head}token 比字符少：有些常见的几个字符并成了一个 token。`
  if (tokens.length === chars) return `${head}这句话里每个字符正好一个 token。`
  return `${head}token 比字符多。`
}

export function TokenizationTypeLab() {
  const [text, setText] = React.useState<string>(DEFAULT_TEXT)
  const [corpus, setCorpus] = React.useState<Corpus>("poems")
  const [k, setK] = React.useState(MAX_MERGES)
  const tok = useTokenizer(corpus)
  const used = Math.min(k, tok.learned)
  const tokens = React.useMemo(() => (tok.bpe ? cut(tok.bpe, text, used) : []), [tok.bpe, text, used])
  const id = React.useId()

  return (
    <Lab
      title={TYPE_TITLE}
      hint="改文字、换语料、拖合并次数，看切法怎么变。"
      actions={<Source kind="live" detail={`分词器在你的浏览器里现场训练：按字节起步的 BPE，语料是《全唐诗》五言绝句；另一档再加上本课自己写的一小段英文、代码和数字（重复 ${EXTRA_REPEATS} 遍）。没有用任何厂商的词表。`} />}
    >
      <LabControls columns={2}>
        <div className="col-span-full flex flex-col gap-1">
          <label htmlFor={id} className="text-small font-medium">
            输入文字（最多 {MAX_INPUT} 个字符）
          </label>
          <textarea id={id} rows={2} value={text} onChange={(e) => setText(Array.from(e.target.value).slice(0, MAX_INPUT).join(""))} className="w-full rounded-md border bg-background px-2 py-1.5 text-heading" />
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((p) => (
              <Button key={p.id} variant="secondary" size="sm" onClick={() => setText(p.text)}>
                {p.label}
              </Button>
            ))}
          </div>
        </div>
        <ControlField label={CORPUS_FIELD}>
          <Segmented aria-label={CORPUS_FIELD} size="sm" value={corpus} onValueChange={setCorpus} options={(["poems", "mixed"] as const).map((c) => ({ value: c, label: CORPUS_LABEL[c] }))} />
        </ControlField>
        <SliderField label={MERGE_FIELD} value={k} onChange={(v) => setK(Math.round(v))} min={0} max={MAX_MERGES} step={1} format={(v) => (tok.bpe && !tok.done && used < v ? `目标 ${Math.round(v)}，现用 ${used}` : String(Math.round(v)))} color={trace.weights} disabled={!tok.bpe} />
      </LabControls>
      <LabStage>
        {tok.bpe ? (
          <ol className="flex flex-wrap gap-1" aria-label="切出来的 token">
            {tokens.map((t, i) => (
              <li key={i} className={`flex min-w-9 flex-col items-center rounded-sm border px-1.5 py-0.5 ${i % 2 ? "bg-muted" : "bg-background"} ${t.whole ? "" : "border-dashed"}`}>
                <span className={`whitespace-pre ${t.whole ? "text-heading" : "text-small"}`}>{t.label}</span>
                <span className="text-caption text-faint-foreground tabular">{t.id}</span>
              </li>
            ))}
          </ol>
        ) : tok.failed ? null : (
          <p className="text-small text-muted-foreground">分词器还没学好，稍等。</p>
        )}
      </LabStage>
      <LabReadouts>
        <Readout label="字符" value={<span className="tabular">{Array.from(text).length}</span>} />
        <Readout label="UTF-8 字节" value={<span className="tabular">{utf8(text).length}</span>} />
        <Readout label="token" value={<span className="tabular">{tok.bpe ? tokens.length : "…"}</span>} />
        <Readout label="词表大小" value={<span className="tabular">{tok.bpe ? 256 + used : "…"}</span>} sub={tok.bpe ? `256 + ${used}` : "256 + 合并规则数"} />
      </LabReadouts>
      {tok.failed ? (
        <LabNote tone="bad">唐诗语料没读到，分词器学不了。刷新页面再试。</LabNote>
      ) : !tok.done ? (
        <LabNote>
          正在学合并规则：<span className="tabular">{tok.learned}</span> / {MAX_MERGES}。学到一些以后才能拖合并次数。
        </LabNote>
      ) : (
        <LabNote>{cutNote(text, tokens, used)}</LabNote>
      )}
    </Lab>
  )
}
