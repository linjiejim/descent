# 事实底稿：agent/workflows

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 工作流是 LLM 和工具按预先写好的代码路径编排；Agent 是 LLM 自己决定流程和工具使用（"Workflows are systems where LLMs and tools are orchestrated through predefined code paths."） | 主流解释（这套分法是通用说法，出处见下） | https://www.anthropic.com/engineering/building-effective-agents（2024-12） | 开 | 片子、Deeper |
| 2 | 同文的模式：提示链、路由、并行（分段、投票）、编排者-工人、评估者-优化者 | 定论（指该文列了这些） | 同上 | 开 | 片子、Deeper |
| 3 | 同文建议先用最简单的方案，复杂度要有需要才加；Agent 系统常以延迟和成本换效果，自主性带来错误叠加的可能 | 主流解释 | 同上 | 开 | 片子、正文 |
| 4 | 记录：deepseek-flash，温度 0，3 条消息 × 5 种做法各一次，40 次模型调用；答对 提示链 1/3、路由 3/3、并行 2/3、评估者 2/3、Agent 3/3；输入合计 1122、628、2094、1483、6349 | 本课实测 | `workflows-runs.json`，`workflows.test.tsx` | 开 | 实验、正文 |
| 5 | 物流那条：固定做法里只有路由取了物流数据；评估者看到了问题，没有物流记录，只回「通过」，未说明原因。位置和预计送达日都匹配才得分。Agent 调模型 2 次，提示链和并行各 3 次 | 本课实测 | 同上 | 开 | 正文、押注题 |
| 6 | 提示链退一罐茶那次，第一步提取了订单号和「一罐茶」。第二步收到完整订单和优惠规则，却没匹配到唯一的茶叶商品 | 本课实测 | `public/data/agent/workflows.raw.json` | 开 | 实验、小测 |
