import { Lab, LabNote, Replay, Source, useRecordings } from "@/lab"

/*
 * The refund task, replayed from three real recordings (scripts/data/agent/record.ts): with tools, without tools,
 * and stopped by the program after 2 calls. Every request and response body is in the files as it was sent and
 * received; the shop data behind the tools is made up.
 */

export const LOOP_RECORDINGS = ["/data/agent/refund-tools.json", "/data/agent/refund-none.json", "/data/agent/refund-limit.json"]

const DETAIL = (
  <>
    模型 deepseek-flash（DeepSeek 的 OpenAI 兼容接口），2026-12-05 录制，关掉了思考模式，温度 0。模型的输出、工具调用、每次调用的 token
    总数都是真实记录，请求体和响应体原文在 public/data/agent/ 下；逐项的 token 数是估算。订单、优惠券和工具返回的数据是为演示编的。录制脚本在
    scripts/data/agent/，重录会得到不完全一样的记录。
  </>
)

export function LoopReplay() {
  const state = useRecordings(LOOP_RECORDINGS)
  return (
    <Lab title="查退款金额：一次真实的运行" hint="按「下一步」或方向键往下走，换一个变体再走一遍。" actions={<Source kind="recorded" detail={DETAIL} />}>
      {state.status === "ready" ? (
        <Replay recordings={state.recordings} label="退款任务的记录回放" />
      ) : state.status === "error" ? (
        <LabNote tone="bad">记录没有载入：{state.error}</LabNote>
      ) : (
        <LabNote>载入记录…</LabNote>
      )}
    </Lab>
  )
}
