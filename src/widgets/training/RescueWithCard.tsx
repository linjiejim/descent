import * as React from "react"
import { MyModelCard } from "@/lab"
import { fLoss } from "./debug-format"
import { RESCUE_GOAL } from "./debugging"
import { DebugRescueLab } from "./DebugRescueLab"

/** 「救一个网络」 and, right after it, the card that keeps the network it trained (小网络, stage 3 of 我的模型). */
export function RescueWithCard() {
  const [kept, setKept] = React.useState<{ ready: boolean; summary: string; state: unknown } | null>(null)
  return (
    <>
      <DebugRescueLab onKeep={setKept} />
      <MyModelCard stage="mlp" ready={!!kept?.ready} summary={kept?.summary ?? ""} state={kept?.state} need={`上面训出一个验证损失低于 ${fLoss(RESCUE_GOAL)} 的网络，才能存`} />
    </>
  )
}
