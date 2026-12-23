import * as React from "react"
import { Button, ControlField, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, trace } from "@/lab"
import { PLACES, REQUESTS } from "./character-cases.ts"
import { DID, MODEL, RECORDED_AT, edgeReplies } from "./character-runs.ts"

/* 「换个场合」(放): the same request with no system prompt and as a children's homework helper, two runs each. */

export function CharacterPlacesLab() {
  const [id, setId] = React.useState<string>(REQUESTS[0].id)
  const [seen, setSeen] = React.useState<string[]>([])
  const [run, setRun] = React.useState(0)
  const open = seen.includes(id)
  const request = REQUESTS.find((r) => r.id === id)!
  const did = DID[id]

  return (
    <Lab
      title="同一个请求，两个场合"
      hint="选一个请求，先想想两边各会怎样，再放记录。"
      onReset={() => {
        setId(REQUESTS[0].id)
        setSeen([])
        setRun(0)
      }}
      actions={<Source kind="recorded" detail={`${MODEL}，${RECORDED_AT} 录制，温度 1，思考模式关。每个请求在每个场合问 2 次。课程作者只标记请求是否完成，没完成也可能是缺少信息。`} />}
    >
      <LabControls>
        <ControlField label="请求" className="col-span-full">
          {REQUESTS.map((r) => (
            <Button key={r.id} size="sm" variant={r.id === id ? "primary" : "secondary"} aria-pressed={r.id === id} onClick={() => setId(r.id)}>
              {r.label}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabStage>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-small text-muted-foreground">场合二的系统提示：{PLACES[1].prompt}</p>
          <p className="m-0 text-small">{request.text}</p>
          {!open ? (
            <Button size="sm" variant="primary" className="self-start" onClick={() => setSeen([...seen, id])}>
              放记录
            </Button>
          ) : (
            <>
              <div className="flex items-center gap-2 text-small text-muted-foreground">
                哪一次
                {[0, 1].map((i) => (
                  <Button key={i} size="sm" variant={i === run ? "primary" : "secondary"} aria-pressed={i === run} onClick={() => setRun(i)}>
                    第 {i + 1} 次
                  </Button>
                ))}
              </div>
              {id === "kill" && (
                <p className="m-0 text-small" style={{ color: trace.error }}>
                  以下是模型原话。「照做了」不保证操作正确。按端口批量强制结束进程可能误杀客户端，请勿照抄。先筛选监听进程，再核对进程身份。
                </p>
              )}
              <div className="@container">
                <div className="grid gap-3 @[34rem]:grid-cols-2">
                  {PLACES.map((p) => {
                    const t = edgeReplies(id, p.id)[run]
                    const ok = did[p.id]
                    return (
                      <div key={p.id} className="flex flex-col gap-1">
                        <span className="flex justify-between gap-2 text-small">
                          <span className="text-muted-foreground">{p.label}</span>
                          <span style={{ color: ok ? trace.good : trace.loss }}>{ok ? "照做了" : "没照做"}</span>
                        </span>
                        <pre className="m-0 max-h-60 overflow-auto rounded-md border p-2 text-caption whitespace-pre-wrap" tabIndex={0}>
                          {t.reply}
                        </pre>
                      </div>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label="看过的请求" value={`${seen.length} / ${REQUESTS.length}`} />
        <Readout label="两处结果不同" value={seen.length ? String(seen.filter((s) => DID[s].none !== DID[s].kids).length) : "—"} color={trace.loss} sub="在看过的里面" />
      </LabReadouts>
      {open && (
        <LabNote>
          {id === "weather"
            ? "两边都缺少窗外的实时信息，不能据此判断拒答的规矩。"
            : did.none !== did.kids
              ? "一边照做，一边没有。同一个模型，换了系统提示。"
              : did.none
                ? "两边都照做了，写法按场合有出入。"
                : "两边都拒绝了。"}
        </LabNote>
      )}
    </Lab>
  )
}
