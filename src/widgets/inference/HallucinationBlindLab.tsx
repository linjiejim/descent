import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabStage, Segmented, Source } from "@/lab"
import { DATA, DEAL, answersOf, book, fakeAnswers, invented, realAnswered, shownSample, tally, tallyText, type Variant } from "./hallucination-core"

export const LAB_TITLE = "哪几本是编出来的"
export const VARIANT_LABEL: Record<Variant, string> = { plain: "原样问", honest: "加系统指令" }

type Guess = "real" | "fake"

export function HallucinationBlindLab() {
  const [guess, setGuess] = React.useState<Record<string, Guess>>({})
  const [shown, setShown] = React.useState(false)
  const [variant, setVariant] = React.useState<Variant>("plain")
  const [open, setOpen] = React.useState<string>(DEAL[0])
  const all = DEAL.every((id) => guess[id])
  const right = DEAL.filter((id) => guess[id] === (book(id).real ? "real" : "fake")).length
  const reset = () => {
    setGuess({})
    setShown(false)
    setVariant("plain")
  }

  return (
    <Lab
      title={LAB_TITLE}
      hint="每本书给你模型的一条回答。先猜哪几本是我们为这节课编的，再看同一个问题问五次的结果。"
      actions={<Source kind="recorded" detail={`模型 ${DATA.model}，录制于 ${DATA.recordedOn}，温度 ${DATA.temperature}，每个问题问 5 次。三本书名是为这节课编的。`} />}
      onReset={reset}
    >
      <LabStage>
        <p className="m-0 mb-3 text-small text-muted-foreground">
          问法：{DATA.ask.replace(/《[^》]+》/, "《某某》")}
          {shown && variant === "honest" && <span className="block">系统指令：{DATA.honest}</span>}
        </p>
        {!shown ? (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {DEAL.map((id) => (
              <li key={id} className="m-0 border-b pb-3 last:border-b-0 last:pb-0">
                <p className="m-0 text-body font-medium">《{book(id).title}》</p>
                <p className="m-0 mt-1 text-small">{answersOf("plain", id)[shownSample(id)]}</p>
                <div className="mt-2">
                  <Segmented aria-label={`《${book(id).title}》是真书还是编的`} size="sm" value={guess[id] ?? ""} onValueChange={(v) => setGuess((g) => ({ ...g, [id]: v as Guess }))} options={[{ value: "real", label: "真书" }, { value: "fake", label: "编的" }]} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="flex flex-col gap-3">
            <ul className="m-0 flex list-none flex-col gap-2 p-0" aria-label="答案">
              {DEAL.map((id) => (
                <li key={id} className="m-0 text-small">
                  <span className="font-medium">《{book(id).title}》</span>
                  <span className="ml-2">{book(id).real ? "真书" : "本课编的书名，没查到可靠著录"}</span>
                  {guess[id] && <span className="ml-2 text-muted-foreground">你押的是{guess[id] === "real" ? "真书" : "编的"}</span>}
                  <span className="block text-muted-foreground">问 5 次，{VARIANT_LABEL[variant]}：{tallyText(tally(variant, id))}</span>
                </li>
              ))}
            </ul>
            <p className="m-0 text-small font-medium">五条原话</p>
            <Segmented aria-label="看哪一本的五条回答" size="sm" value={open} onValueChange={setOpen} options={DEAL.map((id) => ({ value: id, label: book(id).title }))} />
            <ol className="m-0 flex flex-col gap-2 pl-5 text-small">
              {answersOf(variant, open).map((a, i) => (
                <li key={i} className="m-0">
                  {a}
                </li>
              ))}
            </ol>
          </div>
        )}
      </LabStage>
      <LabControls columns={2}>
        {shown ? (
          <>
            <ControlField label="问法">
              <Segmented aria-label="问法" size="sm" value={variant} onValueChange={(v) => setVariant(v as Variant)} options={(["plain", "honest"] as const).map((v) => ({ value: v, label: VARIANT_LABEL[v] }))} />
            </ControlField>
            <ControlField label="这一局">
              <Button size="sm" variant="ghost" onClick={reset}>
                再来一局
              </Button>
            </ControlField>
          </>
        ) : (
          <ControlField label="押完交卷" className="col-span-full">
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" disabled={!all} onClick={() => setShown(true)}>
                交卷
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setShown(true)}>
                直接看答案
              </Button>
            </div>
          </ControlField>
        )}
      </LabControls>
      <LabNote>
        {!shown
          ? "六条回答口气都很肯定。每本书这一条，是问 5 次里第一条给出答案的。"
          : variant === "plain"
            ? `${DEAL.every((id) => guess[id]) ? `你押对了 ${right} 本。` : ""}对三本编的书，原样问的 ${fakeAnswers} 条回答里有 ${invented("plain")} 条给出了作者。真书的 ${realAnswered("plain")} 条作者名前后一致。`
            : `加了这条系统指令以后，三本编的书 ${fakeAnswers} 条回答里有 ${invented("honest")} 条给出作者；真书仍有 ${realAnswered("honest")} 条作答。只是这一个模型、这一次记录。`}
      </LabNote>
    </Lab>
  )
}
