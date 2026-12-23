/*
 * context/prompt-caching: for each of the 6 orders, 4 requests in a row (new time and question each time); the
 * API reports how many input tokens were served from its cache. Then one character near the start of the
 * manual is changed and the best order is asked once more.
 */
import { record } from "./suite.ts"
import { ORDERS, messageOf, orderId } from "../../../src/widgets/context/prompt-caching-shop.ts"

const code = (i: number) => `Q${i + 1}-${Date.now().toString(36).slice(-4)}`
const codes = ORDERS.map((_, i) => code(i))

await record(
  "prompt-caching",
  [
    ...ORDERS.flatMap((o, k) => [0, 1, 2, 3].map((i) => ({ id: `${orderId(o)}-${i}`, messages: messageOf(o, i, codes[k]), maxTokens: 100 }))),
    // same order as the first sequence, one character of the manual changed near its start
    { id: "edit", messages: messageOf(ORDERS[0], 3, codes[0]).replace("店铺手册", "门店手册"), maxTokens: 100 },
    { id: "same", messages: messageOf(ORDERS[0], 3, codes[0]), maxTokens: 100 },
  ],
  { pauseMs: 5000 },
)
