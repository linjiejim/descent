# 事实底稿：计算图（`training/autograd`）

格式和规则见 [AUTHORING.md](../../AUTHORING.md) 的「事实」一节。只有「核实」一列是 `开` 或 `推导` 的才能写进课文。
主笔 2026-12-08 写；每条 `开` 的都在当天打开来源读到了后面附的原句（原句只摘短句，省略处用 …）。

来源简称：

- **Baydin**：Baydin, Pearlmutter, Radul, Siskind, "Automatic Differentiation in Machine Learning: a Survey", *Journal of Machine Learning Research* 18(153):1–43, 2018。arXiv 1502.05767，读的是 arXiv 的 PDF 全文（<https://arxiv.org/pdf/1502.05767>，用 pdftotext 转成文字）。页码是期刊排版的页码。
- **CS231n-BP**：Stanford CS231n 课程笔记「Backpropagation, Intuitions」，<https://cs231n.github.io/optimization-2/>。首页原话：「These notes accompany the Stanford CS class CS231n: Deep Learning for Computer Vision.」
- **CS231n-GC**：同一套笔记「Neural Networks Part 3: Learning and Evaluation」的「Gradient Checks」一节，<https://cs231n.github.io/neural-networks-3/>。
- **PT-tut**：PyTorch 官方教程「A Gentle Introduction to torch.autograd」，<https://docs.pytorch.org/tutorials/beginner/blitz/autograd_tutorial.html>。
- **MDN**：MDN「Number」<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number> 的「Number encoding」一节。
- **引擎**：本仓库 `src/engine/scalar.ts`（标量 `Value`、`topoOrder`、`traceGraph`、`backwardSteps`），课文里的数都由它算。
- **fit**：本课程已合并的事实底稿 `docs/facts/fit.md`（`fit/gradient-descent` 用的条目）。

## 定义、机制和来源

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 梯度下降每一步做「参数 ← 参数 − 学习率 × 梯度」；梯度是损失对每个参数的偏导排在一起，只说明脚下哪边最陡，不包含谷底在哪 | 定论 | fit 第 1、2、12 条（已合并的 `fit/gradient-descent` 用的同一条）；课程术语表「梯度」 | 开 | `<Recall>`、旁白 `hook`、第 1 章画面 |
| 2 | 直线 $\hat y = wx+b$ 配均方误差时，两个偏导 $\partial L/\partial w = \frac{2}{n}\sum(\hat y_i-y_i)x_i$、$\partial L/\partial b = \frac{2}{n}\sum(\hat y_i-y_i)$ 可以手推出来（`fit/gradient-descent` 的细究里就是这样写的） | 定论 | 推导 E；`src/content/fit/gradient-descent.mdx` 细究「偏导的式子和这一步的细账」 | 推导 | 旁白 `byhand`、第 1 章画面 |
| 3 | 深度学习模型的参数可以多到上十亿 | 定论 | [Shazeer 等，ICLR 2017](https://www.cs.toronto.edu/~hinton/absps/Outrageously.pdf#page=1)，摘要和 §5.2，稀疏混合专家层最多有 1370 亿个参数。Baydin §2.1 引了这篇论文 | 开 | 旁白 `many`（「成千上万，甚至上亿个」） |
| 4 | 手工推导导数费时、容易出错 | 定论 | Baydin 第 1 节（第 2 页）：「Manual differentiation is time consuming and prone to error.」 | 开 | 旁白 `many` |
| 5 | 数值求导（「挪一点点」）：$\partial f/\partial x_i \approx \big(f(x+he_i)-f(x)\big)/h$；求 n 维梯度要做 O(n) 次函数计算（每个参数多算一遍），还要小心选 h | 定论 | Baydin 2.1 节式 (1)（第 4 页）：「the disadvantages of performing O(n) evaluations of f for a gradient in n dimensions and requiring careful consideration in selecting the step size h」 | 开 | 旁白 `nudge`、`count`，课文「挪一点点来核对」，小测 2 |
| 6 | 数值求导是近似，误差来自截断（h 不是真的为 0）和舍入（计算机精度有限）；h 变小时截断误差趋于 0，舍入误差变大并占主导 | 定论 | Baydin 2.1 节（第 4–6 页）：「Truncation error is the error of approximation, or inaccuracy, one gets from h not actually being zero. It is proportional to a power of h.」「Truncation error tends to zero as h → 0. However, as h is decreased, round-off error increases and becomes dominant (Figure 3).」 | 开 | 旁白 `count`（「只是近似」），实验二的提示、细究「为什么 h 不是越小越好」 |
| 7 | 两边各挪一次的中心差分 $\big(f(x+h)-f(x-h)\big)/2h$，截断误差从 O(h) 降到 O(h²) | 定论 | Baydin 式 (2)（第 6 页）：「… + O(h²)」「one effectively moves the truncation error from first-order to second-order in h」；CS231n-GC：「the first formula has an error on order of O(h), while the second formula only has error terms on order of O(h^2)」 | 开 | 细究「为什么 h 不是越小越好」 |
| 8 | CS231n 的笔记建议核对梯度时用中心差分，h 实践中约 1e-5，并提醒 h 不是越小越好 | 定论 | CS231n-GC：「Use the centered formula」「h is a very small number, in practice approximately 1e-5 or so」「Be careful with the step size h. It is not necessarily the case that smaller is better」 | 开 | 细究「为什么 h 不是越小越好」 |
| 9 | 核对梯度（gradient check）就是拿解析的梯度和数值估的梯度比 | 定论 | CS231n-GC：「In theory, performing a gradient check is as simple as comparing the analytic gradient to the numerical gradient.」 | 开 | 课文「常拿它核对自己写的求导对不对」 |
| 10 | 数值求导用在机器学习上的主要障碍是 O(n) 的计算量，而不是近似误差（神经网络对近似误差有容忍度） | 主流解释 | Baydin 2.1 节（第 7 页）：「The O(n) complexity of numerical differentiation for a gradient in n dimensions is the main obstacle to its usefulness in machine learning … In contrast, approximation errors would be tolerated in a deep learning setting」 | 开 | 课文「参数一多，这个办法太慢」，小测 2。写法提醒 1 |
| 11 | 反向模式的自动微分分两段：先把原来的计算前向跑一遍，填出中间变量并把依赖关系记进计算图；再从输出往输入反向传导数 | 定论 | Baydin 3.2 节（第 12 页）：「In the first phase, the original function code is run forward, populating intermediate variables vi and recording the dependencies in the computational graph through a book-keeping procedure. In the second phase, derivatives are calculated by propagating adjoints v̄i in reverse, from the outputs to the inputs.」 | 开 | 旁白 `name`、`fwd`、`record`、`start`、`sweep`，课文开头，细究 |
| 12 | 常用的深度学习框架（Theano、TensorFlow、Caffe、CNTK 先搭图再执行；autograd、Chainer、PyTorch 按程序的运行记录做反向模式自动微分）都提供这种求导 | 定论 | Baydin 4.2 节（第 17–18 页）：「Modern deep learning frameworks provide differentiation capability in one way or another」「In mainstream frameworks including Theano, TensorFlow, Caffe, and CNTK the user first constructs a model as a computational graph」「autograd, Chainer, and PyTorch provide truly general-purpose reverse mode AD」 | 开 | 旁白 `name`（「常用的深度学习框架用另一种办法：把计算记成一张图……」） |
| 13 | PyTorch 的 autograd 把数据和执行过的运算记成一张有向无环图，从根（输出）追到叶（输入），用链式法则算梯度；PyTorch 里做这件事的部分叫 `torch.autograd`，是它的自动微分引擎 | 定论 | PT-tut：「torch.autograd is PyTorch's automatic differentiation engine that powers neural network training.」「Conceptually, autograd keeps a record of data (tensors) & all executed operations」「By tracing this graph from roots to leaves, you can automatically compute the gradients using the chain rule.」 | 开 | 旁白 `name`，细究（「PyTorch 里做这件事的部分叫 autograd」） |
| 14 | 标量输出（比如损失）时，反向模式走一遍就得到对全部输入的偏导 | 定论 | Baydin 3.2 节（第 12 页）：「In the extreme case of f : Rn → R, only one application of the reverse mode is sufficient to compute the full gradient」 | 开 | 旁白 `name`、`once`，课文，小测 2，小结 |
| 15 | 按运算次数计，标准反向模式求标量损失的全部梯度，有一个与参数个数无关的常数倍上界。课程 `backwardSteps` 为教学每步复制全图的梯度快照，另有开销 | 定论 | [Baydin §3.2](https://www.jmlr.org/papers/volume18/17-468/17-468.pdf#page=13) 的 $m\,c\,\mathrm{ops}(f)$，标量输出取 $m=1$。[Griewank 与 Walther 原书 §3.3](https://epubs.siam.org/doi/book/10.1137/1.9780898717761) 式 (3.14) 给出不同成本口径下的上界，比较函数和逆向乘积一起求的工夫与单算函数的工夫 | 开 | 旁白 `once`，细究，小测 2 |
| 16 | 自动微分算的是导数在某一点的数值，不是导数的表达式；没有差分的步长误差，只剩浮点舍入（本引擎在 tanh 饱和处也会因输出舍成 1 而得到 0，如 z = 20：引擎给 0，解析值约 1.7 × 10⁻¹⁷）；不可导的点（如 ReLU 的 0）按约定取值 | 定论 | Baydin 第 1 节（第 2–3 页）：「compute derivatives through accumulation of values during code execution to generate numerical derivative evaluations rather than derivative expressions. This allows accurate evaluation of derivatives at machine precision」；图 2 的说明：自动微分「is as accurate as symbolic differentiation」，图中标「Exact」 | 开 | 旁白 `exact`、`notFormula`，小结 |
| 17 | 一切数值计算最终都由有限几种基本运算组合而成，它们的导数都是已知的；把它们的导数按链式法则组合起来，就是整个计算的导数 | 定论 | Baydin 第 3 节（第 8 页）：「All numerical computations are ultimately compositions of a finite set of elementary operations for which derivatives are known … and combining the derivatives of the constituent operations through the chain rule gives the derivative of the overall composition.」 | 开 | 旁白 `local`（「导数是现成的」） |
| 18 | 基本运算的计算过程可以画成计算图，用来看中间变量之间的依赖关系 | 定论 | Baydin 第 3 节（第 8 页）：「Figure 4 shows the given trace of elementary operations represented as a computational graph (Bauer, 1974), useful in visualizing dependency relations between intermediate variables.」 | 开 | 旁白 `graph`，课文，术语「计算图」 |
| 19 | 边跑边记的图（本课引擎、PyTorch）只依赖这一次运行的记录，不管走的是哪条分支；先搭图再执行的框架（Baydin 4.2 节）不是这样。按当次路径求导，在分支交界处可能得不到原函数的导数（如按正负分支算绝对值，0 处单条路径的斜率不是整体导数）。PyTorch 每次从头重建这张图 | 定论 | Baydin 第 3 节（第 9 页）：「any numeric code will eventually result in a numeric evaluation trace … regardless of the specific control flow path that was taken during execution」；PT-tut：「the graph is recreated from scratch; after each .backward() call, autograd starts populating a new graph. This is exactly what allows you to use control flow statements in your model」 | 开 | 旁白 `record`（「记下的，是这一次实际算过的步骤」）、`notFormula`，「代价和失效方式」第 2 条 |
| 20 | 课程引擎的 `Value` 每做一步运算就新建一个节点，记下运算种类、输入，以及输出对每个输入的局部导数（前向时就定下）；`traceGraph` 交出节点、边（局部导数）和拓扑顺序 | 定论 | 引擎 `scalar.ts`：「Each operation records, at forward time, the local derivative of its output with respect to each input (∂out/∂in).」`localGrads[i] = ∂this / ∂inputs[i], fixed at forward time` | 开 | 旁白 `record`、`edges`，实验一 |
| 21 | 局部导数：一小步的输出对它的某个输入的偏导，即这个输入挪一点点，这一步的结果变多快。CS231n 叫它 local gradient | 定论 | 推导 A；CS231n-BP：「Every gate in a circuit diagram gets some inputs and can right away compute two things: 1. its output value and 2. the local gradient of its output with respect to its inputs.」 | 开、推导 | 旁白 `local`，课文，术语「局部导数」 |
| 22 | 各种小步的局部导数：加法对每个输入都是 1；乘法对一个输入是另一个输入的值；$\tanh$ 是 $1-\tanh^2$，即 1 减输出的平方；平方 $a^2$ 是 $2a$，两倍的输入（一般幂 $a^k$ 的 $k a^{k-1}$ 要限定定义域和可导点，课文不用） | 定论 | 推导 A；CS231n-BP「Patterns in backward flow」：加法门「distributes it equally to all of its inputs」，乘法门「Its local gradients are the input values (except switched)」；引擎 `value-ops`：`[1, 1]`、`[o.data, this.data]`、`[1 - t * t]`、`[k * this.data ** (k - 1)]` | 开、推导 | 旁白 `addRule`、`mulRule`、`tanhRule`、`powRule`，课文细究的表，小结，`<Predict>` |
| 23 | 每个门只管自己：算自己的输出和局部导数，不用知道整个电路长什么样 | 定论 | CS231n-BP：「Notice that backpropagation is a beautifully local process.」「the gates can do this completely independently without being aware of any of the details of the full circuit」 | 开 | 旁白 `alone` |
| 24 | 反向从输出开始，输出对自己的导数是 1 | 定论 | 推导 B；Baydin 3.2 节（第 12 页）：「starting with v̄5 = ȳ = ∂y/∂y = 1」；引擎 `value-backward` 第一行 `this.grad = 1` | 开、推导 | 旁白 `start`，实验一反向第 1 步 |
| 25 | 反向时每个节点把自己的梯度乘上每条入边的局部导数，加到那个输入的梯度上；这就是链式法则：一条路上的局部导数连乘 | 定论 | 推导 B；CS231n-BP：backpropagation 是「a way of computing gradients of expressions through recursive application of chain rule」，门收到梯度后「should take that gradient and multiply it into every gradient it normally computes for all of its inputs」；引擎 `value-backward`：`node.inputs[j].grad += node.localGrads[j] * node.grad` | 开、推导 | 旁白 `sweep`、`reach`、`chain`，课文细究，小结 |
| 26 | 一个节点的结果被用在几处（分叉），它的梯度是各处送回来的加起来（多元链式法则）；写代码时要用 `+=` 累加，用 `=` 会把前一份覆盖掉。覆盖后结果不一定错：引擎复算 a×1 + a×0，a 先后收到 0、1，累加和只留最后一份都是 1；本课 e × e 两份都非零，覆盖后只剩一半 | 定论 | 推导 C；CS231n-BP：「Gradients add up at forks. … This follows the multivariable chain rule in Calculus, which states that if a variable branches out to different parts of the circuit, then the gradients that flow back to it will add.」「we must be careful to use += instead of = to accumulate the gradient on these variables (otherwise we would overwrite it)」；Baydin 3.2 节：$\bar v_0 = \bar v_2\,\partial v_2/\partial v_0 + \bar v_3\,\partial v_3/\partial v_0$ | 开、推导 | 旁白 `twice`、`two`、`sum`，`<Predict>`，小测 3，「代价和失效方式」第 4 条，小结 |
| 27 | 反向按前向的倒序（拓扑顺序倒过来）处理节点：轮到一个节点时，用到它的节点都已经送完，它的梯度已经齐了 | 定论 | 推导 D；引擎 `topoOrder`（「Inputs before the nodes that use them; the root is last.」）和 `backward` 倒序遍历 | 推导 | 课文细究 |
| 28 | 本课引擎在前向就算好并存下每条边的局部导数，反向直接读。别的实现可以按需保存前向的信息，也可以到反向时重算 | 定论 | 引擎 `scalar.ts` 的 `localGrads`；[CS231n-BP 的 Cache forward pass variables](https://cs231n.github.io/optimization-2/#backprop-in-practice-staged-computation)；[PyTorch 官方 checkpoint 文档](https://docs.pytorch.org/docs/main/utils/checkpoint.html) 的 Activation checkpointing 段 | 开 | 旁白 `memory`，「代价和失效方式」第 1 条，术语「前向」 |
| 29 | 把反向模式自动微分用在「网络的误差作为权重的函数」上，就是反向传播；反向传播是自动微分的一个特例 | 定论 | Baydin 4.2 节（第 17 页）：「the backpropagation algorithm is only a special case of AD: by applying reverse mode AD to an objective function evaluating a network's error as a function of its weights, we can readily compute the partial derivatives needed for performing weight updates」 | 开 | 课文细究（「用在神经网络的损失上，就是下一节的反向传播」） |
| 30 | 自动求导也叫自动微分（automatic differentiation，又名 algorithmic differentiation） | 定论 | Baydin 第 1 节（第 2 页）：「(4) automatic differentiation, also called algorithmic differentiation」；PT-tut 把 `torch.autograd` 叫「automatic differentiation engine」 | 开 | 课文细究，术语「自动求导」 |
| 31 | ReLU（$\max(0,a)$）在 0 这一点没有导数（左导数 0、右导数 1）；课程引擎约定这时局部导数取 0 | 定论 | 推导 F；引擎 `value-ops` 的 `relu`：`[this.data > 0 ? 1 : 0]` | 推导、开 | 「代价和失效方式」第 3 条 |
| 32 | 浏览器里的 JavaScript Number 是 IEEE 754 双精度浮点数，约 15 到 17 位有效数字 | 定论 | [ECMAScript 的 Number 类型](https://tc39.es/ecma262/#sec-ecmascript-language-types-number-type) 规定 binary64；MDN「Number encoding」：「The JavaScript Number type is a double-precision 64-bit binary format IEEE 754 value」「or about 15 to 17 significant decimal digits; arithmetic above that level of precision is subject to rounding」 | 开 | 细究「为什么 h 不是越小越好」，实验二的 `<Source>` |
| 33 | 梯度的意思：参数挪一点点 Δ，损失大约变化「梯度 × Δ」；梯度为负，参数变大时损失变小 | 定论 | 导数的定义（一阶近似）；fit 第 2 条 | 推导 | 旁白 `mean`，课文，小测 1 |
| 34 | 本例神经元只有一个输入，先算 $wx+b$，再用 $\tanh$ 得到预测。一般的全连接神经元先把各输入乘对应权重并求和，加上偏置，再应用激活函数。实数上的 $\tanh$ 输出在 −1 和 1 之间 | 定论 | [CS231n 的 Modeling one neuron](https://cs231n.github.io/neural-networks-1/#modeling-one-neuron) 给出加权求和；本例见 `neuronLoss`，范围见推导 A | 开、推导 | 旁白 `neuron`，第 2 章画面，课文实验一 |

写法提醒：

1. 第 10 条：「挪一点点」的毛病，课文和旁白都先说「每个参数要多算一遍」，再说「只是近似」。不要写成「数值求导不准，所以没人用」：Baydin 明说近似误差在深度学习里可以容忍，真正的障碍是计算量。课文写的是「参数一多，这个办法太慢，常拿它来核对」。
2. 第 15 条：c < 6 是 Griewank 和 Walther 的结论，我只读到 Baydin 的转述，课文写「按 Griewank 和 Walther 的分析（Baydin 等人 2018 年的综述转述）」。旁白只说「几倍」「参数再多，也还是这几倍」，不说具体的数。这个倍数指运算次数，不是墙上时间；也不是说反向一定比前向慢几倍。
3. 第 12 条：旁白说「常用的深度学习框架用另一种办法：把计算记成一张图，再沿着图往回走一遍」。「记成一张图」同时涵盖先搭图（TensorFlow 1、Theano）和边跑边记（PyTorch）两种；旁白后面说「课程的引擎边算边记」，只说本课程的引擎，不说所有框架都边跑边记。
4. 第 16 条的「精确」：只差浮点数的舍入，不是数学上的精确无误差。旁白和小结都带上「精确到计算机的舍入」。
5. 第 19 条：「记下的是这一次实际算过的步骤」只说本课程引擎（和 PyTorch 这种边跑边记的框架）；课文「代价和失效方式」第 2 条说「代码里有分支时，图里只记下实际走过的那条」。
6. 本课「反向」指反向那一遍（backward pass），不另起「反向传播」的术语：反向传播留给下一节 `training/backprop`，这里只在细究里点名「用在神经网络的损失上，就是下一节的反向传播」（第 29 条）。
7. 「梯度」在全片只指「损失对某个量的偏导」：节点的梯度 = ∂L/∂节点。局部导数是另一个词，指一小步的输出对它的输入的偏导。两者不混用。
8. 叫法沿用已合并的课：参数 w、b，预测 ŷ，误差 e = ŷ − y（`fit/loss`：误差是预测减真实值），损失 L，梯度，学习率。神经元的「权重」「偏置」按 OUTLINE 的 `neurons/neuron`，那一课合并后对一遍。

## 实验和片子里的数（代码算，测试守着）

全部由 `src/widgets/training/autograd.ts` 用课程引擎当场算；测试在 `src/widgets/training/autograd.test.tsx`（实验、课文）和 `src/films/training/autograd/film.test.ts`（片子）。格式化统一用 `format.ts` 的 `fv`（最多三位小数，去掉末尾的 0）。

| # | 数 | 怎么算 | 测试 |
| --- | --- | --- | --- |
| N1 | 神经元：x = 2，w = 0.5，b = −0.5，目标 y = 1（演示挑的数） | `NEURON` | 断言 |
| N2 | 前向：wx = 1，z = 0.5，ŷ = tanh 0.5 ≈ 0.462，e = ŷ − 1 ≈ −0.538，L = e² ≈ 0.289 | `runAutograd("pow")` | 断言 `fv` 后的字符串 |
| N3 | 局部导数：wx 对 w 是 x = 2，对 x 是 w = 0.5；两个加法都是 1；tanh 是 1 − ŷ² ≈ 0.786；平方是 2e ≈ −1.076 | `edgesInto` | 断言，并断言和 1 − ŷ²、2e 相等到 1e−15 |
| N4 | 反向：L 的梯度 1；e、ŷ、−y 都是 −1.076；z、wx、b 都是 −0.846；w 是 −1.692；x 是 −0.423 | `backwardSteps` | 断言 |
| N5 | w 的梯度为 $2e \cdot 1 \cdot (1-\hat y^2) \cdot 1 \cdot x$。三位小数的读数重乘得 −1.691472，取三位是 −1.691。按未取整的值相乘得 −1.692066969…，取三位是 −1.692。片中连乘的两个因子各显示五位小数，重乘得 −1.692078633，同样显示为 −1.692 | 推导 B | 断言到 1e−14；片中显示值经复核重算 |
| N6 | 引擎的梯度和中心差分（h = 1e−6）对 w、b、x 都相对差 1e−8 以内 | `lossAt` | 断言 |
| N7 | 写成 e × e：L 的两条入边局部导数都是 e ≈ −0.538，e 收到两份，梯度 2e ≈ −1.076，所有节点的梯度和写成 e² 时一样；只留一份是 −0.538（一半） | `runAutograd("mul")` | 断言 |
| N8 | 片子的分叉：s = a + a，a = 3，s = 6。两条边局部导数都是 1，各送回 1，a 的梯度是 2 | `fork()` | 断言 |
| N9 | 实验二（复核运行于 Node.js 22）：w 挪 h = 10⁻³，估 ≈ −1.688，相对误差 2.4 × 10⁻³（b 是 1.2 × 10⁻³）；h = 10⁻¹ 时相对误差约 22%；滑条整数次幂里 w 在 10⁻⁸、10⁻⁹ 并列最小（2.25 × 10⁻⁸），课文取较大的 10⁻⁸；两个读数（−1.692066931 对 −1.692066969）前 8 位相同（按显示的十位读数逐位比，不是相对误差折算）。b 在 10⁻⁸ 最小，10⁻⁹ 时前 6 位相同。曲线（每四分之一数量级一点，57 点）w 最低点 h ≈ 3.2 × 10⁻⁹，b ≈ 1.8 × 10⁻⁹；小 h 一侧逐档会起伏（w 的 10⁻¹² 到 10⁻¹³ 误差反而降）。h = 10⁻¹⁵ 时约 1.6%。[ECMAScript 的 Math.tanh](https://tc39.es/ecma262/#sec-math.tanh) 允许实现近似，最低点会随实现变化。另用 JavaScriptCore 复算，w 的滑条仅 10⁻⁸ 最低，b 的曲线最低点在 10⁻⁸ | `nudged`、`relError`、`errorCurve` | 断言 U 形（10⁻¹ 到 10⁻⁷ 逐级变小、最小值在 10⁻¹⁰ 到 10⁻⁶ 之间、两端大于 10⁻³）和课文引用的字符串 |
| N10 | 小测 1：z 的梯度 −0.846，z 增大 0.001，损失按一阶近似减少 0.000846（预测）；用引擎实际重算（b 加 0.001）减少 0.000845（实算 0.00084502，差在 5 × 10⁻⁶ 以内） | `lossAt` | 断言 |
| N11 | 片子第 5 章「换一组数」：x = −1、目标 y = −0.5（同样的 w、b），重新前向、反向 | `runAutograd("pow", OTHER)` | `film.test.ts` 对比五个前向显示值和 w 的梯度与第一组的差异，只对五个前向显示值检查 NaN 和 Infinity |

## 推导

### 推导 A：几种小步的局部导数（第 21、22、34 条）

局部导数是一小步的输出对它的一个输入的偏导，其他输入当常数。

- 加法 $u = a + c$：$\partial u/\partial a = 1$，$\partial u/\partial c = 1$。
- 乘法 $u = a\,c$：$\partial u/\partial a = c$，$\partial u/\partial c = a$。对一个输入的局部导数就是另一个输入的值。
- 平方 $u = a^2$：$du/da = 2a$，两倍的输入。一般幂 $a^k$ 的 $k\,a^{k-1}$ 只在定义域内、可导点上成立（如 $k=1/2$ 时负底数无实数值，$a=0$ 处无有限导数），课文不用。
- $\tanh$：$\tanh a = \dfrac{e^a - e^{-a}}{e^a + e^{-a}}$。记 $p = e^a + e^{-a}$、$q = e^a - e^{-a}$，则 $p' = q$、$q' = p$，
  $\dfrac{d}{da}\tanh a = \dfrac{q'p - qp'}{p^2} = \dfrac{p^2 - q^2}{p^2} = 1 - \tanh^2 a$。所以 $\tanh$ 的局部导数是 1 减输出的平方，只用到输出本身。又因为 $|q| \lt p$，$\tanh a$ 总在 −1 和 1 之间。

### 推导 B：一条路上连乘就是链式法则（第 24、25 条，N5）

一个量对它自己的导数是 1。对一串套在一起的函数 $L = f_5(f_4(f_3(f_2(f_1(w)))))$，链式法则给出 $dL/dw = f_5' \cdot f_4' \cdot f_3' \cdot f_2' \cdot f_1'$，每个因子在这一次前向算出的值上取。本课默认的平方写法 $L=e^2$，从 L 到 w 只有一条路 $w \to wx \to z \to \hat y \to e \to L$：

$$\frac{\partial L}{\partial w} = \frac{\partial L}{\partial e}\cdot\frac{\partial e}{\partial \hat y}\cdot\frac{\partial \hat y}{\partial z}\cdot\frac{\partial z}{\partial (wx)}\cdot\frac{\partial (wx)}{\partial w} = 2e\cdot 1\cdot(1-\hat y^2)\cdot 1\cdot x .$$

反向从 1 出发，每到一个节点乘上一条边的局部导数，到 w 时乘下来的正是这一串，所以反向那一行（收到的 × 局部导数）一步一步做的就是链式法则。代入：$2e = 2(\tanh 0.5 - 1) \approx -1.07577$，$1-\hat y^2 \approx 0.78645$，$x = 2$，乘积 $\approx -1.69207$。

### 推导 C：分叉处相加（第 26 条，N7、N8）

一个值 $v$ 通过 $u_1, \dots, u_k$ 几处影响 $L$ 时，多元链式法则给出 $\dfrac{\partial L}{\partial v} = \sum_j \dfrac{\partial L}{\partial u_j}\dfrac{\partial u_j}{\partial v}$。

- $s = a + a$：两条边，局部导数都是 1，$\partial s/\partial a = 1 + 1 = 2$。只留一份得 1。
- $L = e \times e$：乘法对第一个输入的局部导数是第二个输入 $e$，对第二个输入是第一个输入 $e$，两份相加 $e + e = 2e$，和 $L = e^2$ 的局部导数 $2e$ 一样，所以往前的每个节点收到的也都一样。只留一份得 $e$，是正确值的一半。
- 引擎的 `+=` 就是这个求和：同一个输入出现几次，就累加几次。

### 推导 D：为什么按拓扑顺序倒着走（第 27 条）

拓扑顺序里，每个节点排在用到它的所有节点之前。倒着走时，轮到节点 $v$，所有用到 $v$ 的节点都已经处理过，它们都已经把自己的份额加到了 $v$ 的梯度上；而 $v$ 的梯度只来自用到它的节点（推导 C），所以这时 $v$ 的梯度已经齐了，可以往下送。引擎的 `topoOrder` 是深度优先的后序，输入先于用到它的节点，满足这个要求。

### 推导 E：直线配均方误差的两个偏导（第 2 条）

$L = \frac{1}{n}\sum_i (wx_i + b - y_i)^2$。对 $w$ 求导，每一项是 $2(wx_i + b - y_i)\cdot x_i$；对 $b$ 是 $2(wx_i+b-y_i)\cdot 1$。求平均得 $\frac{2}{n}\sum(\hat y_i - y_i)x_i$ 和 $\frac{2}{n}\sum(\hat y_i - y_i)$。（`fit/gradient-descent` 细究里的式子。）

### 推导 F：ReLU 在 0 处（第 31 条）

$\mathrm{relu}(a) = \max(0, a)$。$a \lt 0$ 时为 0，导数 0；$a \gt 0$ 时为 $a$，导数 1。在 $a = 0$ 处，左导数 $\lim_{h\to0^-}(\max(0,h) - 0)/h = 0$，右导数是 1，两者不等，所以没有导数。引擎在 `this.data > 0` 不成立时给 0，这是约定，不是导数。

### 推导 G：为什么 h 有一个最好的值（第 6 条，N9）

前向差分 $D(h) = (L(w+h) - L(w))/h$。泰勒展开 $L(w+h) = L(w) + hL'(w) + \tfrac{h^2}{2}L''(\xi)$，所以 $D(h) - L'(w) = \tfrac{h}{2}L''(\xi)$：截断误差和 h 成正比（N9 里 10⁻¹ 到 10⁻⁷ 每缩小十倍，相对误差也约缩小十倍：0.215、0.0236、0.00238……）。另一方面，$L(w+h)$ 和 $L(w)$ 各带着约 $\varepsilon\,|L|$ 的舍入误差（$\varepsilon = 2^{-52} \approx 2.2\times10^{-16}$，MDN），相减后再除以 h，舍入带来的误差约是 $\varepsilon|L|/h$，h 越小越大。两项之和在 $h \approx \sqrt{\varepsilon|L|/|L''|}$ 附近最小，这里约 $10^{-8}$ 量级，和 N9 实测的最好值一致。这是数量级的估计，实测曲线在小 h 一侧有锯齿（舍入误差的大小随具体的数跳动）。
