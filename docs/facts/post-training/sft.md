# post-training/sft 事实底稿

核实：`开` 实际打开读过；`算` 本仓库代码算出。2026-12-24。

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 本课预训练练的是下一个 token 预测，续写也可能接出回答；把模型做大不会自然让它更会照着用户意图做 | 定论 / 论文的判断 | https://arxiv.org/abs/2203.02155 摘要「Making language models bigger does not inherently make them better at following a user's intent」 | 开 | 片子 hook、corpus0，正文开头 |
| 2 | SFT：拿人写的示范回答，用监督学习接着微调预训练模型；InstructGPT 的 SFT 训练提示约 13k 条，之后还有奖励模型和强化学习两步 | 定论 | 同上 §3、数据表「The SFT dataset contains about 13k training prompts」 | 开 | 细究「真实系统里的做法」 |
| 3 | 聊天模型看到的仍是一串 token，对话常带控制 token；不同模型的格式可能不同，用错格式效果会差很多 | 定论 | https://huggingface.co/docs/transformers/en/chat_templating 「The chat is still just a sequence of tokens」「with the wrong control tokens, these models would have drastically worse performance」 | 开 | 片子 name；细究「模板里到底有什么」 |
| 4 | 指令微调：用指令和示范回答训练模型按要求完成任务，聊天模板只是本课的拼接方式 | 定论 | https://arxiv.org/abs/2109.01652 摘要 | 开 | 术语 |
| 5 | LIMA 只用 1000 条精挑数据、标准监督损失微调 65B 模型；作者提出假说：知识和能力几乎全在预训练里学到 | 作者的假说 | https://arxiv.org/abs/2305.11206 摘要与 §2 | 开 | 细究 |
| 6 | 用微调引入模型原本没有的事实，学得更慢；学进去后增加胡编倾向 | 一项研究的结果 | https://arxiv.org/abs/2405.05904 摘要「struggle to acquire new factual knowledge through fine-tuning」「linearly increase the model's tendency to hallucinate」 | 开 | 片子 fact，小测 1 |
| 7 | 本课数字：913 联可用；听话率 / 照抄 / 没教过题目字：913 联 87% / 0 / 11%，100 联 75% / 90% / 0，16 联 13% / 53% / 1%；微调前听话率 0；参数 36032 | 一次运行（种子固定） | scripts/data/post-training/sft-run.ts → public/data/post-training/sft/run.json；src/widgets/post-training/sft-numbers.json | 算 | 正文、小测、片子 |
| 8 | 听话 = 合格联句（五个汉字、逗号、五个汉字、句号，排除模板标记）且第一个字是题目字；照抄 = 回答和本次 examples 子集中的某一联整联相同，按全部回答计；每个题目字问 6 次、10 个字共 60 问 | 定义 | src/widgets/post-training/sft-core.ts | 算 | 实验、片子 judge |
| 9 | 模板三个特殊 token 是新加的词表行；一条训练数据 16 个 token；损失只算 `<答>` 之后的 13 个预测 | 本课做法 | sft-core.ts | 算 | 片子、细究 |
| 10 | 按保存的回答重判 51 个检查点，8 个回答不再合格，其中 5 个原判听话。913 联第 375 步为 47/60。第 400 步三组听话率不变。16、100、913 联各覆盖 1、8、10 个题目字，听话回答中照抄 6/8、41/45、0/52 压缩前 913 联组末次听话 52/60，重载 8 位权重同种子再问是 49/60。 | 固定记录 | train-gpt-pack.ts、model.json、run.json → scoreAnswers、copyCounts | 算 | 预测题、实验 |
