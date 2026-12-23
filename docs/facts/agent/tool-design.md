# 事实底稿：agent/tool-design

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 工具定义会载入 Agent 的上下文，影响它怎么用工具；功能重叠或用途含糊时，Agent 会分不清用哪个（"When tools overlap in function or have a vague purpose, agents can get confused about which ones to use."） | 主流解释 | https://www.anthropic.com/engineering/writing-tools-for-agents | 开 | 片子、正文 |
| 2 | 同文：写工具说明要像向团队新人介绍（"think of how you would describe your tool to a new hire on your team"）；小改说明可能带来明显改进 | 主流解释 | 同上 | 开 | 片子 |
| 3 | 同文建议返回有意义的内容、避开 uuid 这类底层标识（"eschew low-level technical identifiers"），长返回要分页、过滤或截断 | 主流解释 | 同上 | 开 | 片子、小测 |
| 4 | 模型本身不执行函数（"The model itself does not execute specific functions."） | 定论 | https://api-docs.deepseek.com/guides/tool_calls/ | 开 | 回想题 |
| 5 | 记录：deepseek-flash，温度 0，每套 5 个工具，4 种组合 × 5 问，每问一次，共 44 次模型调用；第一次挑对 3/5、3/5、5/5、5/5，答出 4、4、5、5；输入合计 10222、6941、7904、6588 | 本课实测 | `src/widgets/agent/tool-design-runs.json`，`tool-design.test.tsx` 断言 | 开 | 正文、实验 |
| 6 | 含糊清单上挑错第一次的是退款、库存两问；库存问用完 3 次模型调用没有回答，三轮各提出 1、2、2 个工具调用，最后两个未执行。清楚清单用 2 次模型调用答出 | 本课实测 | 同上 | 开 | 正文 |
| 7 | 物流、退款、实付、搜索、库存的首轮完整请求分别为 495、497、496、506、498 个输入 token。换清楚清单后分别为 612、614、613、623、615，每问多 117。两种返回方式下，五问合计均少调 2 次模型。只比较输入量，不推算费用 | 本课实测 | `public/data/agent/tool-design.raw.json` | 开 | Deeper |
| 8 | 本课程序保留完整对话，工具结果从下一轮起随请求重发。清单的名字、说明和参数均取自同一套定义 | 本课实测 | `tool-design-shop.ts`、`public/data/agent/tool-design.raw.json` | 开 | 正文、片子 |
