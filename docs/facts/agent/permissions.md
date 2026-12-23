# 事实底稿：agent/permissions

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 有效的沙箱要文件系统和网络两种隔离；缺网络隔离，被攻破的 Agent 能把敏感文件带出去 | 主流解释 | https://www.anthropic.com/engineering/claude-code-sandboxing | 开 | 片子、Deeper |
| 2 | 内部使用中权限提示减少 84% | 一家实测 | 同上 | 开 | Deeper |
| 3 | 网页版 Claude Code 里 git 凭证不在沙箱内，代理校验后加上身份转发 | 一家的设计 | 同上 | 开 | 片子、Deeper |
| 4 | 用户接受约 93% 的权限提示，时间长了不细看（approval fatigue） | 一家实测 | https://www.anthropic.com/engineering/claude-code-auto-mode | 开 | 片子、Deeper |
| 5 | 分类器仍放过一部分越权动作（该文：17%） | 一家实测 | 同上 | 开 | Deeper（只说仍会放过） |
| 6 | Meta Rule of Two（三项最多占两项）：处理不可信输入、接触敏感系统或私有数据、改状态或对外通信，一段会话里不重开上下文时三样都要就不应无人监督 | 一家的建议 | https://ai.meta.com/blog/practical-ai-agent-security/ | 开 | 片子、正文 |
| 7 | 四件差事独立，所需文件已备好，权限拦截不计确认，审批都通过。从不问时按花钱、联网权限合并提示免确认的动作。模拟的数：全收紧 0/4、确认 5 次、0 条；全放开 4/4、0 次、5 条；全放开加每步确认 4/4、11 次、4 条；答案 4/4、2 次、0 条 | 示意，规则在代码里 | `permissions-core.ts`，测试 | 推导 | 实验、押注题 |
