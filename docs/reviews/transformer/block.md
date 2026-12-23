# transformer/block 审阅记录

## 主笔

- 片子：5 章，草稿时长 3:12（字幕片，未配音），数字取自写诗小模型第 1 层（`block-numbers.ts`）。
- 实验 2 个，都标「现场算」：`BlockStepThrough`（七步四栏，可换层、换位置、把「前」换成「头」看哪些位置的向量挪了）；`BlockAblateLab`（先押再看：6 种拆法在 48 首留出诗上的损失，7 批可换；揭晓后任意组合并看贪心续写）。
- 回想题考 `attention/qkv`。前一节 `attention/attention-cost` 没写，没有引用它。
- 偏离：
  - 代码栏用 `gpt-forward`、`layer-norm`、`block-forward`，没用 `mlp-forward`：它是 `nn.ts` 的通用 MLP 类，GPT 不跑它。
  - 拆零件不改引擎：`block-model.ts` 用引擎算子按 `blockForward` 的顺序重走一遍，测试断言和 `model.forward` 逐个数相同。
  - 「拆归一化」= 那一层两次归一化一起跳过。
- 公共文件：只在 `glossary-data.ts` 末尾加 5 个术语（block、残差流、MLP、GELU、前置归一化）。复用 `widgets/start` 的模型加载（`ModelGate`、`play-model`），没有改它。
- `curriculum.ts` 不用改。
- 请核查重点看：拆归一化的读数解释（子层没见过未归一化的输入）；第 6 条 Xiong 的归属；片子 `weights` 一句（权重是系数，不是依据）。
- 主笔曾用 curl 把 GPT-2 报告和 Elhage 页面下到草稿目录，随即删除；之后只用 WebFetch 读。
- 闸门：tsc、build、audit 通过。全套测试（排队锁启用前分 3 份跑的）除 `seo` 的分享图一项外，有 5 项在本机高负载下超时（`attention/qkv` 1、`classic/which-model` 3、`classic/trees` 片子 1，都不是本节文件），放宽超时重跑这三个文件 254 项全过。
