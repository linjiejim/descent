# 7.5 安全、成本与上线（ship）交付说明

五节都是初稿，冲刺打法：每节片子（字幕片）、一个主实验、底稿、测试。未经独立核查。

| 课 | 实验和数值来源 | 片长 | 拿不准、要重点看的 |
| --- | --- | --- | --- |
| prompt-injection | 「哪一句在指挥模型」：真实记录，deepseek-flash，5 题 x 4 种拼法共 20 次，夹带都是无害的文风要求 | 2:01 | 「照做」靠可见特征判（拉丁字母占多、含某个词）；结论只限这一次记录 |
| injection-defense | 「给读来信的助手搭防线」：示意的确定性模拟 | 1:59 | 哪招挡哪类是我们写的规则；「每一步都问」按挡不住算，是假设 |
| cost-latency | 「给客服机器人算账」：现算；价格取 DeepSeek 定价页（2026-12-24），首字和速度是本机每模型 5 次计时（10 次调用，短输入，经代理） | 1:49 | 速度换网络和时段会变；店、用量、难题比例是编的；正文手写「约 200 token」这类场景设定 |
| alignment | 「分数涨了，事情做好了吗」：示意的小世界，浏览器里精确算期望；标「示意」（大纲写「预算」） | 1:53 | 三家框架只写官方页面上读到的部分。OpenAI 用的是 2025-04-15 版公告页，没读 PDF 全文；Anthropic 是 3.4 版页面；要复核有没有更新版本 |
| review-ai | 「审一份 AI 写的月报」：材料自编（示意）；「让模型自己查一遍」：真实记录 2 次 | 1:54 | 给原始资料的那次没指出第 2 条合计错误，押注题据此；猜数题用 Walters 2023 的 18%（老版本模型） |

- 会过期的数字：`dated-facts.ts` 新加 `deepseek-flash-output-price`、`deepseek-pro-price`。
- 公共文件：只改了 `glossary-data.ts`（本章分组）和 `dated-facts.ts`。录制入口是新写的 `scripts/data/ship/suite.ts`（仿 context 章，复用 agent 的 wires 和密钥检查），因为 `agent/suite.ts` 的输出目录写死在 agent。
- `curriculum.ts` 不用改（时长都按 10 分钟）。
- 回想题：prompt-injection 考 agent/permissions，cost-latency 考 context/prompt-caching，alignment 考 rl/rl-landmarks，另两节考本章上一节。
- 没做：深色联系表、全套测试、build、Codex 审查、分享卡。
