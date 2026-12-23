# 事实底稿：agent/harness

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | harness 是调用模型、把工具调用分派出去的循环；会话日志只追加；日志在 harness 外，崩了换新的读日志从最后事件接着做 | 定论（一家的设计） | https://www.anthropic.com/engineering/managed-agents | 开 | 片子、Deeper |
| 2 | 模型可回复文字、提出工具调用或两者都有。第 1 次两者都有，第 2 至 5 次只有工具调用。执行的是程序 | 本课实测 | `harness-replies.json`、`harness-core.ts` | 开 | 片子 |
| 3 | Stripe API v1 创建请求在键有效时用同键、相同参数重试，返回第一次保存的结果。键至少保留 24 小时，清除后再用算新请求 | 定论（一家的接口） | https://docs.stripe.com/api/idempotent_requests | 开 | 片子、Deeper |
| 4 | 记录：6 次模型调用；第 4 次回复要算 round(...)，程序返回错误；第 5 次登记退款 116.62 | 本课实测 | `harness-runs.json`，测试 | 开 | 实验、正文 |
| 5 | 回放的循环逐次发出的消息和录制时的请求一致 | 本课实测 | `harness.test.tsx` | 开 | 实验 |
| 6 | 在任一步拔一次电：不记日志和记日志会在某些步重复退款，记日志只在「办完未记」那一步；加幂等键都是 1 笔；记日志时最多多 1 次模型调用 | 推导：测试枚举全部断点 | `harness.test.tsx` | 推导 | 实验、正文、押注题 |
| 7 | 断电清内存，日志缺结果不代表未执行。重启后重新校验工具名、必填项和类型，失败把错误当结果记录，不执行工具。查订单本身不改订单 | 本课模拟 | `harness-core.ts`、`harness-shop.ts`、`scripts/data/agent/toy-tools.ts` | 推导 | 片子、实验、小测 |
