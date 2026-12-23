# Agent 一章的录制脚本

`agent/loop` 一课的回放来自这里：一个几十行的 Agent 循环，对真实模型跑一个小任务，原样记下每一次的请求体和响应体，再转换成回放格式 `descent.replay/1`（见 `src/lab/replay-format.ts`）。

## 文件

| 文件 | 做什么 |
| --- | --- |
| `loop.ts` | 循环本身（录制前定稿，录完没改过）：发请求 → 模型要工具就由程序执行 → 把结果放回 → 再发，直到模型不再要工具或到步数上限。课文的代码摘录就是 `// #region loop` 这一段（loop 一课录完后只加过一个可换工具执行函数的参数 `run`，在这段之外） |
| `wires.ts` | 两种线路格式：`anthropic`（Messages API）和 `openai`（任何 OpenAI 兼容的 chat completions 接口）。对话按厂商自己的消息格式保存，所以记下的就是实际发出的请求体 |
| `suite.ts` | 本章后面几课共用的录制入口：给一组变体（系统提示、工具、任务、判分、次数），或一个自定义流程（几次调用串起来），跑完写原始记录和汇总；每组最多 60 次调用。每课一个 `<课>-suite.ts` |
| `toy-tools.ts` | 三个玩具工具 `get_order`、`get_coupon`、`calculate` 和它们背后的假数据（订单、优惠券都是为演示编的）。确定性：同样的调用永远返回同样的文字。计算器自己解析算式，不用 `eval`。参数说明里的示例（`DD-10001`、`NEWUSER-5`）故意和真实数据无关，这样记录能说明券码是从工具结果里来的 |
| `variants.ts` | 系统提示、任务和三个变体：有工具、没有工具、最多 2 次调用 |
| `tokens.ts` | 逐项 token 数怎么分摊（见下文） |
| `convert.ts` | 原始记录 → `descent.replay/1` |
| `record.ts` | 命令行入口：录、量、转换、校验、写文件 |
| `pipeline.test.ts` | 用一个**假模型**（测试替身，返回写死的厂商格式响应）测循环、记录、转换、计数和密钥检查。它的产物不写进 `public/` |

## 怎么录

```bash
set -a; source <你的 env 文件>; set +a   # 里面有下表的 DESCENT_LLM_* 变量
DESCENT_LLM_MODEL=deepseek-flash \
DESCENT_LLM_CONTEXT_WINDOW=1000000 \
DESCENT_LLM_TEMPERATURE=0 \
DESCENT_LLM_EXTRA_BODY='{"thinking":{"type":"disabled"}}' \
node scripts/data/agent/record.ts            # 三个变体都录；也可以只录一个：… record.ts limit
```

环境变量：

| 变量 | 说明 |
| --- | --- |
| `DESCENT_LLM_FORMAT` | `anthropic` 或 `openai` |
| `DESCENT_LLM_BASE_URL` | 接口地址。`anthropic` 拼 `/v1/messages`，`openai` 拼 `/chat/completions` |
| `DESCENT_LLM_MODEL` | 模型名 |
| `DESCENT_LLM_API_KEY` | 密钥。只放进请求头，请求头不写进任何文件；写文件前断言内容里没有密钥 |
| `DESCENT_LLM_CONTEXT_WINDOW` | 录制当天，官方文档写的这个模型的上下文窗口（token）。回放的用量条以它为分母，页面上随录制日期显示 |
| `DESCENT_LLM_MAX_TOKENS` | 可选，默认 1024 |
| `DESCENT_LLM_TEMPERATURE`、`DESCENT_LLM_SEED` | 可选，设了才发 |
| `DESCENT_LLM_EXTRA_BODY` | 可选，JSON，原样并进每个请求体（比如关掉「思考」模式） |

输出（覆盖旧文件）：

- `public/data/agent/refund-<变体>.raw.json`：原始记录。每次调用的请求体和响应体原文、每次工具执行、逐项计数时额外发的请求和接口报的数。
- `public/data/agent/refund-<变体>.json`：回放用的 `descent.replay/1`，每个事件的 `raw` 是对应的请求体或响应体原文。

**重录会得到不一样的记录。** 模型输出本身有随机性，即使温度设成 0，服务方也不保证每次一样（这份记录里「有工具」和「最多 2 次调用」的第 1 次请求体完全相同，模型附带的那句话却不同，见底稿 D7）；模型版本也会在同一个名字下更新。课文里的数字和模型原话从记录渲染；手写的叙述由 `src/widgets/agent/loop-data.test.tsx` 对着记录断言，重录后哪句不成立，测试会指出来。

## 现在这份记录

- 接口：DeepSeek 的 OpenAI 兼容接口（`openai` 格式），模型 `deepseek-flash`，录制日期见每个文件的 `recordedAt`。
- 关掉了「思考」模式（`thinking: {type: "disabled"}`），温度 0，最多输出 1024 token，没设种子。
  - 为什么关：这家的模型默认开着思考模式，响应里会多一段 `reasoning_content`；这节课只讲循环，关掉后记录里只有回答和工具调用。另外，文档写明思考模式下温度不起作用。
  - 种子：这家的 chat completions 参考页上没有 `seed` 参数，所以没发。
- 窗口大小 1000000：定价页写的是「1M」，按 100 万记。它只用来画用量条。
- 原始记录里**没有**请求头、密钥、接口主机、本机路径或用户名：请求头从来不写，主机只记路径（`endpoint`），工具和任务都是编的。响应体原样保留，包括服务方给的响应 `id`（一次请求的编号，不含个人信息）。

## 逐项 token 数

每次调用的输入总数，是接口在 `usage` 里报的真实数字，回放的用量条直接用它。逐项的数（系统提示多少、这条工具结果多少）接口不报，`tokens.ts` 这样分：

- **之后每次调用新加的部分**：第 k+1 次调用的输入总数 − 第 k 次的输入总数，正好是中间新加的「模型输出 + 工具结果」，两个都是接口报的真实数。两者之间按「模型输出 ≈ 接口报的那次输出 token 数」分开，剩下的归工具结果。这一步是**估算**（同一段文字作为输出生成和作为输入放回，格式开销可能差几个 token）。
- **第一次调用里的各项**：额外发几个只差一项的请求（`max_tokens` 设成 1，输出扔掉），读接口报的输入数，取差：系统提示 =（系统提示 + 第一条消息）−（只有第一条消息）；某个工具 =（全部工具）−（去掉这个工具）；第一条消息 =（只有第一条消息）−（只有一条「。」）+ 1。这些是接口报的真实数之差，不是估算（只有第一条消息的「+ 1」是估算）；但逐个去掉得到的差值不能相加分解，共用的格式开销会落进剩下的部分。另外还量了「只带一个工具」的输入（`tokenCounts.oneToolInput`），用来看归不到任何定义的那部分是不是只要带工具就有。这些请求和接口报的数都记在原始记录的 `tokenCounts.measurements` 里。
- **剩下的部分**：第一次调用的总数减去各项之和，没法归到我们发出去的任何一项上。回放里单列一行，只写它有多大；为什么有，只在服务方文档里读到了才写。

`anthropic` 格式用免费的 `count_tokens` 接口代替这些额外请求，其余一样。

## 读过的文档（2026-12-05）

- Anthropic，工具调用怎么工作、处理工具调用：<https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works>，<https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls>
- Anthropic，Messages API 参考（`/v1/messages`、`anthropic-version`、`usage` 各字段、`stop_reason` 取值）：<https://platform.claude.com/docs/en/api/messages/create>
- Anthropic，token 计数：<https://platform.claude.com/docs/en/build-with-claude/token-counting>
- OpenAI，chat completions 参考（`tools`、`tool_calls`、`role: "tool"`、`finish_reason`、`usage`）：<https://developers.openai.com/api/reference/resources/chat>
- DeepSeek，首页（OpenAI 格式的接口地址、模型名）：<https://api-docs.deepseek.com/>
- DeepSeek，chat completions 参考（`/chat/completions`、`max_tokens`、`tools`、`tool_calls` 的 `arguments` 是 JSON 字符串、`finish_reason` 取值、`usage` 里的 `prompt_cache_hit_tokens` 和 `prompt_cache_miss_tokens`、温度范围；没有 `seed`）：<https://api-docs.deepseek.com/api/create-chat-completion/>
- DeepSeek，思考模式（默认开启、`thinking` 字段、`reasoning_content`、带工具时必须原样传回、思考模式下温度不起作用）：<https://api-docs.deepseek.com/guides/thinking_mode/>
- DeepSeek，多轮对话（接口无状态，程序每次要把之前的对话一起发）：<https://api-docs.deepseek.com/guides/multi_round_chat/>
- DeepSeek，工具调用（工具定义会放进开头的一段系统提示；模型自己不执行函数）：<https://api-docs.deepseek.com/guides/tool_calls/>
- DeepSeek，上下文缓存（默认开启，要完整匹配缓存前缀单元才算命中）：<https://api-docs.deepseek.com/guides/kv_cache/>
- DeepSeek，模型和价格（`deepseek-flash` 的窗口写「1M」）：<https://api-docs.deepseek.com/quick_start/pricing/>
