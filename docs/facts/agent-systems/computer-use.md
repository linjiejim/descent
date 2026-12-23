# 事实底稿：agent-systems/computer-use

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 模型看屏幕、移动光标、点按钮、打字；发布时仍是实验性的、容易出错 | 定论（该公司的说法） | https://www.anthropic.com/news/3-5-models-and-computer-use（2024-10-22） | 开（"by looking at a screen, moving a cursor, clicking buttons, and typing text"；"still experimental—at times cumbersome and error-prone"） | 片子、Deeper |
| 2 | 模型不直接连着电脑：应用执行动作，截图作为工具结果交回，循环直到模型不再要动作 | 定论 | https://platform.claude.com/docs/en/agents-and-tools/tool-use/computer-use-tool | 开（"Claude doesn't directly connect to this environment"） | 片子、Deeper |
| 3 | 截图缩放过要把坐标换算回去；模型有时不检查结果就当做成了，建议每步截图确认 | 该公司经验 | 同上 | 开 | Deeper |
| 4 | 屏幕内容里的指令可能盖过用户指令（提示注入）；有现实后果的动作应让人确认；建议隔离环境、最小权限 | 主流建议 | 同上 | 开（"Claude follows commands found in content even when they conflict with your instructions"） | 片子、正文、小测 |
| 5 | 记录：deepseek-flash（支持图片输入，2026-12-24 实测），两种情况 × 两种看法各一次（截图版保留旧图，读屏版由程序补中心坐标和禁用状态），共 34 次调用。直接订：截图版 14 步用完没订成（第 3 步起在 (203,320)「取消」和 (555,254) 之间交替），读屏版 6 次订成；先弹公告：两种都 7 次订成。3 次成功均包含末次无动作的调用 | 本课实测 | `computer-use.test.tsx`、`computer-use-runs.json` | 开 | 实验、正文、押注题 |
