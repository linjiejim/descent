/*
 * What the film shows from the lesson's three real recordings (public/data/agent/refund-{tools,none,limit}.json).
 * The film renders synchronously, so it can't fetch them while it plays: the few pieces it puts on screen are
 * copied here, cut short where the stage has no room, never reworded. film.test.ts reads the recordings and
 * checks every field against them: each quoted fragment is a substring of the text it was cut from.
 *
 * Re-record and the test says which line to update here (and which narration line may no longer hold).
 */

export const REC = {
  /** refund-tools.json `task`, cut into two lines for the stage. */
  task: ["顾客要退订单 DD-20481 里的", "一罐茶，应该退给他多少钱？"],
  /** The system prompt, cut short. */
  system: "你是一家茶叶网店的客服助手",
  /** The three tool definitions as sent: name, the start of the description, the parameter's name and the start of its description. */
  tools: [
    { name: "get_order", use: "按订单号查询订单", param: "order_id", paramUse: "订单号" },
    { name: "get_coupon", use: "按优惠券码查询优惠规则", param: "code", paramUse: "优惠券码" },
    { name: "calculate", use: "计算一个算术表达式", param: "expression", paramUse: "算术表达式" },
  ],
  /** No tools: the model's whole answer (refund-none.json, the only response), in three lines. */
  noTools: { answer: ["请提供订单 DD-20481 的", "退款明细或商品金额，", "我才能核算应退金额。"], calls: 1 },
  /**
   * With tools (refund-tools.json), call by call: the input tokens the API reported, the tool call the model output
   * (name, the one argument's name and value), a fragment of the tool result the program put back, the output tokens
   * the API reported for the call, and how many of its input tokens the API reported as cache hits.
   */
  calls: [
    { input: 512, output: 49, cached: 128, tool: "get_order", arg: "order_id", value: "DD-20481", result: '"coupon_code":"MAN300-40"' },
    { input: 673, output: 42, cached: 384, tool: "get_coupon", arg: "code", value: "MAN300-40", result: "商品金额满 300 元减 40 元" },
    { input: 787, output: 45, cached: 640, tool: "calculate", arg: "expression", value: "128 - 40 * 128 / 450", result: '"result":116.622222' },
    { input: 864, output: 47, cached: 640 },
  ],
  /** The calculator's result as the program computed it (the number in the third tool result). */
  calcResult: "116.622222",
  /** The model's final answer, two fragments of it: the stage sets the second in bold, as the model's markdown asked. */
  answer: { lead: "应退 ", amount: "116.62 元" },
  /** At most 2 calls (refund-limit.json): how many calls, and the tool call of the last one, which never ran. */
  limit: { calls: 2, unrun: { tool: "get_coupon", arg: "code", value: "MAN300-40" } },
  /** The recordings' meta: who answered. */
  model: "deepseek-flash",
  /** The replay's variant buttons, from each recording's `variant.label`. */
  variants: ["有工具", "没有工具", "最多 2 次调用"],
} as const

/** The rows the replay's timeline shows for an event (src/lab/Replay.tsx `describe`), for the film's mini replay. */
export const ROWS = {
  tools: [
    { actor: "program", what: "发出第 1 次调用" },
    { actor: "model", what: "要求调用 get_order" },
    { actor: "program", what: "执行工具 get_order" },
    { actor: "program", what: "把工具结果放回上下文" },
    { actor: "program", what: "发出第 2 次调用" },
    { actor: "model", what: "要求调用 get_coupon" },
    { actor: "program", what: "执行工具 get_coupon" },
  ],
  none: [
    { actor: "program", what: "发出第 1 次调用" },
    { actor: "model", what: "输出回答" },
  ],
  limit: [
    { actor: "program", what: "发出第 1 次调用" },
    { actor: "model", what: "要求调用 get_order" },
    { actor: "program", what: "执行工具 get_order" },
    { actor: "program", what: "把工具结果放回上下文" },
    { actor: "program", what: "发出第 2 次调用" },
    { actor: "model", what: "要求调用 get_coupon" },
  ],
} as const satisfies Record<string, readonly { actor: "model" | "program"; what: string }[]>
