# 4.2 inference 交付说明

## sampling（初稿）

- 片子：字幕片约 1:58，5 章。实验 2 个：「你来当采样器」（扮，带尺子抽字）、「三个旋钮，写五十首」。数值全是序章唐诗小 GPT 现场算，数字脚本 `scripts/data/inference/sampling-numbers.ts`。
- 「合格式」只量四句五言的形状，不量意思；温度 0/1/2 的计数只属于开头「春风」和批次种子 1。
- `curriculum.ts`：不用改。
