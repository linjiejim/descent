# 课程编写规范

一节课 = 一个 MDX 文件 + 它用到的交互组件。大纲、每节课要回答的问题和动手形式见 [OUTLINE.md](OUTLINE.md)，写之前先读那一节所在的整章。

读者是想弄懂 AI 怎么工作的工程师、学生和产品：零基础要能跟上，有经验的人回来查时要能快速扫到重点。

## 这门课站在哪

- **空地**：科普文章和 PyTorch notebook 之间。不要求读者会写代码；代码只作为「同一个计算的另一种看法」出现。
- **招牌**：操作真模型。实验里的数字要么是浏览器里当场算的，要么是真实模型离线算好的，要么是真实大模型调用的原始记录。手工编的数值是最后的选择，并且要明说。
- **一条线贯穿**：学员养一个自己的模型，从一条直线长成会写五言诗的小 GPT。
- **不绑定厂商**。产品和模型的名字可以当例子出现，结论不能依赖某一家。
- **不放配音动画**。讲解的节奏交给学员：单步推演可以一步步按、可以回退。

## 文件放哪

| 内容 | 位置 |
| --- | --- |
| 课程正文 | `src/content/<章 id>/<课 slug>.mdx` |
| 这一章的交互组件 | `src/widgets/<章 id>/<组件名>.tsx`，一个组件一个文件，具名导出 |
| 课程目录（标题、摘要、难度、时长、关键词） | `src/curriculum/curriculum.ts`，标题和 slug 以 OUTLINE.md 为准 |
| 小模型引擎 | `src/engine/`，见下文「引擎」 |
| 舞台组件和实验外框 | `src/lab/`，从 `@/lab` 统一导入 |
| 预计算数据和真实记录 | `public/data/<章 id>/`，生成脚本在 `scripts/data/<章 id>/` |
| 会过期的数字 | `src/site/dated-facts.ts` |
| 事实底稿 | `docs/facts/<章 id>.md` |
| 术语 | `src/site/glossary-data.ts`，`lesson` 填讲它的那一课 |

标题、难度、时长由页面从 `curriculum.ts` 读出来显示，**MDX 里不要再写一级标题和 frontmatter**。

外壳、课程页、实验外框和图表、设计系统组件都在 [jim-learn/kit](https://github.com/linjiejim/jim-learn/blob/main/docs/kit.md) 里，各门课共用，不在本仓库。缺什么零件，先在自己章节的 `widgets` 目录里做一个；两章以上都要用的，提出来放进 `src/lab/`。

## 一节课的合同

- 约 10 分钟：正文 700–1300 个汉字，时长对得上 `curriculum.ts` 里的 `minutes`。
- 开头一道 **`<Recall>`**：考上一节或前置课的一个要点（全课第一节除外）。
- 主实验之前至少一个 **`<Predict>` 或 `<Guess>`**：让人先押一个结果。押的应该是一个真实的误解会押错的地方。
- 至少 **1 个实验**，形式按 OUTLINE.md 那一节的「形式」一列（调、推、关、诊、放）。核心规律必须能动手，不能只看。
- 每个实验标明 **数值来源**（见下文）。
- 一节 **「哪里会错」**：这个方法的代价和失效方式，或者一个常见误解为什么不对。小标题按内容写（`## 代价和失效方式`、`## 一个常见的误解`）。
- 至少 **2 道 `<Quiz>`**，每个错项都写 `hints`；最后一节是 `## 小结`，三到五条，每条一句话。
- 用到数学预备里的概念时，第一次出现处链到 `/learn/math/<slug>`，不在正文里重讲。
- **可扫读**：有经验的人只看小标题、表格、公式和小结就能复习，所以关键结论进表格和小结，不埋在长段落里。

```mdx
import { SomethingLab } from "@/widgets/<章 id>/SomethingLab"

<Recall from="<章 id>/<课 slug>" question="…" options={["…", "…", "…"]} answer={0} explain="…" />

开头一段：这节课回答什么问题，为什么值得学。不寒暄。

## 第一个概念

先给画面和直觉，再给公式。每个公式后面跟一个带真实数字的算例。

<Predict question="…" options={["…", "…", "…"]} answer={1} explain="…" />

<SomethingLab />

实验之后用两三句话点破「刚才看到了什么」。

<Quiz question="…" options={["…", "…", "…"]} answer={1} hints={["…", "", "…"]} explain="…" />

## 代价和失效方式

## 小结

- 三到五条，每条一句话。
```

### 数值来源

每个实验里放一个 `<Source>`，四选一：

| `kind` | 页面上显示 | 什么时候用 |
| --- | --- | --- |
| `live` | 现场算 | 引擎或公式在读者的浏览器里当场算出来 |
| `precomputed` | 预计算 | 真实模型离线算好。`detail` 写哪个模型；生成脚本和随机种子必须在 `scripts/data/` 里，能重跑出同样的文件 |
| `recorded` | 真实记录 | 真实大模型调用的原始记录。`detail` 写模型和录制日期；原始记录和录制脚本入库，展示时可以裁剪，不可以改写内容 |
| `illustrative` | 示意 | 手工构造，只为说明概念。能不用就不用；用了要在 `detail` 里说清哪些是编的 |

规则：

- 权重是离线训练好的、页面上的前向计算在浏览器里现场算：标 `live`，`detail` 写明权重是怎么来的（训练脚本的路径和种子）。标 `precomputed` 的是页面上显示的数本身就是离线算好的。
- **不许把示意的数值标成别的三种。** 录不到真实记录、算不出真实数值时，标「示意」并在交付说明里告诉主理人，由主理人决定这节课怎么办。
- 正文里出现的模型数字（「loss 从 4.2 降到 1.9」）要和实验当场显示的一致。能从数据渲染的就从数据渲染，不手打。
- 随机数一律用带种子的 `rng(seed)`，不用 `Math.random()`。同一个设置每次打开都是同一组数。

### 小测：错误选项要是真实的误解

小测考的是会不会判断，不是会不会背。错误选项从真实的误解里来，读者选错时要能认出「我原来就是这么想的」。这门课常见的误解：

- 模型里存着规则，或者存着训练数据的原文；回答问题是在「查」。
- token 就是字或者词。
- 模型在对话里学习，聊过的内容会改变模型。
- 说得流畅、语气肯定，就是对的。
- 温度就是创造力；温度调高，模型知道的东西更多。
- 学习率大就是学得快；训练 loss 越低越好；参数越多越好。
- 注意力权重高，就说明模型「依据」了那个词。
- 微调就是往模型里装一个知识库。
- 上下文越长越好；窗口够大就不需要检索。
- Agent 是一种新的模型。
- 榜单高 1 分就是更强。

`hints` 和 `options` 一一对应：学员选了哪个错项，就显示那一项为什么不对；正确项写 `""`。`explain` 写清为什么对，带数字的给出算式。

## 事实

这门课的事实错误是一票否决的：有一条没核实的事实，这节课就不合并。

### 事实底稿

每章一份 `docs/facts/<章 id>.md`，由主理人先列，主笔可以补。课文里的每一条事实性断言都要能在底稿里找到：

- 定义、公式、算法步骤；
- 年份、作者、机构、论文名（历史归属）；
- 数字（参数量、数据量、分数、价格、速度）；
- 「某某方法为什么有效」这类解释。

底稿一行一条：

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 12 | 反向传播用于训练多层网络的做法由 Rumelhart、Hinton、Williams 1986 年的论文推广 | 定论 | 链接 | 开 | `training/backprop` |

- **来源**优先一手：论文、官方文档、模型卡、规范。二手解读只在没有一手时用，并注明。
- **核实**：`开` 表示实际打开来源读到了这句话的依据；`推导` 表示这是数学事实，推导写在底稿里，并且主理人自己推过一遍；`摘` 表示只看到摘要或转述。只有 `开` 和 `推导` 的才能写进课文。主笔新加的推导先标「待主理人复核」，复核过才算数。
- 「写法提醒」里要求课文写的话，如果本身是事实性断言，也要有编号条目；没有来源就改写成不需要来源的说法。
- 主笔要用底稿里没有的事实，先把它补进底稿并核实，再写进课文。拿不准的不写。

### 容易说过头的几种情况

样板课的独立核查里，数字都对，出问题的全是这几类措辞。写完自己对一遍：

- **把特例说成总是如此。** 只在某个学习率区间、某个起点、某个宽度下成立的现象，要带上条件。「超过阈值后每一步损失都变大」不对：略超阈值时前十几步照样在降。
- **把理论上的最优说成实验里的最快。** 最优固定学习率是长期看收缩最快，对具体起点，旁边的值可能少走几步。读者会在实验里撞见，课文要先说。
- **用推理时的实验给训练下结论。** 把训好的模型在算的时候改一处（比如不除以 $\sqrt{d_k}$）没出问题，说明不了训练时这么做也没问题。
- **把一种解释写成唯一原因。** 把一套矩阵换掉后答案错了，可能的原因不止一个（后面的层没见过这种输入）。只写数字支持的那部分。
- **过度解读一个系数。** 注意力权重是加权平均里的系数，不是「这个位置在输出里占的份额」，更不是「模型依据了它」。
- **定义里偷换了量。** 学习率是系数，不是步子的长度；一步的长度是学习率乘以梯度的大小。
- **把一家的做法写成所有厂商如此。** 「模型服务不记得上一轮」不是通则：模型每次调用只能用上这次输入里的内容，但有的接口可以替你把对话存在服务端。讲机制，某一家的做法注明是这一家的。
- **把省成本说成省 token。** 提示缓存让重复的前缀处理起来更便宜，输入的 token 数一个不少。
- **用同一份估算来回论证。** 逐项 token 数是从总数的差里分摊出来的，再拿它们「正好加得上」当证据就是循环论证。要论证「多出来的都是程序放进去的」，用请求体原文。
- **对算法也不拟人。** 梯度「不包含谷底在哪的信息」，不写梯度「不知道」。

### 确定程度分三档

| 档 | 课文里怎么写 |
| --- | --- |
| 定论 | 直接陈述 |
| 主流解释 | 写明「目前主流的解释是……」 |
| 有争议或未知 | 用 `<Note title="还没有定论">` 单独说，给出两边的说法 |

最容易出问题的是「为什么有效」：残差为什么好训、归一化到底起了什么作用、注意力头在「做」什么、模型有没有「理解」。这些地方宁可少说，不要把一种解释写成定论。

### 历史归属

「谁、哪一年、哪篇论文」写错最伤信誉。写法：

- 说「某某论文提出」或「由某某论文推广」，两者不一样，按底稿来。
- 有归属争议的（先后发明、独立发现），不替任何一方下结论，写清各自做了什么。
- 不写「之父」「第一个」这类说法，除非底稿里有出处。

### 会过期的数字

参数量、窗口大小、价格、榜单分数、版本号、「目前最好的模型」这类事实会过期：

- 正文尽量讲规律和数量级，不讲具体型号的具体数字。
- 一定要写的，登记在 `src/site/dated-facts.ts`（值、截至日期、来源），正文用 `<Dated id="…" />` 引用，页面上会带出截至日期。不在 MDX 里手打。
- 「最新」「目前最强」「刚刚发布」不写。

## 语气和格式

- 直接、口语化、短句。不用「让我们」「首先……其次……」「值得注意的是」这类套话，不用感叹号。
- 术语第一次出现时加粗并给一句解释，之后保持同一个叫法。英文缩写第一次出现时给中文。全课统一的叫法见 `src/site/glossary-data.ts`，新术语先查有没有。
- 中文和英文、数字之间加空格；数字和单位之间加空格：`100 ms`、`2.5 GB`；百分号不加：`80%`。大数用「万」「亿」：1.2 亿个参数。
- 用全角中文标点，引号用「」。
- 不用 emoji。
- 不拟人。模型「输出」「预测」「给出」，不「想」「知道」「觉得」；讲推理模型时的「先想再答」是术语，第一次出现要解释它实际指什么。

### MDX 里能直接用的组件

| 组件 | 用途 |
| --- | --- |
| `<Note title="…">` | 补充知识、类比、为什么是这样 |
| `<Tip title="…">` | 经验值、口算窍门 |
| `<Warn title="…">` | 常见错误 |
| `<Figure caption="…">` | 静态插图 |
| `<Quiz question options answer hints explain />` | 单选题，`answer` 是正确选项的下标（从 0 起）；答错可以重试，答对才显示解释 |
| `<Recall from question options answer explain />` | 开头的回想题，`from` 是出处那一课（`章 id/课 slug`），答错时给出回去看的链接；不算进小测数 |
| `<Guess question min max step? log? unit? format? initial? answer explain />` | 先猜一个数：拖滑块、点「揭晓答案」，再显示答案、差距和解释 |
| `<Predict question options answer explain />` | 先猜一个选项：选了就揭晓，不论对错都给解释 |
| `<Dated id="…" />` | 引用一条会过期的数字，带出「截至某年某月」 |
| `<Source kind detail? />` | 数值来源，四选一；通常放在组件里 `<Lab actions>`，见「舞台组件」 |

公式用 KaTeX：行内 `$L = -\log p$`，独立成行用 `$$ … $$`（`$$` 各占一行）。表格用 GFM 语法。

MDX 的坑：

- 正文里的 `{`、`}`、`<` 会被当成代码。要写这些字符时用行内代码或公式，或者写成 `{"<"}`。「小于 0.1」比「< 0.1」安全。
- 公式里的花括号没问题（`$W_{ij}$` 可以）。
- 组件标签的开闭要各占一行，标签不要缩进。组件属性里的字符串用 `"…"`，里面不要再出现英文双引号，中文引号用「」。
- 表格单元格里不要用竖线。

## 交互组件怎么写

组件是普通的 React 函数组件（TypeScript），状态用 `useState`，零件从 `@/lab` 导入，模型从 `@/engine` 导入。

- **一个组件讲一件事。** 两三个控件，一动就能看到这节课的核心规律。
- **初始值就有看头**，范围覆盖「太小、合适、太大」，让人能拖到出问题的地方。
- **用 `<LabNote>` 把当前状态说成人话**，出问题时换 `tone="warn"` 或 `"bad"`（「学习率 1.2：每一步都越过谷底，loss 在变大」）。
- **滑条要起作用。** 拖到两端，实验里至少有一处要变。暂时不起作用的设成 `disabled`，旁边写一句为什么。
- 任何控件拖到任何位置，都不能出现 `NaN`、`undefined` 或图形飞出画面。训练发散时 loss 是 `Infinity` 或 `NaN`，要显示成「发散」，不能显示成乱码。
- **不卡。** 主线程上一次交互的计算控制在 20 ms 以内；训练和长计算放进引擎的后台线程，带进度，能暂停、能重来。
- **手机能用。** 约 310 px 宽时自动堆叠成一列；训练类实验在中档手机上一分钟内要有看得见的进展。
- **闯关**的通过条件由引擎的真实数值判定，写在组件里一处，页面上明说（「目标：200 步内 loss 低于 2.0」）。通过后记进进度。
- **单步推演**里四种看法（图、数字、公式、代码）指的是同一步计算，数字必须相等；代码一栏放的是引擎里真正跑的那几行，不另写一份。

### 引擎

`src/engine/` 是纯 TypeScript，没有运行时依赖，浏览器（主线程或 Worker）和 Node 都能跑。组件一律 `import { … } from "@/engine"`。

**接口**

| 要做的事 | 用什么 |
| --- | --- |
| 随机数 | `rng(seed)`：`next()`、`uniform(lo, hi)`、`int(n)`、`normal(mean, std)`、`shuffle(arr)`、`choice(arr)`、`sample(n, k)`、`categorical(weights)`、`fork()` |
| 单步推演计算图、反向传播 | `new Value(x, "名字")`，运算 `add mul pow exp log tanh relu sigmoid sub div neg`；`out.backward()`；`traceGraph(out)` 交出节点（值、梯度）、边（局部导数）和拓扑顺序；`backwardSteps(out)` 交出反向的每一步 |
| 二维点分类 | `ScalarMLP([2, 8, 8, 1], rng)`（标量版，能看图）或 `MLP([2, 16, 2], rng, "relu")`（张量版，快）；数据 `moons`、`circles`、`spirals` |
| 线性 / 逻辑回归 | `new Linear(nIn, 1, rng)` 配 `mse` 或 `bceWithLogits` |
| 张量算子 | `linear add embedding takeRows layerNorm gelu relu tanh sigmoid softmax crossEntropy mse bceWithLogits causalSelfAttention`，每个都有反向；`loss.backward()`；不要梯度时包在 `noGrad(() => …)` 里 |
| 优化器 | `new SGD(params, { lr, momentum, weightDecay })`、`new AdamW(params 或分组, { lr, beta1, beta2, eps, weightDecay })`、`clipGradNorm` |
| 小 GPT | `new GPT({ vocabSize, blockSize, nLayer, nHead, nEmbd }, rng)`；`forward(ids, B, T, { targets, trace, lastOnly })`；`generate(prompt, n, rng, { temperature, topK, topP })`；`nextTokenProbs(context, 采样设置)` 给概率柱用 |
| 采样 | `nextTokenDistribution(logits, { temperature, topK, topP })`（顺序：温度 → top-k → top-p）、`sampleNext` |
| 分词 | `CharTokenizer.fromText(text)`：按 Unicode 字符，一个汉字一个 token |
| 训练循环 | `new GPTTrainer({ text, seed, model, train })`：`trainStep()`、`evaluate()`、`sample()` |
| 后台训练 | `useTrainer()`，见下 |
| 存取权重 | `saveWeights(model, { tokenizer, meta })` → `ArrayBuffer`；`loadWeights(buf)` → `{ model, tokenizer, header }` |

`forward(…, { trace: true })` 交出的 `trace`：每层的 `residIn`、`q`、`k`、`v`（形状 `[B·T, C]`，第 h 个头是第 `h·headSize` 到 `(h+1)·headSize` 列）、`scores`（softmax 前，`[B, nHead, T, T]`，看不到的位置是 `-Infinity`）、`att`（softmax 后，看不到的位置是 0）、`attnOut`、`residMid`、`mlpOut`、`residOut`，外加 `tokEmb`、`posEmb`、`final`。只在演示几个位置时开，训练时别开。

**和 PyTorch 是同一种选择**：LayerNorm eps 1e-5、带 bias、有偏方差；GELU 用 tanh 近似（`nn.GELU(approximate="tanh")`）；线性层带 bias；输入输出共享向量表；没有 dropout；初始化按 nanoGPT（权重和向量表 N(0, 0.02)，两处残差投影 N(0, 0.02/√(2·nLayer))，bias 0，LayerNorm 1 和 0）；AdamW 和 `torch.optim.AdamW` 同一个式子（解耦的权重衰减），训练器默认只对二维参数衰减 0.1，betas (0.9, 0.99)；loss 是全部位置的平均交叉熵。参数名和 nanoGPT 的 state_dict 一样。

**后台训练**

```tsx
const t = useTrainer()
t.init(
  { text, seed: 1, model: { nLayer: 2, nHead: 4, nEmbd: 48, blockSize: 32 }, train: { batchSize: 16 } },
  { reportEvery: 10, sampleEvery: 100, sampleLength: 60, maxSteps: 600 },
)
t.start() // 还有 pause、resume、reset(seed?)、step(n)、exportWeights()、loadWeights(buf)、sample(prompt, n, 采样设置)
t.state // status、step、losses（每一步的 loss）、valLosses、samples、stepsPerSec、paramCount、initialLoss、error
```

- 消息协议在 `src/engine/worker/protocol.ts`（`TrainerRequest` / `TrainerEvent`）。逻辑在 `worker/host.ts`，Node 里也能直接测。
- 训练按约 40 ms 一片跑，片与片之间让出线程，所以暂停、导出、采样最多晚一步生效。一步很慢的大模型，暂停也会跟着慢。
- 同一个种子、同一套设置，loss 曲线逐位相同；要不要采样、多久采一次，不改变曲线（采样用单独的随机流）。
- `loadWeights` 只接受同一形状、同一词表的权重，优化器状态从零开始。
- 权重格式（`serialize.ts` 文件头有逐字节说明）：`"DSNT"`、版本号、JSON 头（config、词表、meta、各张量的名字形状偏移）、补齐到 4 字节、float32 小端数据。

**能训多大**（`node scripts/bench/browser.ts` 实测，M1 Pro，Chromium 156；4× 降速近似中档手机）

| 档 | 参数 | 层 × 宽 · 上下文 · 批 | 浏览器 步/秒 | 4× 降速 步/秒 | 4× 降速 生成 字/秒 |
| --- | --- | --- | --- | --- | --- |
| XS | 2.7 万 | 2 × 32 · 32 · 8 | 78 | 18 | 605 |
| S | 5.0 万 | 2 × 44 · 32 · 16 | 24 | 5.7 | 391 |
| M | 20.6 万 | 4 × 64 · 64 · 16 | 3.0 | 0.70 | 57 |
| L | 80.5 万 | 4 × 128 · 64 · 16 | 0.92 | 0.22 | 19 |
| XS，3000 字词表 | 12.2 万 | 2 × 32 · 32 · 8 | 21 | 4.9 | 450 |

- 「亲手训练」默认用 S 一档或更小：中档手机上一分钟约 300 步，合成语料的 loss 能从 3.2 降到 0.5 左右。M 一分钟只有约 40 步。
- 中文词表大（几千个字），输出层要算 `词表 × 宽度` 次乘加，字表越大越慢：同样 2 × 32，词表从 25 变成 3000，速度掉到四分之一。
- 主线程和 Worker 一样快，但训练必须放 Worker：主线程上 S 一档每步 177 ms（4× 降速），页面会卡。
- 交互里的单次计算（一次前向、一次采样）要控制在 20 ms 内：4× 降速时 S 生成一个字约 3 ms，M 约 18 ms。

**对照测试**

- `npx vitest run src/engine`：数值梯度检查（每个算子、MLP、整个 GPT）、和 PyTorch 对照、确定性、能学会、协议、region 标记。
- 对照数据在 `src/engine/__fixtures__/`，由 `scripts/reference/make_fixtures.py` 生成。改了模型结构或这些选择后重新生成：`.venv/bin/python scripts/reference/make_fixtures.py`（需要 PyTorch 和 numpy）。测试只读 JSON，不需要 Python。
- 速度：`node scripts/bench/node.ts`、`node scripts/bench/browser.ts`、`node scripts/bench/progress.ts`，结果写在 `scripts/bench/results/`。

**代码视图的 region**：引擎里用 `// #region <名字>` / `// #endregion` 标出「刚才跑的就是这几行」。现有：`value-ops`、`value-backward`、`neuron-forward`、`scalar-sgd-step`、`backward`、`linear-forward`、`linear-backward`、`embedding`、`layer-norm`、`gelu`、`softmax`、`cross-entropy`、`mse`、`mse-backward`、`attention-head`（向量级、读得懂的单头注意力，讲解用）、`attention-scores`、`attention-softmax`、`attention-mix`、`mlp-forward`、`gpt-forward`、`block-forward`、`generate-step`、`get-batch`、`train-step`、`sgd-step`、`adamw-step`、`sample-temperature`、`sample-top-k`、`sample-top-p`、`sample-next`。名字全引擎唯一，不嵌套，每段不超过 40 行（有测试守着）。改这些行时，课里显示的代码会跟着变。

### 舞台组件

这门课自己的外框和零件在 `src/lab/`，和 kit 的 `Lab`、`Plot`、`Quiz` 一起从 `@/lab` 导入。开发服务器上的 `/dev/lab`（只在开发环境挂载，源码 `src/dev/LabDemo.tsx`）把每个组件用一个真实的小例子摆了出来，写组件前先去看一眼、照着抄。损失地形、注意力矩阵、计算图这类具体画面不在这里，在各章的 `widgets` 里做。

三个外框都放在 `<Lab>` 里面用：`<Lab>` 给标题栏，`<Source>` 放进它的 `actions`，外框自己分成几块，由 `<Lab>` 的分隔线隔开。

#### `<Source>`：数值来源

| prop | 类型 | 说明 |
| --- | --- | --- |
| `kind` | `"live" \| "precomputed" \| "recorded" \| "illustrative"` | 页面上显示「现场算 / 预计算 / 真实记录 / 示意」，规则见上文「数值来源」 |
| `detail` | `ReactNode` | 可选。点开后显示：哪个模型、哪份记录、哪些是编的 |

```tsx
<Lab title="学习率太大会怎样" actions={<Source kind="live" />}>…</Lab>
```

课程测试要求每个 `<Lab>` 里**恰好一个** `<Source>`（`src/tests/lab-rules.ts`）。示意的数字在标题栏里是警示色。

#### `<StepThrough>`：单步推演

| prop | 类型 | 说明 |
| --- | --- | --- |
| `steps` | `{ title, note?, focus? }[]` | 每步一个短标题和一句说明；`focus` 是这一步默认高亮的量 |
| `quantities` | `Record<id, { label, color? }>` | 所有会被标记的量：图例上的名字和颜色（主题分类色的名字，如 `"blue"`，默认灰） |
| `views` | `{ picture?, numbers?, formula?, code? }` | 每栏一个函数 `(step) => ReactNode`，至少两栏，少于两栏直接报错 |
| `step` / `onStepChange` | `number` / `(n) => void` | 可选，由外部控制当前步（从 0 起）；不传就自己管 |
| `defaultStep` | `number` | 自管时从哪一步开始，默认 0 |
| `label` | `string` | 整个框的读屏名称，默认「单步推演」 |

上一步 / 下一步 / 回到开头，键盘 `←` `→` `Home` `End`（焦点在框内时）；进度条每一段可以直接点。窄于 36rem 的容器（手机）一次显示一栏、上面切换；宽的时候「图」和「数字」并排，「公式」「代码」各占一整行。代码行会折行，不横向滚动；公式请用 `aligned` 拆成几行，别让一行超过手机宽度。

**联动高亮**：任何一栏里的元素都可以声明自己是哪个量——

| 在哪 | 怎么标 |
| --- | --- |
| HTML 文字 | `<Q q="grad">−14.467</Q>` |
| SVG | 元素上写 `data-q="grad"`（线、点、文字、`<g>` 都行，高亮时换成量的颜色）；要自己画高亮就用 `useLit("grad")` |
| 公式 | `<MarkedTex>` 里写 `\q{grad}{g}` |
| 代码 | `<CodeExcerpt marks={[{ q: "grad", text: "grad" }]}>`：`text` 标出每一行里的这个词（标识符按整词匹配），给 `line` 不给 `text` 标整行 |

鼠标悬停在任何一处，所有栏里同一个量一起亮；点一下固定，再点取消，换一步时取消。图例上的量是按钮，键盘和读屏从这里进。

`<CodeExcerpt>` 的 props：`source`（整个文件，`import src from "@/engine/xxx.ts?raw"`）、`region`（源码里 `// #region <名字>` … `// #endregion` 之间那段，可嵌套，内层标记不显示）、`file`（显示在上方的路径）、`highlight`（这一步讲的行，从摘录的第 1 行数起）、`marks`。区域找不到、重名、没闭合都会直接报错。纯函数 `extractRegion(source, name)` 也导出了。

```tsx
import src from "@/engine/linear.ts?raw"

<Lab title="一步梯度下降" actions={<Source kind="live" />}>
  <StepThrough
    steps={[
      { title: "算梯度", note: "w 增大一点，损失怎么变。", focus: ["grad"] },
      { title: "走一步", note: "新的 w 等于旧的 w 减学习率乘梯度。", focus: ["next"] },
    ]}
    quantities={{ grad: { label: "梯度 g", color: "amber" }, next: { label: "新的 w", color: "green" } }}
    views={{
      numbers: (s) => <p>g = <Q q="grad">{fmt(r.grad)}</Q></p>,
      formula: (s) => <MarkedTex block>{String.raw`\q{next}{w'} = w - \eta\,\q{grad}{g}`}</MarkedTex>,
      code: (s) => <CodeExcerpt source={src} region="step" file="src/engine/linear.ts" highlight={[[6], [7]][s]} marks={[{ q: "grad", text: "grad" }]} />,
    }}
  />
</Lab>
```

四栏的数字必须出自同一次计算，用同一个格式化函数，代码栏放的是真正跑的那段（`?raw` 导入，按 region 截取），不另写一份。

#### `<Challenge>`：闯关

| prop | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 全课唯一，建议 `"<章 id>/<课 slug>:<名字>"`；是存储键的一部分，改了就忘了记录 |
| `goals` | `Goal[]` | 见下表 |
| `onRestart` | `() => void` | 可选。「重来」先清掉这个闯关的记录，再调用它把实验恢复到初始状态 |
| `title` | `string` | 默认「目标」 |

| `Goal` 字段 | 说明 |
| --- | --- |
| `id` | 稳定的 id |
| `text` | 目标，带数字：「30 步以内把损失降到 0.1 以下」 |
| `met` | 现在是否达成，由组件用引擎的真实数值算好传进来（写在一处） |
| `status` | 可选，现在的情况：「现在 0.360，10 步」 |
| `hint` | 可选，卡住时点「提示」展开 |

达成一次就记下（`localStorage` 的 `descent:goals`，形状和 kit 的 `descent:done` 一样），之后数值再变也算达成，刷新后还在。达成时只是圆圈变成对勾、读屏念一句，不放彩带。

```tsx
<Challenge
  id="learning/gradient-descent:lr"
  onRestart={reset}
  goals={[{ id: "under-30", text: "30 步以内把损失降到 0.1 以下", met: steps <= 30 && loss < 0.1, status: `现在 ${fmt(loss)}`, hint: "学习率再大一点。" }]}
/>
```

#### `<Replay>`：记录回放

| prop | 类型 | 说明 |
| --- | --- | --- |
| `recordings` | `ReplayRecording[]` | 同一个任务的几份真实记录，每份是一个变体，按给的顺序排 |
| `label` | `string` | 读屏名称，默认「记录回放」 |

左边是事件时间线，一步步推进、能回退（键盘同上）；右边是当前这次调用**程序发出去的全部内容**：系统提示、工具定义、每条消息，各标 token 数，和上一次调用相比新加的标出来，上方是相对上下文窗口的用量条，每一行都能点开看原始 JSON。模型的输出（实线、底色、「模型输出」）和程序做的事（虚线、「程序」）在每一行上都分开标。总数是接口报的真实值，逐项多半是估算，`meta.tokenCounting` 里写清怎么数的；归不到任何一项的余量单列一行，叫「没法归到上面任何一项的部分」，不替服务方解释它是什么。注意右栏是请求体的原文，不等于模型实际收到的全部字符：服务方还会套自己的格式，这部分我们看不到。走到最后一步时，外框会按最后一个事件说明循环是怎么结束的（模型不再要工具，或程序叫停）。

记录格式在 `src/lab/replay-format.ts`（`descent.replay/1`，和厂商无关）：一份文件一份记录，`meta` 写模型、录制日期、录制脚本、上下文窗口；`events` 是 `request`（程序发给模型的一切）、`response`（模型的输出和用量）、`tool_run`（程序执行工具）、`tool_result`（程序把结果放回）。厂商的原始 JSON 放进 `raw`，可以裁剪，不可以改写。各条 token 数由录制脚本数（API 只给每次调用的总数），数法写在 `meta.tokenCounting`；合计和计费数之差显示为「消息格式本身」。

记录放 `public/data/<章 id>/`，录制脚本放 `scripts/data/<章 id>/`。组件里这样读：

```tsx
const state = useRecordings(["/data/agents/weather-tools.json", "/data/agents/weather-none.json"])
<Lab title="查天气的 Agent" actions={<Source kind="recorded" detail="模型 …，录制于 …" />}>
  {state.status === "ready" ? <Replay recordings={state.recordings} /> : state.status === "error" ? <LabNote tone="bad">{state.error}</LabNote> : <LabNote>载入中…</LabNote>}
</Lab>
```

`useRecordings` 会用 `parseRecording` 校验，不合格式的记录报出哪一条哪个字段错了。`src/tests/fixtures/replay.fixture.ts` 是手写的测试夹具，`meta.fixture: true`，界面上会标「不是真实记录」，不能拿来上课。

#### `<Recall>`：回想题

| prop | 类型 | 说明 |
| --- | --- | --- |
| `from` | `string` | 出处那一课，`"<章 id>/<课 slug>"`；标题从课程目录读，不在目录里测试会报错 |
| `question` / `options` / `answer` | | 同 `<Quiz>`，`answer` 从 0 起 |
| `explain` | `ReactNode` | 答对时显示 |

比 `<Quiz>` 轻：左侧一条线、标着「回想」和出处标题；答错给出「回去看《…》」的链接，可以重选。**不算进**每课至少两道 `<Quiz>`。

```mdx
<Recall from="learning/gradient-descent" question="学习率太大时 loss 会怎样？" options={["降得更快", "来回震荡甚至变大"]} answer={1} explain="每一步都越过谷底。" />
```

#### `<Dated>`：会过期的数字

`src/site/dated-facts.ts` 的 `DATED_FACTS` 是登记表：

| 字段 | 说明 |
| --- | --- |
| `value` | 页面上怎么写，带单位：「12.8 万 tokens」 |
| `asOf` | `YYYY-MM`，最后一次对着来源核对的月份 |
| `source` | `https://` 一手来源 |
| `note` | 可选，这个数到底指什么 |

正文写 `<Dated id="…" />`，显示数值和「（截至 2026 年 3 月）」，点开看说明和来源。测试检查每条都有来源和日期、MDX 里引用的 id 都登记了；没登记的 id 在页面上显示成红字。`npm run facts:stale`（默认 6 个月，`npm run facts:stale -- 3` 指定月数）列出太久没复查的条目。

## 设计守则（有自动检查）

本站用 jim-uiux 设计系统。写组件时：

- 不写色值：不用 hex、`rgb()`、`bg-white`、`text-gray-500` 这类。只用语义类名（`text-foreground`、`text-muted-foreground`、`text-faint-foreground`、`bg-background`、`bg-sunken`、`bg-muted`、`border`）和 `src/lab/colors.ts` 里的颜色变量。
- 字号只用 `text-caption`（12）、`text-small`（13）、`text-body`（14）、`text-heading`（16）。SVG 里的文字最小 12。
- 字重只用 400、500、600。
- 不用阴影，不在 `<Lab>` 里套卡片，不用 emoji（图标用 `lucide-react`）。
- 组件内部要并排布局时，用容器查询而不是窗口断点。
- 数字加 `tabular` 类。

## 三道关

1. **自动**：类型检查、课程冒烟测试、设计守卫、版面检查（`npm run audit`）、引擎对照测试、每个实验都有 `<Source>`、`dated-facts` 每条都有来源和日期。
2. **独立核查**：另一个人不看主笔的推理，只拿课文和底稿，逐条打开来源核对；公式和算例自己重算。
3. **主理人终审**：公式重推一遍，把每个实验跑一遍对读数，查归属和年份，通读语气。

事实错误在哪一关发现，都退回修改，不带着合并。每章合并时附一份核查记录：查了多少条、改了什么、留了哪些存疑。

## 提交前检查

```bash
npx tsc --noEmit
npx vitest run
npm run build
```
