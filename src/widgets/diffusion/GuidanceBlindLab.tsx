import * as React from "react"
import { Button, Lab, LabControls, LabNote, LabStage, Segmented, Source } from "@/lab"
import { DigitGrid } from "./diffusion-draw"
import { BATCH, STRENGTHS, blindRound, digitOf } from "./guidance-core"
import { CLF_ACCURACY, scoreBatch } from "./mnist-core"

export const LAB_TITLE = "盲猜：哪一批引导最强"
const NAMES = ["甲", "乙", "丙", "丁"]

export function GuidanceBlindLab() {
  const [round, setRound] = React.useState(0)
  const [guess, setGuess] = React.useState<(number | null)[]>([null, null, null, null])
  const [shown, setShown] = React.useState(false)
  const batches = React.useMemo(() => blindRound(round), [round])
  const digit = digitOf(round)
  const scores = React.useMemo(() => (shown ? batches.map((b) => scoreBatch(b.images, digit)) : null), [batches, digit, shown])
  const right = batches.filter((b, i) => guess[i] === b.strength).length
  const complete = guess.every((g) => g !== null)
  const next = () => {
    setRound((r) => r + 1)
    setGuess([null, null, null, null])
    setShown(false)
  }
  return (
    <Lab
      title={LAB_TITLE}
      hint={`四批图都要的是「${digit}」，引导强度分别是 ${STRENGTHS.join("、")}，顺序打乱了。给每批认一个强度。`}
      actions={<Source kind="live" detail={`小潜空间扩散模型（scripts/data/diffusion/train.py，种子 7）在浏览器里现场生成，走 20 步。认出几成用一个小分类器打分，它在 MNIST 测试集上认对 ${(CLF_ACCURACY * 100).toFixed(1)}%。`} />}
    >
      <LabStage>
        <div className="grid gap-4 @md:grid-cols-2">
          {batches.map((b, i) => (
            <div key={`${round}-${i}`} className="flex flex-col gap-2">
              <p className="m-0 text-small font-medium">
                {NAMES[i]}批{shown && <span className="tabular ml-2 text-muted-foreground">引导强度 {b.strength}</span>}
              </p>
              <DigitGrid images={b.images} columns={4} label={`${NAMES[i]}批的 ${BATCH} 张图`} />
              <Segmented
                aria-label={`${NAMES[i]}批的引导强度`}
                size="sm"
                value={guess[i] === null ? "" : String(guess[i])}
                onValueChange={(v) => !shown && setGuess((g) => g.map((x, k) => (k === i ? Number(v) : x)))}
                options={STRENGTHS.map((s) => ({ value: String(s), label: String(s) }))}
              />
              {scores && (
                <p className="m-0 text-caption text-muted-foreground tabular">
                  分类器认成「{digit}」的：{Math.round(scores[i].hit * BATCH)} / {BATCH}
                </p>
              )}
            </div>
          ))}
        </div>
      </LabStage>
      <LabControls columns={1}>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={!complete || shown} onClick={() => setShown(true)}>
            交卷
          </Button>
          <Button size="sm" variant="ghost" disabled={shown} onClick={() => setShown(true)}>
            直接看答案
          </Button>
          <Button size="sm" variant="ghost" onClick={next}>
            下一局
          </Button>
        </div>
      </LabControls>
      <LabNote>
        {!shown
          ? "看两样东西：这批里有多少张是要的数字，以及它们彼此有多像。"
          : complete
            ? `这一局四批你认对了 ${right} 批。强度 0 不看要的数字，最好认；再往上，各批之间的差别要细看。`
            : "强度 0 那批不看要的数字，什么都有。往上走，先是数字对了，再往后笔画更浓、样子更整齐。"}
      </LabNote>
    </Lab>
  )
}
