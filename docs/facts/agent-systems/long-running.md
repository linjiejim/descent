# 事实底稿：agent-systems/long-running

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 长任务分很多段会话，每段开始时不记得前面；只靠压缩不够 | 该公司经验 | https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents | 开（"each new session begins with no memory of what came before"） | 片子、Deeper |
| 2 | 做法：进度记录文件、git 提交（可回退）、功能清单逐项做和验 | 该公司经验 | 同上 | 开 | 片子、Deeper |
| 3 | 失败方式：一次做太多；看到已有进展就宣布完成 | 该公司经验 | 同上 | 开（"declare the job done"） | 片子、Deeper |
| 4 | 记录：deepseek-flash，温度 0，三种做法各一次，共 38 次调用。只带最近三轮：18 步、输入 13218、按记录重算第 7 步价格全对（未存表或回退）、第 8 步重做 P01 价格不变、第 11 步首次改错价（P04，通知原文已不在，仍有跳过联名的回复）、最后错 3 件；进度文件组另有截断预告和及时记录要求，11 步、12474、0 错；整段带着：9 步、7327、错 1 件（P10 联名仍打折） | 本课实测 | `long-running.test.tsx` | 开 | 实验、正文、押注题 |
| 5 | 「只带最近三轮」是录制时人为加的限制 | 本课设置 | `scripts/data/agent-systems/long-running-record.ts` | 开 | 实验说明、正文 |
