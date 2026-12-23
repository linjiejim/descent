# 事实底稿：agent/memory-skills

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 调用接口不改变模型参数；模型只能用这次输入里的内容 | 定论 | agent/loop 底稿 | 开 | 片子、小测 |
| 2 | 技能是带 SKILL.md 的文件夹；启动时只预载名字和说明，需要时再读正文和附件（progressive disclosure） | 定论（一家的设计） | https://www.anthropic.com/engineering/equipping-agents-for-the-real-world-with-agent-skills | 开 | 片子、Deeper |
| 3 | 同文：只装可信来源的技能 | 一家的建议 | 同上 | 开 | Deeper |
| 4 | 记忆分对话记录、笔记、整理页、会话开头注入的内容；错的笔记会带进以后每次会话；记忆会随环境变化过时；可离线对照原始记录修正 | 一家的做法 | https://www.anthropic.com/engineering/components-of-agent-memory | 开 | 片子、Deeper |
| 5 | Voyager 把学会的做法存成可执行代码的技能库 | 定论 | https://arxiv.org/abs/2305.16291 | 开（摘要即本句依据） | Deeper |
| 6 | 记事本记录：11 次模型调用；没有记忆 0/3（红茶题归因于没有商品信息）、旧记事本 0/3、更新过的 2/3；更新是追加，保留「本周出差」和两条相反的红茶记录；放哪里一题答公司前台 | 本课实测，人工判分 | `memory-notes-runs.json`，测试 | 开 | 实验、正文、押注题 |
| 7 | 技能记录：13 次模型调用；没有文件 1/3、有文件 3/3、过期文件 1/3；问好没读正文，无技能、有技能、过期技能分别输入 34、323、323 token，差值包括目录和读取工具等。请求读取后，程序在下一次请求带上正文 | 本课实测，人工判分 | `memory-skill-runs.json`、`memory-skill.raw.json`，测试 | 开 | 实验、正文 |
