import * as React from "react"
import { Button, Challenge, Lab, LabControls, LabNote, LabReadouts, LabStage, Readout, Source, ControlField, trace, type Goal } from "@/lab"
import { DecisionMap, LossChart } from "./DebugCharts"
import { fLoss, fPct } from "./debug-format"
import { CAUSES, CASES, CHANCE, DISTINCTION, SIGNATURE, accuracy, caseById, caseTell, deadNeurons, probGrid, DATA, summarize, type Case, type Cause, type Run } from "./debugging"
import { useTrainedRun } from "./use-run"

/*
 * 「五份病历」(诊): five training runs the reader has only the curves of. Pick one, look at the two loss curves and the
 * map, name the cause; a wrong name gets what that cause looks like and what is different about this run; a right one
 * shows the setting, and "改这一处" trains the one change that cures it, next to the old curves. Every run is trained
 * here, live, in slices (use-run.ts); the setup is hidden until the diagnosis is right.
 */

export const CHALLENGE_ID = "training/debugging:cases"
export const MAP_N = 40
/** A cure counts when the validation loss at its last step is under this. */
export const CURE_BAR = 0.1

const GUESS_ORDER = CAUSES

/** What the note says after a guess. Exported for the tests. */
export function guessNote(c: Case, guess: Cause, run: Run): { tone: "good" | "warn"; text: string } {
  if (guess === c.cause) return { tone: "good", text: `诊对了。${SIGNATURE[c.cause]} 这份病历的读数：${caseTell(c.id, run)}` }
  return { tone: "warn", text: `不像「${CAUSES.find((x) => x.id === guess)!.label}」。${SIGNATURE[guess]} 这份病历的读数是：${caseTell(c.id, run)} ${DISTINCTION[c.cause][guess]}` }
}

export function setupText(c: Case): string {
  const s = c.setup
  const bits = [`学习率 ${s.lr}`, `每个隐藏层 ${s.width} 个神经元`, `${s.steps} 步`, `${s.trainN ?? 400} 个训练点`]
  if (s.shuffled) bits.push("训练标签被打乱")
  return bits.join("，")
}

export function CaseLab() {
  const [caseId, setCaseId] = React.useState(CASES[0].id)
  const [guess, setGuess] = React.useState<Cause | null>(null)
  const [cured, setCured] = React.useState(false)
  const [right, setRight] = React.useState<Record<string, boolean>>({})
  const [curedOk, setCuredOk] = React.useState<Record<string, boolean>>({})
  const sick = useTrainedRun()
  const cure = useTrainedRun()
  const c = caseById(caseId)

  React.useEffect(() => {
    sick.start(c.setup)
    cure.clear()
    setGuess(null)
    setCured(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId])

  const run = sick.run
  const done = !!run?.done
  const solved = guess === c.cause
  const after = cured ? cure.run : null
  const afterDone = !!after?.done
  const afterVal = afterDone ? after!.val[after!.val.length - 1] : null

  // a diagnosis counts once, and a cure once it is trained and good
  React.useEffect(() => {
    if (solved) setRight((r) => (r[caseId] ? r : { ...r, [caseId]: true }))
  }, [solved, caseId])
  React.useEffect(() => {
    if (afterVal !== null && afterVal < CURE_BAR) setCuredOk((r) => (r[caseId] ? r : { ...r, [caseId]: true }))
  }, [afterVal, caseId])

  const grid = React.useMemo(() => {
    const shown = afterDone ? after! : done ? run! : null
    return shown ? probGrid(shown.net, MAP_N) : null
  }, [done, afterDone, run, after])

  // once the cure is trained the readouts follow the cured network (the chart draws both: grey is before)
  const shown = afterDone ? after! : run
  const s = shown && shown.train.length > 0 ? summarize(shown) : null
  const last = shown ? shown.train[shown.train.length - 1] : null
  const lastVal = shown && shown.val.length ? shown.val[shown.val.length - 1] : null
  const dead = shown?.done ? deadNeurons(shown.net, DATA.train.points.slice(0, shown.setup.trainN)) : null
  const tag = afterDone ? "（改后）" : ""
  const before = run && run.val.length ? { train: run.train[run.train.length - 1], val: run.val[run.val.length - 1] } : null

  const goals: Goal[] = CASES.map((k) => ({
    id: k.id,
    text: `${k.label}：诊对，并且改一处之后验证损失降到 ${fLoss(CURE_BAR)} 以下`,
    met: !!right[k.id] && !!curedOk[k.id],
    status: right[k.id] ? (curedOk[k.id] ? "诊对了，改好了" : "诊对了，还没改") : "还没诊对",
  }))

  const note = guess ? guessNote(c, guess, run!) : null

  return (
    <Lab title="五份病历" hint="看两条损失曲线、下面的读数和右边的分界图，给每一份病历下诊断。" onReset={() => { setCaseId(CASES[0].id); setRight({}); setCuredOk({}) }} actions={<Source kind="live" detail="五份病历都由课程引擎在你的浏览器里当场训练：同一份 600 个点的双螺旋（在前 400 个点里取训练点，后 200 个用来检查验证损失和准确率），小网络是 2 → 隐藏层 n 个 → 隐藏层 n 个 → 2，Adam 加交叉熵，每步用这份病历选中的全部训练点。种子固定，每次打开曲线一样。" />}>
      <LabControls>
        <ControlField label="病历" className="col-span-full">
          {CASES.map((k) => (
            <Button key={k.id} size="sm" variant={k.id === caseId ? "primary" : "secondary"} aria-pressed={k.id === caseId} onClick={() => setCaseId(k.id)}>
              {k.label}
              {right[k.id] && curedOk[k.id] ? "（已改好）" : ""}
            </Button>
          ))}
        </ControlField>
      </LabControls>
      <LabStage>
        <div className="@container">
          <div className="grid gap-4 @[34rem]:grid-cols-[3fr_2fr]">
            <figure className="m-0 min-w-0">
              <LossChart run={after ?? run} before={after ? run : null} steps={c.setup.steps} label={`${c.label}的损失曲线`} />
              <figcaption className="mt-1 text-caption text-muted-foreground">{after ? "灰线是改之前，彩线是改之后" : "实线训练损失，虚线验证损失；水平虚线是瞎猜"}</figcaption>
            </figure>
            <figure className="m-0 min-w-0">
              {grid ? <DecisionMap grid={grid} n={MAP_N} label="验证点和网络的分界线（线上网络给两类各一半）" /> : <div className="grid aspect-square place-items-center text-caption text-muted-foreground">训练中…</div>}
              <figcaption className="mt-1 text-caption text-muted-foreground">{grid ? `圆点是 200 个验证点，底色是${afterDone ? "改之后的" : ""}网络给的类；分界线上，网络给两类各 50%，线两边偏向各自的类` : "训练完才画"}</figcaption>
            </figure>
          </div>
        </div>
      </LabStage>
      <LabReadouts>
        <Readout label={`步数${tag}`} value={shown ? shown.train.length - 1 : 0} sub={`共 ${afterDone ? c.cure.steps : c.setup.steps}`} />
        <Readout label={`训练损失${tag}`} value={last === null ? "—" : fLoss(last)} color={trace.loss} sub={s ? `最高 ${fLoss(s.trainMax)}，第 ${s.trainMaxStep} 步` : undefined} />
        <Readout label={`验证损失${tag}`} value={lastVal === null ? "—" : fLoss(lastVal)} color={trace.second} sub={s ? `最低 ${fLoss(s.valMin)}，第 ${s.valMinStep} 步` : undefined} />
        <Readout label={`验证准确率${tag}`} value={shown?.done ? fPct(accuracy(shown.net, DATA.val)) : "—"} />
        <Readout label={`对训练点全输出 0 的神经元${tag}`} value={dead ? `${dead[0]} / ${dead[1]}` : "—"} sub="训练结束时，第一层 / 第二层" />
      </LabReadouts>
      <LabControls>
        <ControlField label="你的诊断" className="col-span-full">
          {GUESS_ORDER.map((k) => (
            <Button key={k.id} size="sm" variant={guess === k.id ? (k.id === c.cause ? "primary" : "secondary") : "secondary"} disabled={!done} aria-pressed={guess === k.id} onClick={() => setGuess(k.id)}>
              {k.label}
            </Button>
          ))}
        </ControlField>
        {solved && (
          <ControlField label="改一处" className="col-span-full">
            <Button size="sm" variant="secondary" disabled={cured && !afterDone} onClick={() => { setCured(true); cure.start(c.cure) }}>
              {c.cureText}，重新训练
            </Button>
          </ControlField>
        )}
      </LabControls>
      {!done && <LabNote>正在训练 {c.label}：{run ? run.train.length - 1 : 0} / {c.setup.steps} 步。</LabNote>}
      {done && !guess && <LabNote>{c.label}训完了，最后一步训练损失 {fLoss(run!.train[run!.train.length - 1])}，验证损失 {fLoss(run!.val[run!.val.length - 1])}，瞎猜是 {fLoss(CHANCE)}。选一个诊断。</LabNote>}
      {note && <LabNote tone={note.tone}>{note.text}</LabNote>}
      {solved && <LabNote>这份病历的设置：{setupText(c)}。</LabNote>}
      {after && !afterDone && <LabNote>改完之后重新训练中：{after.train.length - 1} / {c.cure.steps} 步。</LabNote>}
      {afterDone && (
        <LabNote tone={afterVal! < CURE_BAR ? "good" : "warn"}>
          {afterVal! < CURE_BAR ? "改好了" : "还没到"}：{c.cureText}之后，最后一步验证损失 {fLoss(afterVal!)}，验证准确率 {fPct(accuracy(after!.net, DATA.val))}（改之前 {fLoss(before!.val)}，{fPct(accuracy(run!.net, DATA.val))}）。
        </LabNote>
      )}
      <Challenge id={CHALLENGE_ID} onRestart={() => { setCaseId(CASES[0].id); setRight({}); setCuredOk({}) }} goals={goals} />
    </Lab>
  )
}
