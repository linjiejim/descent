import type { GlossaryEntry } from "jim-learn/kit/config"

/*
 * Every term the course uses. The page (<GlossaryPage>) and the ⌘K terms are jim-learn/kit's; the entries are this
 * course's. An entry may carry `textEn` once the course has English. Entries are grouped by chapter, in course order,
 * each group under a comment naming its chapter, so lessons written in parallel add to their own group.
 */
export const GLOSSARY: GlossaryEntry[] = [
  // ---- 1.1 模型、损失与梯度下降（fit）· model ----
  { term: "模型", en: "Model", text: "用输入给出预测或其他结果的计算规则。输入和结果都可以是一个数或一组数。这一节用带参数的函数做模型，训练时调参数的值。", lesson: "fit/model" },
  { term: "函数", en: "Function", text: "每个允许的输入都恰好对应一个输出。比如直线 ŷ = wx + b，固定 w 和 b 后，给一个 x 就有一个对应的 ŷ。", lesson: "fit/model" },
  { term: "预测", en: "Prediction, ŷ", text: "模型对一个输入算出的输出。在直线这个例子里，它是对点的真实值 y 的猜测，写作 ŷ，读作「y 帽」。", lesson: "fit/model" },
  { term: "参数", en: "Parameter", text: "模型的式子里能调的数，像旋钮。直线 ŷ = wx + b 有两个：w 是 x 增加 1 时预测的变化量，b 是 x = 0 时的预测。在这节的实验里，训练只改这两个参数的值。", lesson: "fit/model" },
  { term: "学习", en: "Learning, training", text: "用数据得到或改进模型的过程，也叫训练。在这节的实验里，学习是用数据一步步改 w 和 b 的值。", lesson: "fit/model" },
  { term: "线性回归", en: "Linear regression", text: "给每个输入配一个权重，把各项乘积相加，再加一个偏置，作为预测。用数据去找这些权重和偏置，就是这里的线性回归。只有一个输入时就是一条直线 ŷ = wx + b。", lesson: "fit/model" },
  // ---- end fit/model ----
  // ---- 1.1 模型、损失与梯度下降（fit）· loss ----
  { term: "误差", en: "Error", text: "一个数据点上，模型的预测减去真实值（ŷ − y）。直线比点高时是正的，比点低时是负的。", lesson: "fit/loss" },
  { term: "损失", en: "Loss", text: "衡量模型错了多少的数，越小越好。比如一个点的平方损失是预测减真实值再平方。把整批点的平方损失取平均，就是均方误差。训练时用损失来决定参数怎么调。", lesson: "fit/loss" },
  { term: "均方误差", en: "Mean squared error, MSE", text: "每个误差先平方再求平均：(1/n)Σ(ŷᵢ − yᵢ)²。不会正负抵消；一个误差变成两倍，它这一项变成四倍，所以对离得远的点很敏感。", lesson: "fit/loss" },
  { term: "平均绝对误差", en: "Mean absolute error, MAE", text: "每个误差先取绝对值再求平均：(1/n)Σ|ŷᵢ − yᵢ|。一个误差变成两倍，它这一项只变成两倍。离得很远的点不会像在均方误差里那样被平方放大；本课的实验里，一个点往下挪过一段以后，这种损失下最好的直线就不再动。", lesson: "fit/loss" },
  { term: "损失地形", en: "Loss landscape", text: "把每一组参数的损失画出来得到的「地形」。两个参数时可以画成等高线图，最低处叫谷底，是这种损失下最好的参数。", lesson: "fit/loss" },
  { term: "离群点", en: "Outlier", text: "离同一批数据里别的点特别远的点，常常是坏数据，比如记错了的数。均方误差最好的直线可能被它明显拉走。", lesson: "fit/loss" },
  { term: "最小二乘法", en: "Least squares", text: "让误差的平方和最小来定参数的做法。直线配均方误差时，最好的 w、b 可以用公式直接解出来。", lesson: "fit/loss" },
  // ---- end fit/loss ----
  // ---- 1.1 模型、损失与梯度下降（fit）· gradient-descent ----
  { term: "梯度下降", en: "Gradient descent", text: "反复沿梯度的反方向走一小步来降低损失：参数 ← 参数 − 学习率 × 梯度。", lesson: "fit/gradient-descent" },
  { term: "学习率", en: "Learning rate, η", text: "决定梯度下降每一步迈多大的系数：步长 = 学习率 × 梯度的大小。不是越大学得越快：太小走得慢，太大会在弯得最急的方向上越过谷底，甚至发散。", lesson: "fit/gradient-descent" },
  { term: "收敛", en: "Convergence", text: "一步步走下来，参数稳定地靠近最低点，损失不再明显下降。", lesson: "fit/gradient-descent" },
  { term: "发散", en: "Divergence", text: "学习率超过一条界线（由弯得最急的方向决定）时，在这个方向上每一步都越过谷底，而且越跳越远，损失迟早越来越大。", lesson: "fit/gradient-descent" },
  { term: "条件数", en: "Condition number, κ", text: "损失地形上弯得最急和弯得最缓的两个方向，弯曲程度之比。山谷越狭长，这个比值越大，固定学习率的梯度下降越慢。", lesson: "fit/gradient-descent" },
  // ---- end fit/gradient-descent ----
  // ---- 1.1 模型、损失与梯度下降（fit）· sgd ----
  { term: "小批量", en: "Mini-batch", text: "每一步只拿来算梯度的一小把数据，从全部数据里随机抽出。用它的梯度走一步，这一步的计算比把全部数据算一遍便宜得多。", lesson: "fit/sgd" },
  { term: "批大小", en: "Batch size", text: "一个小批量里有几条数据。批越大，算出的梯度越准；批只占数据集很小一部分时，大致只按批大小的平方根变准，每一步的计算却按批大小增加。", lesson: "fit/sgd" },
  { term: "随机梯度下降", en: "Stochastic gradient descent, SGD", text: "每一步随机抽一小批数据，用它的梯度代替全部数据的梯度走一步。在同一个位置等机会地抽一批，单次可能偏，所有抽法平均起来正好是全部数据的梯度。", lesson: "fit/sgd" },
  { term: "轮", en: "Epoch", text: "把全部训练数据完整用过一遍。训练集有 n 条数据、批大小为 B 时，若保留不足一批的尾批，一轮的步数为 n/B 向上取整。本课的批大小都整除 12，一轮正好走 12/B 步。常见的做法是每一轮开始先把数据打乱。", lesson: "fit/sgd" },
  { term: "学习率衰减", en: "Learning-rate decay", text: "随着训练让学习率逐步变小，压小后面每一步更新里的扰动。在本课的数据上，小批的梯度到了谷底也不为零，学习率不变参数就停不稳；起始合适时，前面大、后面小，通常既走得快又停得稳。", lesson: "fit/sgd" },
  // ---- end fit/sgd ----
  // ---- 3.2 注意力（attention）----
  { term: "查询", en: "Query, q", text: "一个位置的向量乘上查询矩阵 W^Q 得到的向量，说的是「这个位置在找什么」。它和每个位置的键做点积，算出该从哪里取。", lesson: "attention/qkv" },
  { term: "键", en: "Key, k", text: "一个位置的向量乘上键矩阵 W^K 得到的向量，说的是「这个位置是什么」。别的位置的查询和它做点积，决定它分到多少权重。", lesson: "attention/qkv" },
  { term: "值", en: "Value, v", text: "一个位置的向量乘上值矩阵 W^V 得到的向量，说的是「这个位置被取走时交出去什么」。注意力的输出是各位置的值按权重的加权平均。", lesson: "attention/qkv" },
  { term: "自注意力", en: "Self-attention", text: "同一个序列里的位置互相取信息：按权重汇合本序列里允许看到的位置的向量。", lesson: "attention/attention-idea" },
  { term: "点积注意力", en: "Dot-product attention", text: "用两个向量的点积当打分，过 softmax 变成权重，再按权重做加权平均。本课里打分和取回用同一个向量，下一节分成查询、键、值。", lesson: "attention/attention-idea" },
  { term: "缩放点积注意力", en: "Scaled dot-product attention", text: "softmax(QKᵀ/√d_k)·V：查询和键做点积，除以键维度的平方根，过 softmax 得到权重，再按权重把值加起来。", lesson: "attention/qkv" },
  { term: "注意力权重", en: "Attention weights", text: "softmax 之后的那组数，都不小于 0，加起来等于 1：注意力做加权平均时各位置的值乘的系数。值向量有大有小，系数不等于份额；权重高也不等于模型「依据」了那个位置。", lesson: "attention/qkv" },
  // ---- 3.2 注意力（attention）· heads-mask ----
  { term: "注意力头", en: "Attention head", text: "一套查询、键、值矩阵加上它算出的权重和加权平均，叫一个注意力头。同一层的几个头读同一份输入，各算各的。", lesson: "attention/heads-mask" },
  { term: "多头注意力", en: "Multi-head attention", text: "每个头从同一份输入算出自己的查询、键和值，各算一遍注意力，结果拼起来再过一个线性层。2017 年论文的说法是这样能同时关注不同方面的信息。", lesson: "attention/heads-mask" },
  { term: "因果掩码", en: "Causal mask", text: "softmax 之前把后面位置的打分设成负无穷，让每个位置只读自己和前面的位置。训练时所有位置一起算，靠它不让任何位置看到自己要猜的字。", lesson: "attention/heads-mask" },
  // ---- end attention/heads-mask ----
  { term: "打分矩阵", en: "Score matrix", text: "每个位置的查询和每个位置的键算出的打分（点积再缩放）排成的表，长度乘长度。因果掩码下只需要算对角线和它下面那一半。每层每个头各一张。", lesson: "attention/attention-cost" },
  { term: "乘加", en: "Multiply-accumulate, MAC", text: "做一次乘法，把结果加到一个和上。点积和矩阵乘法都由它组成，常用它的次数数计算量。", lesson: "attention/attention-cost" },
  { term: "KV 缓存", en: "KV cache", text: "逐个生成时，把每层前面各位置的键和值存下来。新位置只算自己这一行打分，旧的键和值可以复用。上下文越长，缓存占的内存越多。", lesson: "attention/attention-cost" },
  // ---- 7.3 Agent 的解剖（agent）· loop ----
  { term: "工具", en: "Tool", text: "程序交给模型使用的一项操作，比如查订单、做算术。模型提出调用请求，执行的是程序。", lesson: "agent/loop" },
  { term: "工具定义", en: "Tool definition", text: "随请求发给模型的一段说明：工具的名字、用途、参数格式。它和其他内容一样占输入 token。", lesson: "agent/loop" },
  { term: "工具调用", en: "Tool call, function calling", text: "模型按约定格式提出的请求，写明要调用哪个工具、参数是什么。程序决定是否执行。执行后，程序把结果作为新消息放回对话。", lesson: "agent/loop" },
  { term: "Agent", en: "Agent", text: "把模型放进循环的程序：调模型、执行模型要的工具、把结果放回、再调模型，直到模型不再要工具或程序叫停。", lesson: "agent/loop" },
  { term: "Agent 循环", en: "Agent loop", text: "Agent 的骨架：调用模型，按它输出的工具调用执行工具，把结果放回对话，再调用模型，如此反复。", lesson: "agent/loop" },
  { term: "停止条件", en: "Stopping condition", text: "Agent 循环什么时候结束：模型不再要工具（通常是给出了回答，也可能是输出被截断等其他原因），或者程序自己设的上限（比如最多调用几次）到了。", lesson: "agent/loop" },
  // ---- 预备 数学补给（math）· vectors ----
  { term: "向量", en: "Vector", text: "一串有顺序的数。两个数的向量可以画成平面上从原点出发的箭头，这两个数就是箭头尖的坐标。", lesson: "math/vectors" },
  { term: "维度", en: "Dimension", text: "一个向量里有几个数。超过三维就画不出箭头，但点积、长度这些算法照样逐个位置算。", lesson: "math/vectors" },
  { term: "点积", en: "Dot product", text: "两个向量同一个位置上的数相乘，再全部加起来，得到一个数。它也等于一个向量的长度乘另一个在它方向上的投影：夹角小于 90° 为正，垂直为 0，大于 90° 为负。", lesson: "math/vectors" },
  { term: "向量的长度", en: "Length, norm", text: "每个数平方、相加、再开根号，也就是向量和自己的点积开根号。两个数时就是勾股定理。", lesson: "math/vectors" },
  { term: "投影", en: "Projection", text: "一个向量在另一个向量方向上的投影：从它的箭头尖向另一个向量所在的直线作垂线，原点到垂线落点的那一段；落在反方向时记成负数。两个向量的点积 = 另一个向量的长度 × 这段投影。", lesson: "math/vectors" },
  { term: "余弦相似度", en: "Cosine similarity", text: "点积除以两个向量的长度，等于两个向量夹角的余弦，总在 −1 到 1 之间。把向量拉长（乘一个正数）不改变它：只看方向，不看长度。", lesson: "math/vectors" },
  // ---- end math/vectors ----
  // ---- 预备 数学补给（math）· probability ----
  { term: "概率", en: "Probability", text: "0 到 1 之间的一个数，说一件事有多可能。随机抽字时，0 是抽不到，1 是每次都抽到。每次都按同一个分布独立地抽，次数越多，抽到某个字的比例一般越接近它的概率。", lesson: "math/probability" },
  { term: "分布", en: "Probability distribution", text: "说明每一种可能的结果有多可能。像字这样一个个数得出来的结果，就列出每种结果和它的概率，加起来正好是 1。语言模型预测下一个 token 时给出的就是一个分布；本课的小模型以字为 token，字表里每个字一个概率。", lesson: "math/probability" },
  { term: "采样", en: "Sampling", text: "也叫抽样。按一个分布随机抽出一个结果，概率越大的越容易抽到，但每次仍可能抽到别的结果。每次都按同一个分布、互不影响地抽时，抽得越多，各个结果抽到的比例一般越接近它们的概率。", lesson: "math/probability" },
  { term: "条件概率", en: "Conditional probability", text: "知道一件事发生了，另一件事的概率：P(B | A) = P(A, B) ÷ P(A)，要求 P(A) 大于 0。条件反过来，概率一般就不一样。语言模型看了前文给出的下一个 token 的分布，就是条件概率。", lesson: "math/probability" },
  { term: "独立", en: "Independence", text: "两件事独立时，一起发生的概率等于各自的概率相乘。若其中一件事的概率大于 0，知道它发生了，另一件事的概率也不变。每次抽取都独立于此前的所有抽取时，多次结果的概率可以连乘。", lesson: "math/probability" },
  { term: "似然", en: "Likelihood", text: "这串数据在模型下出现的概率（连续的数用联合概率密度），看成模型参数的函数；数据相互独立时，是各个数据点的概率（连续时是密度）相乘。它不是参数的概率：各个参数值的似然加起来一般不等于 1。", lesson: "math/probability" },
  { term: "最大似然", en: "Maximum likelihood", text: "选让似然最大的参数。用独立观测估计一个各项概率可以自由取的分布，答案是各个结果统计出来的比例。给定输入，若数据是直线加上独立、均值为 0、标准差同为固定正数的正态噪声，答案是均方误差最小的直线。", lesson: "math/probability" },
  { term: "概率密度", en: "Probability density", text: "描述连续的数怎么分布：整条数轴上积分起来是 1；密度在一小段 [x, x + δ] 里近似不变时，落在这一段的概率约是 p(x)·δ。恰好等于某一个值的概率是 0，但这不等于取不到它。", lesson: "math/probability" },
  { term: "正态分布", en: "Normal (Gaussian) distribution", text: "常用的连续分布，钟形，中心在 μ，宽窄由标准差 σ 定，概率密度是 exp(−(x − μ)² / (2σ²)) ÷ (√(2π)·σ)。", lesson: "math/probability" },
  // ---- end math/probability ----
  // ---- 2.2 把网络训练起来（training）· backprop ----
  { term: "反向传播", en: "Backpropagation, backprop", text: "先前向算到损失、留住反向要用的前向结果，再从损失出发一层层往回，用链式法则算出损失对每个参数的偏导：过激活函数乘它的斜率，权重分到「偏导 × 从这条线进来的数」，一个数通往几条路时各路传回的偏导相加。一遍前向加一遍反向就得到全部偏导。本课和 PyTorch 一样只用它指算偏导这一步，用偏导改参数的是优化器（如梯度下降）；1986 年让它流行开的论文把调整权重也算在这个词里。", lesson: "training/backprop" },
  { term: "梯度检验", en: "Gradient check", text: "把一个参数拧一点、再算一遍前向，看损失真的变了多少，和「偏导 × 拧的量」比一比，用来查反向传播的实现有没有写错。拧的量通常取很小、又足够看出数值变化；拧大了，两者可能差很多。", lesson: "training/backprop" },
  // ---- end training/backprop ----
  // ---- 2.2 把网络训练起来（training）· optimizers ----
  { term: "优化器", en: "Optimizer", text: "把梯度变成「这一步怎么走」的规则。梯度下降是最简单的一种：参数 ← 参数 − 学习率 × 梯度；动量、Adam、AdamW 在它上面各补一件事。", lesson: "training/optimizers" },
  { term: "动量", en: "Momentum", text: "不只看这一步的梯度，还带着前面几步的：新的速度 = 动量系数 × 上一步的速度 + 这一步的梯度，参数每步减去学习率 × 速度。速度带着方向：同号的梯度叠加，变号的会抵消一部分。", lesson: "training/optimizers" },
  { term: "动量系数", en: "Momentum coefficient, β", text: "每一步给上一步的速度打几折。本课滑条可选 0 到 0.99，0 就是没有动量。系数选大后，有的设置会冲过谷底、来回晃很久。", lesson: "training/optimizers" },
  { term: "Adam", en: "Adam", text: "按参数调步子的优化器。每个参数都用近期带正负号的梯度算平均，再按近期的梯度尺度调整更新。2014 年由 Kingma 和 Ba 提出。", lesson: "training/optimizers" },
  { term: "AdamW", en: "AdamW", text: "在 Adam 的梯度更新之外单独做权重衰减的优化器：每一步先把要衰减的参数乘上 1 − 学习率 × 衰减系数，再做 Adam 的更新（2017 年 Loshchilov 和 Hutter 提出）。本课程训练小 GPT 用它。", lesson: "training/optimizers" },
  { term: "L2 正则化", en: "L2 regularization", text: "在损失里加一项 λ/2 乘参数的平方和，它给参与惩罚的参数各加一项梯度，大小和符号由 λ 乘该参数决定。用不带动量的梯度下降时，这和直接做权重衰减等价。用 Adam 时，两者通常给出不同的更新。", lesson: "training/optimizers" },
  // ---- end training/optimizers ----
  // ---- 2.2 把网络训练起来（training）· deep-nets ----
  { term: "开训前体检", en: "Pre-training checkup", text: "训练开始前，对还没训练的网络走一趟前向、一趟反向，量每个隐藏层的输出，以及损失对该层输出的梯度。两种大小都取均方根，看首尾的比值有没有极端的变小或变大。它只量开训前一次的大小，比值不极端不保证训得动。", lesson: "training/deep-nets" },
  { term: "梯度消失", en: "Vanishing gradient", text: "梯度往前面的层或更早的时间步回传时，沿途的变化率连乘，可能把梯度缩得很小。前面的层因此很难学到东西，循环网络也可能难以学到相隔很远的输入之间的联系。", lesson: "training/deep-nets" },
  { term: "梯度爆炸", en: "Exploding gradient", text: "梯度往前面的层或更早的时间步回传时，沿途的变化率连乘，可能把梯度放得很大。梯度过大可能让参数一步挪得太远，甚至造成数值溢出。参数实际挪多远，还取决于学习率和优化器。", lesson: "training/deep-nets" },
  { term: "初始化", en: "Initialization", text: "训练开始前给权重取的初始值，通常是随机数，用标准差说它有多散。在刚开训的估算里，标准差大致决定每层把输出的大小放大或缩小多少。", lesson: "training/deep-nets" },
  { term: "He 初始化", en: "He initialization", text: "用 ReLU 时，让权重以 0 为中心随机取、标准差为 √(2 ÷ 这层的输入个数)，使理论上每层乘的数是 1（还要权重独立、偏置为 0 等假设）。由何恺明等人 2015 年的论文推导；只对训练开始时成立，是估算。", lesson: "training/deep-nets" },
  { term: "归一化", en: "Normalization", text: "按一组数的统计量调整它们的大小。层归一化先减平均值，再按标准差缩放。RMSNorm 不减平均值，按均方根缩放。", lesson: "training/deep-nets" },
  { term: "层归一化", en: "Layer normalization", text: "对一个点在同一层的所有单元一起算平均和方差再归一化（批归一化是对同一个单元在一批点上算），由 Ba、Kiros 和 Hinton 2016 年的论文提出；训练和使用时算法相同，不依赖一批里有多少个点。", lesson: "training/deep-nets" },
  { term: "残差连接", en: "Residual connection, skip connection", text: "每层的输出等于这层的输入加上这层算出的改动，在本课的等宽块里，输入有一条不经过变换的直路，往回传的梯度有一项绕过改动。为什么好训，何恺明等人 2015 年公开的论文给的是一个猜测。", lesson: "training/deep-nets" },
  // ---- end training/deep-nets ----
  // ---- 2.2 把网络训练起来（training）· debugging ----
  { term: "损失曲线", en: "Loss curve", text: "把各次测得的损失连成的线，横轴是步数。训练出了问题常常不报错，曲线的起点、形状和两条线的关系是最先能看的线索。", lesson: "training/debugging" },
  { term: "训练损失", en: "Training loss", text: "在参与更新网络的训练点上算出的损失。它低，不说明网络在没见过的点上也好。", lesson: "training/debugging" },
  { term: "验证损失", en: "Validation loss", text: "在不参与每步更新权重的验证点上算出的损失，用来检查网络在新的点上怎么样，也用来挑步数和设置。本课每 10 步算一次。", lesson: "training/debugging" },
  { term: "提前停止", en: "Early stopping", text: "验证损失连续几次检查都没改善，就停训并取回此前验证损失最低的那一版权重。", lesson: "training/debugging" },
  { term: "死掉的 ReLU", en: "Dead ReLU", text: "对所有训练点都输出 0 的 ReLU 神经元。反向经过这个 ReLU 时，往前一层传的这部分梯度是 0。本课在训练结束时统计这些神经元。学习率设得太高时可能出现很多。", lesson: "training/debugging" },
  // ---- end training/debugging ----
  // ---- 2.3 学到的表示（representations）· embeddings ----
  { term: "字向量", en: "Character embedding", text: "用一串数表示一个字，这串数就叫字向量，也叫字嵌入。本课用随机数起步，靠「猜身边的字」的损失一点点改。字换成词，就叫词向量。字向量里的「近」是训练把两个字表示得相近，不是意思相同。", lesson: "representations/embeddings" },
  { term: "上下文窗口（skip-gram）", en: "Context window (skip-gram)", text: "这里指 skip-gram 配对时从中心字向前后数的范围。本课窗口是 2，在同一句里前后各数两格，只和字表里的字配对。", lesson: "representations/embeddings" },
  { term: "skip-gram", en: "Skip-gram", text: "训练字向量或词向量的一种任务：给一个字，猜它上下文窗口里会出现哪个字。本课按实际邻字分到的概率算损失：概率越低，损失越大。", lesson: "representations/embeddings" },
  { term: "类比题", en: "Analogy question", text: "甲对乙，就像丙对丁，已知甲、乙、丙求丁。词向量论文的做法是先把向量缩到一样长，算 乙 − 甲 + 丙，从其余的词里取余弦相似度最大的一个，当作对丁的猜测。灵不灵要拿一批事先写好的题去测。", lesson: "representations/embeddings" },
  // ---- end representations/embeddings ----
  // ---- 2.3 学到的表示（representations）· cnn ----
  { term: "卷积", en: "Convolution", text: "用小核在图上滑动，各处的结果排成一张新图。本课用 3 × 3 的核做点积，一次挪一格，边上补一圈 0，新图和原图一样大。PyTorch 等常用库把不翻核的互相关称为卷积。", lesson: "representations/cnn" },
  { term: "卷积核", en: "Kernel, filter", text: "卷积里贴在图上滑动的小表格，比如 3 × 3 个权重。在许多卷积网络里，这些权重由训练更新（本课的小网络用 Adam）；本课先手写几个，看一个核在找什么。", lesson: "representations/cnn" },
  { term: "特征图", en: "Feature map", text: "一个核在图的每个位置算出的结果，按位置排成的图。图挪了，特征图跟着挪同样的格数（本课逐格扫描，笔画和响应都留在画面里时）。", lesson: "representations/cnn" },
  { term: "权重共享（跨位置或时间步）", en: "Weight sharing", text: "在不同位置或时间步重复使用同一套权重。卷积里，同一个核滑到哪儿都用同一套权重。循环网络里，每个时间步都用同一套权重。", lesson: "representations/cnn" },
  { term: "最大池化", en: "Max pooling", text: "每个窗口取最大的数，没有要学的权重。本课用不重叠的 2 × 2 块，行数和列数各减半。", lesson: "representations/cnn" },
  // ---- end representations/cnn ----
  // ---- 2.3 学到的表示（representations）· rnn ----
  { term: "循环网络", en: "Recurrent neural network, RNN", text: "逐步处理序列：循环层每个时间步用同一套权重，根据上一步的隐状态和这一步的输入算出新的隐状态，传到下一步。权重个数和序列长度无关。", lesson: "representations/rnn" },
  { term: "隐状态", en: "Hidden state", text: "循环网络一步一步传下去的那串数字，带着先前输入留下的部分信息；留多少、留多久，取决于权重和输入。它的大小固定，不随读的长度变；本课的小网络里是 16 个数。", lesson: "representations/rnn" },
  { term: "沿时间展开", en: "Unrolling in time", text: "把循环网络在各个时间步做的计算依次排开，每步重复使用同一套权重。本课的网络每步读一个字，40 个字展开成 40 个时间步。比如只在最后一步算损失，就从最后一步把梯度往回传。", lesson: "representations/rnn" },
  // ---- end representations/rnn ----
  // ---- 2.3 学到的表示（representations）· seq2seq ----
  { term: "seq2seq", en: "Sequence-to-sequence", text: "「序列到序列」：把一个序列变成另一个序列的任务或做法，常用在翻译上。常见的搭法是一个编码器读完输入，一个解码器再逐个写出输出。本课先看的一种早期做法里，两者之间交接的只有编码器最后一步的隐状态，这个向量里有几个数是事先定好的。", lesson: "representations/seq2seq" },
  { term: "编码器", en: "Encoder", text: "把输入变成供解码器使用的表示。本课先看的循环编码器从头读到尾，只把最后一个向量交给解码器。", lesson: "representations/seq2seq" },
  { term: "解码器", en: "Decoder", text: "根据编码器给出的表示生成输出。本课的解码器用交接向量起步，靠不断更新的状态逐个生成数字。测试时从第二步起，还会用自己上一步选出的数字。", lesson: "representations/seq2seq" },
  { term: "瓶颈", en: "Bottleneck", text: "本课先看的做法里，解码器用得上的原文内容都得经过一个维度固定的向量，这个又窄又固定的交接处。Cho 等人猜，固定向量的容量可能解释他们的两个模型在较长句子的英法翻译测试上评分下降。", lesson: "representations/seq2seq" },
  { term: "注意力", en: "Attention", text: "按相关程度对一组向量加权汇总。本课看的是 Bahdanau 等人 2014 年用在翻译上的一种：解码器每输出一步，先给输入的每个位置打分，过 softmax 变成加起来等于 1 的权重，再对各位置的向量加权平均，作为这一步的输入之一。权重是系数，不等于模型依据了那个位置。", lesson: "representations/seq2seq" },
  // ---- end representations/seq2seq ----
  // ---- 预备 数学补给（math）· matrices ----
  { term: "矩阵", en: "Matrix", text: "排成行和列的一张数字表，m 行 n 列叫 m × n 的矩阵。矩阵乘一个向量，就是每一行和这个向量做一次点积，几行就出来几个数；向量里数的个数要等于列数。", lesson: "math/matrices" },
  { term: "线性变换", en: "Linear transformation", text: "先把两个向量缩放、相加，再做变换，和先各自变换、再按同样倍数缩放相加，结果相同。矩阵乘向量就是这种变换。它固定原点，也把直线变成直线或一个点。", lesson: "math/matrices" },
  { term: "矩阵乘法", en: "Matrix multiplication", text: "A 乘 B：结果第 i 行第 j 列，是 A 的第 i 行和 B 的第 j 列的点积，所以 A 的列数要等于 B 的行数。把一批向量并排成 B 的各列，就是一次乘一整批；向量竖着写时，接连两次变换合成一个矩阵，后做的写在左边（第一步出来几个数，第二步要进几个数）。一般不能交换顺序，也不是对应位置相乘。", lesson: "math/matrices" },
  { term: "转置", en: "Transpose", text: "把矩阵的行和列对调，记作 Wᵀ。向量竖着写时是 Wx（每一行和向量点积），横着写时是 xWᵀ（每一列和向量点积），算的是同一串数。", lesson: "math/matrices" },
  // ---- end math/matrices ----
  // ---- 预备 数学补给（math）· derivatives ----
  { term: "斜率", en: "Slope", text: "直线往右挪一段时升高了多少，除以挪的距离。为正时往右上斜，为负时往右下斜，为 0 时是水平的。", lesson: "math/derivatives" },
  { term: "割线", en: "Secant line", text: "曲线上两点的连线。它的斜率是两点之间函数值的变化 ÷ 横坐标的变化。两项都用右点减左点，右点比左点低时斜率为负。", lesson: "math/derivatives" },
  { term: "导数", en: "Derivative", text: "函数在一点的变化率。横坐标的变化从左右两边趋于 0 时，如果割线斜率都趋向同一个有限的数，这个数就是导数，也是切线的斜率。导数为负，往右挪足够小的一步会变低；为正，往左挪。", lesson: "math/derivatives" },
  { term: "切线", en: "Tangent line", text: "过曲线上一点、斜率等于这一点导数的直线（这里只讲导数是一个有限数的点）。挪得足够近时，那一小段曲线几乎和它重合；挪远了，曲线可能离开它。", lesson: "math/derivatives" },
  { term: "局部最低点", en: "Local minimum", text: "不比附近的点高、但不一定是整条曲线最低的点。在区间内部、可导的地方，导数是 0；可导数为 0 的点也可能是山顶，或者只是平一下。", lesson: "math/derivatives" },
  // ---- end math/derivatives ----
  // ---- 预备 数学补给（math）· chain-rule ----
  { term: "偏导", en: "Partial derivative", text: "函数有好几个输入（旋钮）时，别的都不动，只把一个往大的一边拧一点点，函数值往上还是往下、变得多快：带正负号的斜率。几何上是顺着这个旋钮的方向把地形切一刀，切出来的曲线在这一点的切线斜率。", lesson: "math/chain-rule" },
  { term: "复合函数", en: "Composite function", text: "一层套一层的函数：一层的输出是下一层的输入，比如 f(g(x))。", lesson: "math/chain-rule" },
  { term: "链式法则", en: "Chain rule", text: "每一层都求得出斜率时，复合函数沿一条路的斜率等于每一层的斜率相乘，每一层的斜率取在这一层收到的数上：f(g(x)) 的导数是 f′(g(x))·g′(x)。同一个输入经几条路影响输出时，每条路的乘积只是其中一项，各层可微时要把几条路的乘积加起来。", lesson: "math/chain-rule" },
  { term: "梯度", en: "Gradient", text: "函数对各个输入的偏导排成的向量。函数在这一点可微、梯度不为 0 时，梯度指向函数值上升最快的方向。训练模型时，常求损失对各个参数的梯度。", lesson: "math/chain-rule" },
  // ---- end math/chain-rule ----
  // ---- 预备 数学补给（math）· logs-entropy ----
  { term: "对数", en: "Logarithm", text: "对实数，底数 b 要大于 0 且不等于 1，x 要大于 0。log_b x 读作「b 的几次方等于 x」，例如 log₂ 8 = 3。两件独立的事都发生时，概率相乘，信息量相加。", lesson: "math/logs-entropy" },
  { term: "信息量", en: "Self-information, surprisal", text: "按给定的概率算出的意外程度：把概率倒过来取对数，log₂(1/p)。概率每减半，多 1 比特；一定发生的事是 0，概率越接近 0 越大，没有上限。", lesson: "math/logs-entropy" },
  { term: "比特", en: "Bit", text: "以 2 为底时信息量的单位：概率 1/2 的事发生了是 1 比特，1/8 是 3 比特。", lesson: "math/logs-entropy" },
  { term: "奈特", en: "Nat", text: "对数以 e 为底（自然对数）时信息量的单位，机器学习里通常用它。1 奈特约 1.443 比特。", lesson: "math/logs-entropy" },
  { term: "熵", en: "Entropy", text: "按一个分布自己的概率加权平均的信息量，说的是结果有多不确定：结果的种数相同时，一样可能的最大（n 种是 log₂ n 比特），一定是哪一种时是 0。", lesson: "math/logs-entropy" },
  { term: "交叉熵", en: "Cross-entropy", text: "用预报的概率算信息量，再按实际分布加权平均。固定实际分布时，分数越低越好，最低是实际分布的熵，在预报和实际分布一致时取到。实际出现的结果被报成概率 0，交叉熵就是无穷大。", lesson: "math/logs-entropy" },
  { term: "KL 散度", en: "KL divergence", text: "固定实际分布 p，用猜测 q 算的交叉熵，比用 p 自己算的熵多多少。总是不小于 0，只有 q 等于 p 时是 0；p 和 q 对调，数一般不同。", lesson: "math/logs-entropy" },
  // ---- end math/logs-entropy ----
  // ---- 预备 数学补给（math）· statistics ----
  { term: "总体", en: "Population", text: "想知道的那一整类东西（可以大到测不完），比如某一类题的全部。总体上的那个数（比如模型在这类题上的正确率）叫真值。", lesson: "math/statistics" },
  { term: "样本", en: "Sample", text: "在统计里，样本可以指从总体抽出的一批，例如考了的 100 道题。在机器学习课里，一个样本也可以指其中一个实例，例如一件测了三次的零件。三行测量记录可以属于同一个样本。", lesson: "math/statistics" },
  { term: "估计", en: "Estimate", text: "在样本上算出来、用来推断总体的数，比如 100 道题上的正确率。换一批样本，估计可能会变。", lesson: "math/statistics" },
  { term: "标准误", en: "Standard error, SE", text: "估计的标准差。照同样的做法反复抽样，标准误量的是估计一般散开多少。等机会、独立地抽 n 道题，正确率的标准误是 √(p(1−p)/n)，p 是真实正确率。p 不变时，题数变成 4 倍，标准误减半。", lesson: "math/statistics" },
  { term: "置信区间", en: "Confidence interval, CI", text: "从样本算出的范围。反复抽样，用同一种方法画区间，长期覆盖真值的比例是这种方法的置信水平。课上用的近似画法是估计 ± 1.96 个估算的标准误，抽法没有偏差、估计的分布接近钟形时，覆盖率约为 95%。", lesson: "math/statistics" },
  { term: "抽样偏差", en: "Sampling bias", text: "抽样方法让估计的平均偏离真值。比如简单题更常被抽到，也更容易答对，样本正确率就平均偏高。抽法相同，光加题消不掉这份偏差。", lesson: "math/statistics" },
  { term: "中心极限定理", en: "Central limit theorem", text: "每次从同一个总体里独立抽 n 个数求平均（方差有限），n 越大，平均值的分布越接近正态分布（钟形）。95% 置信区间里的 1.96 就是从正态分布来的。", lesson: "math/statistics" },
  // ---- end math/statistics ----
  // ---- 预备 数学补给（math）· high-dimensions ----
  { term: "高维", en: "High-dimensional", text: "向量有几十、几百乃至几千个坐标。纸上的两根轴画不全这么多坐标。维度越高，各自均匀抽的两个方向越容易接近垂直。", lesson: "math/high-dimensions" },
  { term: "正交", en: "Orthogonal", text: "两个非零向量的点积为 0，也就是互相垂直。d 维里两两正交的非零向量最多 d 个。", lesson: "math/high-dimensions" },
  { term: "几乎正交", en: "Almost orthogonal", text: "两个非零向量的余弦相似度绝对值小于预先选定的小正数 ε。比如把偏差定为 10°，就看夹角是否离 90° 不到 10°。固定 ε，能放下的方向可以远多于维度。", lesson: "math/high-dimensions" },
  { term: "维度灾难", en: "Curse of dimensionality", text: "维度高了带来的各种麻烦的统称。比如点数固定、每个点和查询点的坐标都各自独立抽标准正态时，维度越高，最远距离除以最近距离越容易接近 1。", lesson: "math/high-dimensions" },
  // ---- end math/high-dimensions ----
  // ---- 1.3 不一定要神经网络（classic）· which-model ----
  { term: "基线（模型比较）", en: "Baseline", text: "先用简单的模型（比如线性模型）定下的成绩，给更复杂的模型一个对照。复杂模型的好处，要和它多出来的代价放在一起看。", lesson: "classic/which-model" },
  // ---- end classic/which-model ----
  // ---- 2.1 从神经元到网络（neurons）· nonlinearity ----
  { term: "线性层", en: "Linear layer", text: "乘一个矩阵、再加一串数（偏置）的一层，PyTorch 里叫 nn.Linear；严格的数学叫法是仿射变换。层与层之间不加激活函数时，几层线性层可以先把矩阵乘起来、偏置合起来，合成一层。", lesson: "neurons/nonlinearity" },
  { term: "非线性", en: "Nonlinearity", text: "写不成「乘一个矩阵、再加一串数」（本课把这样的一层叫线性层，严格说是仿射变换）的函数；一个数进、一个数出时，就是图拐了弯的函数。层与层之间放一个非线性的激活函数，网络就能算出一层线性层算不出的函数。", lesson: "neurons/nonlinearity" },
  { term: "仿射变换", en: "Affine transformation", text: "先乘一个矩阵、再加一串数：x ↦ Wx + b。网格线照样不弯；b 不是 0 时，原点挪到了 b。两个仿射变换连着做，还是一个仿射变换。", lesson: "neurons/nonlinearity" },
  { term: "万能近似定理", en: "Universal approximation theorem", text: "给定一个闭且有界的区域、上面的连续函数和想要的精度，一层足够宽的隐藏层就能把最大误差压到这个精度以内。隐藏单元带偏置，使用 sigmoid 或 ReLU，输出层将它们的结果线性相加。定理保证这样的权重存在，训练能否找到、需要多少神经元，要另外判断。", lesson: "neurons/nonlinearity" },
  // ---- end neurons/nonlinearity ----
  // ---- 序章（start）· play ----
  { term: "语言模型", en: "Language model, LM", text: "用概率描述文本的模型。本课的模型根据前文给下一个字符算概率，每个汉字、标点或换行各算一个 token，所有候选的概率加起来是 100%。GPT 这类模型也能逐个接 token 来生成文字。还有一种做法是结合左右文，预测被遮住的位置。", lesson: "start/play" },
  // ---- end start/play ----
  // ---- 1.2 分类与泛化（generalize）· classification ----
  { term: "分类", en: "Classification", text: "本课讲的是从几个类别里选一个的分类问题，比如判断一封邮件是不是垃圾邮件。实验用的 A、B、C 只是名字，没有高低。模型给每一类一个分数，选分数最高的一类。", lesson: "generalize/classification" },
  { term: "分数", en: "Logit", text: "分类模型在 softmax 之前给每一类算出的数，可正可负，也没有上限，所以还不是概率。本课的模型选分数最高的一类；概率只取决于分数之间差多少。", lesson: "generalize/classification" },
  { term: "softmax", en: "Softmax", text: "把一组分数变成概率：以 e 为底、分数当指数，再除以它们的总和。结果都是正数，加起来等于 1，大小顺序不变；所有分数加同一个数，结果不变；一类比另一类分数高 1，概率就是对方的 e ≈ 2.7 倍。", lesson: "generalize/classification" },
  { term: "交叉熵损失", en: "Cross-entropy loss", text: "分类模型训练用的损失。每个样本只有一个正确类时，只看这一类分到的概率 p，损失是 −ln p；本课训练再对所有样本取平均。p 为 1 时是 0，p 越接近 0 越大，没有上限：给正确类的概率越低，损失越大。", lesson: "generalize/classification" },
  { term: "准确率", en: "Accuracy", text: "分对的样本占全部样本的比例。参数只挪一点、各样本的判定都不变时，准确率也不变，梯度给不出更新方向。评估时还要看各类的表现：次品只占 5% 时，全判合格也有 95% 的准确率。", lesson: "generalize/classification" },
  { term: "校准", en: "Calibration", text: "模型给出的概率和实际的对错对不对得上：选中的那一类概率是 0.9 的那些预测，是不是真对了约九成。要拿没参与训练、和要用的场景相近的数据去量；概率高不等于校准得好。", lesson: "generalize/classification" },
  // ---- end generalize/classification ----
  // ---- 1.2 分类与泛化（generalize）· decision-boundary ----
  { term: "决策边界", en: "Decision boundary", text: "分类模型判的类别从一类换成另一类的地方。本课只有两类、判分数高的那一类：边界上两类分数一样高，概率各一半。分数是输入的加权和、两类权重有差别时，边界是一条直线（输入多于两个时是一个平的面）。", lesson: "generalize/decision-boundary" },
  { term: "线性可分", en: "Linearly separable", text: "一份数据能用一条直线（输入多于两个时是一个平的面）把两类完全分开。不是线性可分的数据，只画得出直线的模型训练再久也分不开。", lesson: "generalize/decision-boundary" },
  { term: "特征（模型输入）", en: "Feature", text: "模型拿到的那几个数。可以是原样的输入，也可以从输入算出来，比如 x₁²、x₁x₂。本课的模型里，每类的分数对特征做加权求和；在特征里平的边界，回到原来的输入上可以是弯的。", lesson: "generalize/decision-boundary" },
  { term: "特征工程", en: "Feature engineering", text: "由人挑选或设计模型使用的特征。比如给圆环数据加上到圆心的距离平方，让内外两圈更容易分开。手工设计的特征也可以和神经网络学出来的特征一起用。", lesson: "generalize/decision-boundary" },
  // ---- end generalize/decision-boundary ----
  // ---- 1.2 分类与泛化（generalize）· overfitting ----
  { term: "泛化", en: "Generalization", text: "在同类新数据上也做得好。最终打分时，用一份没参与拟合或挑选模型的数据。", lesson: "generalize/overfitting" },
  { term: "过拟合", en: "Overfitting", text: "模型贴上了训练数据才有的东西（比如其中的随机噪声），因此在新数据上变差。本课的 11 阶曲线就是：训练损失 0，新数据上的损失高得多。", lesson: "generalize/overfitting" },
  { term: "欠拟合", en: "Underfitting", text: "模型在训练数据上的损失也降不够低。本课的直线跟不上数据的弯曲，两个损失都高。", lesson: "generalize/overfitting" },
  // ---- end generalize/overfitting ----
  // ---- 1.2 分类与泛化（generalize）· regularization ----
  { term: "容量", en: "Capacity", text: "一个模型能画出的形状有多大范围。本课的模型是一串波的加权和，用的波（特征）越多，范围越大；正则化、训练方法也会改变实际用得上的容量。", lesson: "generalize/regularization" },
  { term: "偏差", en: "Bias", text: "换很多批训练数据各拟合一次，把这些拟合平均起来，离真实规律还差多少。模型太简单时偏差往往大：每一次都错在同样的地方。", lesson: "generalize/regularization" },
  { term: "方差", en: "Variance", text: "在偏差-方差的拆分里，固定同一个输入，换训练数据重新拟合。每次预测与平均预测的差先平方，再对各批取平均。", lesson: "generalize/regularization" },
  { term: "偏差-方差权衡", en: "Bias–variance trade-off", text: "用平方误差、对很多批训练数据求平均时，平均测试均方误差 = 噪声方差 + 偏差² + 方差。容量变大，偏差往往变小、方差往往变大，测试误差常常先降后升，呈 U 形。", lesson: "generalize/regularization" },
  { term: "正则化", en: "Regularization", text: "为了让模型在新数据上的误差更小（而不是训练误差更小），对训练方法做的改动。很常用的一种是在损失里加上「系数 × 权重平方和」。", lesson: "generalize/regularization" },
  { term: "权重衰减", en: "Weight decay", text: "每一步把旧权重往零缩一点。用普通梯度下降时，单独缩权重和在损失里加权重平方和罚项（L2 正则化）等价。用 Adam 时，两种更新一般不同；AdamW 把缩权重这一步单独做。", lesson: "generalize/regularization" },
  { term: "插值阈值", en: "Interpolation threshold", text: "模型刚好大到能穿过每一个训练点的地方。本课用的两组训练点上，关掉正则化时，阈值在特征数等于训练点数处。", lesson: "generalize/regularization" },
  { term: "双下降", en: "Double descent", text: "模型从小加到很大时，测试误差随大小的曲线先降、再升、又降。本课的实验里，第二次下降从插值阈值开始；别的模型上不一定从阈值开始。线性模型和随机特征模型上有数学分析；深度网络上多次被实验看到，但为什么出现还没有定论，也不是每次都出现。", lesson: "generalize/regularization" },
  // ---- end generalize/regularization ----
  // ---- 1.2 分类与泛化（generalize）· train-val-test ----
  { term: "训练集", en: "Training set", text: "用来学参数的那一份数据：模型的参数在它上面拟合出来。训练集上的高分，单独说明不了模型在新数据上怎样。", lesson: "generalize/train-val-test" },
  { term: "验证集", en: "Validation set", text: "从手上的数据里留出来、不参与学参数的一份，用来选模型或设置，比如比较不同的超参数（模型多大、学习率多少）并挑出一组。被拿来挑过，它给挑中的那个打的分往往偏高。", lesson: "generalize/train-val-test" },
  { term: "测试集", en: "Test set", text: "一开始就留出来锁住的一份数据，等模型和超参数都定下以后只评一次，报告最后的成绩。拿它的分数做过决定，它就成了又一个验证集，挑中的分数往往偏乐观。", lesson: "generalize/train-val-test" },
  { term: "超参数", en: "Hyperparameter", text: "不是训练学出来的、要在训练外面选的设置，比如学习率、模型有多灵活。常在验证集上比较几组，挑一组。", lesson: "generalize/train-val-test" },
  { term: "数据泄漏", en: "Data leakage", text: "拿预测时不可用的信息来建模，或用真实任务里没有的线索来评估。比如拿测试数据算标准化用的均值，或在评估新个体时让同一个人的记录跨训练集和测试集。评估出的分数可能虚高。", lesson: "generalize/train-val-test" },
  { term: "召回率", en: "Recall", text: "真正属于某一类（比如次品）的里面，被模型找出来的占多少：抓到的 ÷（抓到的＋漏掉的），分母是全部真次品。漏掉的代价大时盯住它。", lesson: "generalize/train-val-test" },
  { term: "精确率", en: "Precision", text: "被模型判成某一类（比如次品）的里面，真是这一类的占多少：抓到的 ÷（抓到的＋冤枉的），分母是所有报警的；一个都没报警时没有定义。想让每次报警更可信时盯住它。", lesson: "generalize/train-val-test" },
  { term: "混淆矩阵", en: "Confusion matrix", text: "把预测按「真实是哪一类」和「判成哪一类」分格计数的表。两类时四格：抓到的 TP、冤枉的 FP、漏掉的 FN、判对的反例 TN。", lesson: "generalize/train-val-test" },
  { term: "数据污染", en: "Data contamination", text: "评测题或原文混进训练数据。模型可能因为见过题目而得分虚高。题目换了说法，逐字比对就可能漏掉。", lesson: "generalize/train-val-test" },
  // ---- end generalize/train-val-test ----
  // ---- 2.1 从神经元到网络（neurons）· depth ----
  { term: "宽度", en: "Width", text: "一层里神经元的个数。输入是平面上的点时，第一层的每个 ReLU 神经元最多留一道直折痕。折痕可以重合，也可以落在画外。", lesson: "neurons/depth" },
  { term: "深度", en: "Depth", text: "《宽度与深度》用隐藏层的层数表示网络深度。《为什么要非线性》的实验数所有线性层，包含输出层。后面的层在前面层折过的空间上再折；2014 年的论文证明，输入个数固定时，有一种搭法让能切出的块数随层数按指数增长。2019 年的论文证明，在论文的假设下，初始化时平均的块数不随层数爆炸；他们的训练实验里块数也远没有指数增长。", lesson: "neurons/depth" },
  { term: "折痕", en: "Bent hyperplane", text: "这门课的叫法：一个 ReLU 神经元的加权求和正好等于零的那些输入，两侧一边输出 0、一边原样输出。输入是平面上的点时，第一层的折痕是直线；后面各层的折痕画回输入平面上，只在碰到前面层的折痕时才可能拐弯。", lesson: "neurons/depth" },
  { term: "线性区域", en: "Linear region", text: "ReLU 网络的输出沿用同一个平面（一次函数）、连成一片的最大一块输入。折痕把输入空间切成很多开关状态相同的块。分界线穿过块内部时是直的。", lesson: "neurons/depth" },
  // ---- end neurons/depth ----
  // ---- 2.2 把网络训练起来（training）· autograd ----
  { term: "计算图", en: "Computational graph", text: "把一次计算拆成一小步一小步：每一步是一个节点，谁的结果送给谁就连一条箭头。课程的引擎前向时边算边记，记下的是这一次实际算过的步骤。", lesson: "training/autograd" },
  { term: "前向", en: "Forward pass", text: "顺着计算图的箭头，从输入开始一步一步把数算出来，直到损失。反向要用前向留下的信息：本课的引擎存下每条箭头的局部导数，别的实现也可以到反向时重算。", lesson: "training/autograd" },
  { term: "局部导数", en: "Local derivative, local gradient", text: "计算图里一小步的输出对它某个输入的偏导：这个输入挪一点点，这一步的结果变多快。在《计算图》的标量例子里，箭头上的局部导数只看这一步。节点旁的梯度是损失对这个节点的偏导。把损失对各个参数的偏导排在一起，就是参数的梯度向量。加法对每个输入是 1，乘法是另一个输入的值，tanh 是 1 减输出的平方。", lesson: "training/autograd" },
  { term: "反向", en: "Backward pass", text: "从损失（对自己的导数是 1）出发，倒着走计算图：每个节点把收到的数，沿它的每条箭头，分别乘上这条箭头的局部导数，送给前一步；一个节点的结果被几处用到，就把几份加起来。走一遍，图里每个节点的梯度都有了。", lesson: "training/autograd" },
  { term: "自动求导", en: "Automatic differentiation, autograd", text: "也叫自动微分，做法不止一种。这里讲的是反向模式：前向时把计算记成计算图（本课的标量引擎还顺手算好局部导数），再从一个损失出发反向一遍，得到损失对图里所有参数的梯度。算出的是这一组数上的导数值：没有挪一点点的步长误差，只剩计算机的舍入；不是公式。", lesson: "training/autograd" },
  { term: "截断误差", en: "Truncation error", text: "把参数挪 h 来估导数时，因为 h 不是真的为 0 带来的误差：量到的是一小段的平均变化率。h 越大越明显；对平滑函数的单边估计，大约和 h 成正比。", lesson: "training/autograd" },
  { term: "舍入误差", en: "Round-off error", text: "计算机的数只有有限位（双精度约 15 到 17 位有效数字）带来的误差。挪 h 估导数时，h 太小，两次的损失只差在最后几位，相减再除以 h 会把它放大。", lesson: "training/autograd" },
  // ---- end training/autograd ----
  // ---- 1.3 不一定要神经网络（classic）· trees ----
  { term: "表格数据", en: "Tabular data", text: "每行是一条记录，各列分别记不同性质的信息，比如年龄、收入。预测时，指定要预测的那列，其余供模型使用的列是输入特征。逐时刻记录的振动值即使排成表，各列也只是同一种信号在不同时刻的读数；本课程在比较模型时把它当作原始信号。", lesson: "classic/trees" },
  { term: "决策树", en: "Decision tree", text: "由一串是非题组成的模型。本课的树每个节点拿一个特征和一个数比（小于等于往左，大于往右），直到落进一片叶子；两个特征画成横纵坐标时，每一刀都横平竖直，平面被切成一块块矩形，每块给一个答案。常用的 CART 一刀刀贪心挑切口，不保证整棵树最好；也有用多列组合斜着切的树。", lesson: "classic/trees" },
  { term: "叶子", en: "Leaf", text: "决策树最底下、不再往下问的节点。分类树的叶子判成它里面训练样本最多的那一类。", lesson: "classic/trees" },
  { term: "基尼不纯度", en: "Gini impurity", text: "量一组样本混得有多杂的数：Σ p_k(1 − p_k)，p_k 是第 k 类所占的比例。全是同一类时是 0，两类各占一半时最大（0.5）。决策树挑让两边按点数加权后不纯度最小的那一刀。", lesson: "classic/trees" },
  { term: "树的深度", en: "Tree depth", text: "决策树从树根到最远的一片叶子，最多要问几次。实验里的深度滑块是提问次数的上限，树可以提前停。放宽上限可以把叶子切得更碎，太深可能把训练集里的噪声也背下来。", lesson: "classic/trees" },
  { term: "集成", en: "Ensemble", text: "把很多个模型合起来用，比如让很多棵树投票（随机森林），或者一棵接一棵地补（梯度提升）。", lesson: "classic/trees" },
  { term: "随机森林", en: "Random forest", text: "很多棵决策树合起来的集成，各棵树各用一份随机的数据、每一刀只看随机挑出的特征，最后投票（有的库平均概率）。Breiman 2001 的做法是自助样本加每刀随机挑特征，树长到底。两种随机让树和树不一样，相对单棵树，投票的方差通常更小，不过树之间的预测误差相关性越高，好处越少；固定训练集和生树办法、树越来越多时，泛化误差几乎必然收敛到一个极限（Breiman 2001），所以加树不会越加越过拟合，但极限本身不一定低，有限棵数时测试分数也会上下浮动。", lesson: "classic/trees" },
  { term: "自助样本", en: "Bootstrap sample", text: "从 n 个样本里有放回地抽 n 次得到的一份数据：抽一个，放回去，再抽。有的样本被抽到好几次，n 大时约三分之一（约 1/e ≈ 36.8%）一次也没抽到。", lesson: "classic/trees" },
  { term: "梯度提升", en: "Gradient boosting", text: "一棵接一棵加树的集成：每棵新树去拟合所选损失对当前分数的负梯度，乘一个学习率再加上去。本课用每点半平方误差，负梯度就是残差「还差多少」（整批均方误差只多一个正倍数 2/n），像在分数上做梯度下降；别的损失（如分类的对数损失）要拟合的数不一样。树太多也可能过拟合。", lesson: "classic/trees" },
  // ---- end classic/trees ----
  // ---- 1.3 不一定要神经网络（classic）· unsupervised ----
  { term: "无监督学习", en: "Unsupervised learning", text: "只有数据、没有标签（训练时每个样本配着的、要预测的值）时的学习：找数据自己的结构，比如哪些点挤成一团（聚类），用更少的数描述每个点（降维）。", lesson: "classic/unsupervised" },
  { term: "聚类", en: "Clustering", text: "不看标签，把离得近的数据点分到一组。分出来的组没有名字，是什么意思要人对着数据去看。", lesson: "classic/unsupervised" },
  { term: "k-means", en: "k-means", text: "一种聚类算法：先定组数 k，再放 k 个初始中心。每轮先把点分给最近的中心，再把非空组的中心挪到组内平均位置。组内距离平方和不会上升，停下时的损失与起点有关。", lesson: "classic/unsupervised" },
  { term: "聚类中心", en: "Centroid", text: "k-means 里一组的代表点。更新时，把非空组的中心移到这组的平均位置。本实验的初始中心从数据里随机选，空组的中心留在原位。", lesson: "classic/unsupervised" },
  { term: "降维", en: "Dimensionality reduction", text: "用更少的数描述每个数据点，同时尽量少丢东西。主成分分析是其中一种。", lesson: "classic/unsupervised" },
  { term: "主成分分析", en: "Principal component analysis, PCA", text: "依次找数据方差最大、又和前面的方向都垂直的方向（主成分）。每个点只留它在前 k 个方向上的投影，就降到 k 维。在用来求主成分的那批数据上，固定保留的方向数时，保留占比（投影平方和占离平均的距离平方和的比例）最大，等价于还原的平方误差最小。求方向用不到标签，也不会自动缩放各个特征。", lesson: "classic/unsupervised" },
  { term: "主成分", en: "Principal component", text: "主成分分析找出的方向：第一主成分是数据投影上去方差最大的方向，后面每一个都和前面的垂直、在剩下的方向里方差最大。也就是协方差矩阵的特征向量，按特征值从大到小排。", lesson: "classic/unsupervised" },
  { term: "保留占比", en: "Proportion of squared distance kept", text: "PCA 只留前 k 个方向时，这批图的投影平方和，占它们离训练平均图的距离平方和的比例。1 减它，约是还原的图和原图逐个像素之差的平方和占同一总量的比例。", lesson: "classic/unsupervised" },
  // ---- end classic/unsupervised ----
  // ---- 2.1 从神经元到网络（neurons）· neuron ----
  { term: "神经元", en: "Neuron", text: "神经网络里的一个计算单元。常见的做法是先把输入乘权重、相加、再加偏置（加权求和），再过一道门（激活函数），输出一个数。早期的设计受神经细胞启发，舍去了许多生物细节。", lesson: "neurons/neuron" },
  { term: "权重", en: "Weight", text: "神经元给每个输入配的一个数：输入先乘上它，再和别的相加。两个输入、权重不全为 0 时，两个权重排成的箭头和分界线垂直：箭头的方向定分界线的朝向，指向加权求和变大的一侧。", lesson: "neurons/neuron" },
  { term: "偏置", en: "Bias, b", text: "神经元在加权求和里加上的一个和输入无关的数。两个输入的权重不全为 0 时，只改偏置会平移分界线。只有一个输入且权重不是 0 时，门槛在 x = −偏置 ÷ 权重。", lesson: "neurons/neuron" },
  { term: "加权求和", en: "Weighted sum, z = w·x + b", text: "每个输入乘上自己的权重，加起来，再加偏置；也就是输入和权重的点积再加偏置。本课程把加上偏置之后的整个数叫加权求和。神经元的门只看这一个数。", lesson: "neurons/neuron" },
  { term: "激活函数", en: "Activation function", text: "神经元在加权求和之后过的那道门：一个函数，只看加权求和这一个数，比如阶跃、sigmoid、ReLU。如果每个神经元都只做加权求和，接得再多，每个输出也都是原输入的一个加权求和。", lesson: "neurons/neuron" },
  { term: "阶跃函数", en: "Step function", text: "一种像开关的激活函数。本课约定加权求和大于 0 时输出 1，其余情况输出 0。它的导数在 0 处没有定义，别处都是 0，所以直接拿它反传，这条路径的梯度指不出往哪拧。", lesson: "neurons/neuron" },
  { term: "sigmoid", en: "Sigmoid, logistic function", text: "一种激活函数：σ(z) = 1/(1 + e^−z)，把任何数压到 0 和 1 之间（取不到 0 和 1），加权求和是 0 时正好 0.5，处处有不为 0 的斜率。", lesson: "neurons/neuron" },
  { term: "ReLU", en: "Rectified linear unit", text: "一种激活函数，中文叫修正线性单元，公式是 max(0, z)。输入小于等于 0 时输出 0，正数原样通过。负半边的斜率是 0，正半边是 1，在 0 处有折点。", lesson: "neurons/neuron" },
  // ---- end neurons/neuron ----
  // ---- 3.1 把文字变成数字（tokens）· tokenization ----
  { term: "token", en: "Token", text: "模型处理文字的单位：分词器切出来的一段，每一段对应一个编号。可以是一个字、几个字、词的一部分，甚至一个字的几个字节。", lesson: "tokens/tokenization" },
  { term: "分词器", en: "Tokenizer", text: "把文字切成 token、把 token 换回文字的程序。本课的 BPE 分词器先把文字分块，再在块内按学到的规则合并。", lesson: "tokens/tokenization" },
  { term: "词表", en: "Vocabulary", text: "一个分词器所有能用的 token。每个 token 有一个编号。", lesson: "tokens/tokenization" },
  { term: "BPE", en: "Byte pair encoding", text: "字节对编码：从很小的单位起步，反复把语料里最常挨在一起的一对合成一块，每合一次词表多一个。编码新文字时按同样的顺序合并。", lesson: "tokens/tokenization" },
  { term: "字节", en: "Byte", text: "一个字节能表示 256 种值。按 UTF-8 编码，一个字符占 1 到 4 个字节，常用汉字占 3 个。", lesson: "tokens/tokenization" },
  // ---- end tokens/tokenization ----
  // ---- 4.1 预训练（pretraining）· train-gpt ----
  { term: "停靠点", en: "Checkpoint", text: "训练里停下来看一眼模型的那些步数。本课在第 0、25、50……3200 步看：让模型试写一批联句，量四项读数，用留出的 101 联完整原句作参照。验证损失另从留出的文本里抽片段算。工程里的 checkpoint 是训练状态的快照，可以只含权重；要接着训时，常连优化器状态一起存。", lesson: "pretraining/train-gpt" },
  { term: "合格联句", en: "Well-formed couplet", text: "本课的一把尺子：五个字、逗号、五个字、句号，然后换行。只量形状，不量意思通不通。自由续写时，换了两次行也未必写成两联合格联句。", lesson: "pretraining/train-gpt" },
  // ---- end pretraining/train-gpt ----
  // ---- 4.1 预训练（pretraining）· next-token ----
  { term: "预训练", en: "Pre-training", text: "先用大量数据训练模型，学到后续任务能用的规律。GPT 练习预测下一个 token，BERT 练习预测被遮住的 token。", lesson: "pretraining/next-token" },
  { term: "下一个 token 预测", en: "Next-token prediction", text: "训练目标：看着前文，给下一个 token 的每一种可能一个概率。损失是正确 token 那份概率的信息量，各个位置取平均。", lesson: "pretraining/next-token" },
  { term: "自监督", en: "Self-supervision", text: "训练用的正确答案直接取自数据本身，不用人另外标注。比如 GPT 用紧接着的下一个 token 当答案，BERT 用被遮住的 token 当答案。", lesson: "pretraining/next-token" },
  { term: "BERT", en: "Bidirectional Encoder Representations from Transformers", text: "2018 年提出的一种预训练模型：随机遮住一部分 token，看两边的字来猜被遮的，不是只看前文猜下一个。", lesson: "pretraining/next-token" },
  // ---- end pretraining/next-token ----
  // ---- 3.1 把文字变成数字（tokens）· position ----
  { term: "位置编码", en: "Positional encoding", text: "把「第几位」写进模型的办法。常见做法：给每个位置一个向量，加到输入向量上（向量可以训练，也可以按正弦公式算）；或在注意力里按位置旋转查询和键。", lesson: "tokens/position" },
  { term: "位置向量", en: "Position embedding", text: "位置表里的一行：第几位就取第几行，加到这个位置的 token 向量上。学出来的位置向量和模型的其他数字一起训练，表只有训练时定下的那么多行。", lesson: "tokens/position" },
  { term: "旋转位置编码", en: "Rotary position embedding, RoPE", text: "在注意力里把查询和键按各自的位置旋转一个角度，两者的点积里，位置只以「键比查询靠后几位」这个差出现。Su 等人 2021 年提出。", lesson: "tokens/position" },
  // ---- end tokens/position ----
  // ---- 3.1 把文字变成数字（tokens）· embedding-table ----
  { term: "向量表", en: "Embedding table", text: "一张参数表，行数是词表大小，列数是模型的宽度。第 i 行是编号 i 的 token 进模型时换成的那串数，和别的参数一起训练出来。也叫嵌入矩阵。", lesson: "tokens/embedding-table" },
  { term: "one-hot", en: "One-hot vector", text: "一个长度等于词表大小的向量，只有一个位置是 1，其余是 0。拿它乘向量表，得到的就是对应的那一行。", lesson: "tokens/embedding-table" },
  { term: "权重共享（输入和输出）", en: "Weight tying", text: "同一张向量表用两次：入口按编号取行，出口和每一行做点积给下一个 token 打分。有的模型这样做，有的两头各用一张表。", lesson: "tokens/embedding-table" },
  // ---- end tokens/embedding-table ----
  // ---- 3.3 拼成 Transformer（transformer）· block ----
  { term: "block", en: "Transformer block", text: "Transformer 里重复叠放的单元。本课的模型里，一个 block 先做注意力、再做 MLP，两者都是读归一化过的向量、把结果加回残差流。", lesson: "transformer/block" },
  { term: "残差流", en: "Residual stream", text: "每个位置上从第一层传到最后一层的那个向量。各个子层从它读数，把算出的结果加回它上面。", lesson: "transformer/block" },
  { term: "MLP", en: "Multilayer perceptron, position-wise feed-forward network", text: "多层感知机。本课模型里 block 的第二个子层由两个线性层夹着一个激活函数组成，中间通常更宽。各位置单独计算，共用一套参数。论文里叫逐位置的前馈网络。", lesson: "transformer/block" },
  { term: "GELU", en: "Gaussian Error Linear Unit", text: "一种激活函数，x·Φ(x)，Φ 是标准正态分布的累积分布函数。大体像 ReLU，但没有折角，负半边略低于 0。", lesson: "transformer/block" },
  { term: "前置归一化", en: "Pre-layer normalization, pre-LN", text: "把层归一化放在子层的输入端，子层的结果加回没归一化的残差流。2017 年原论文放在相加之后，叫后置归一化。", lesson: "transformer/block" },
  // ---- end transformer/block ----
  // ---- 4.2 生成与推理（inference）· sampling ----
  { term: "温度", en: "Temperature", text: "采样前把模型给的分数除以的一个正数。小于 1 让高的更高，大于 1 让分布更平，名次不变；0 表示直接取最高分。", lesson: "inference/sampling" },
  { term: "top-k", en: "Top-k sampling", text: "只从概率最高的 k 个 token 里抽，其余记为 0，再按比例放大。", lesson: "inference/sampling" },
  { term: "top-p", en: "Nucleus sampling", text: "从概率最高的开始累计，加够 p 就停，只从这些里抽。留几个随分布形状变，也叫核采样。", lesson: "inference/sampling" },
  // ---- end inference/sampling ----
  // ---- 4.2 生成与推理（inference）· hallucination ----
  { term: "幻觉", en: "Hallucination", text: "模型生成的看着合理、其实是错的或编造的内容。", lesson: "inference/hallucination" },
  // ---- end inference/hallucination ----
  // ---- 4.2 生成与推理（inference）· kv-cache ----
  // ---- end inference/kv-cache ----
  // ---- 4.1 预训练（pretraining）· data ----
  { term: "清洗", en: "Data cleaning", text: "训练前按规则或分类器，把不像正文的内容（导航栏、广告、乱码等）从语料里删掉。", lesson: "pretraining/data" },
  { term: "去重", en: "Deduplication", text: "把一模一样或几乎一样的文本只留一份。去得太狠不一定更好，力度要靠对照实验定。", lesson: "pretraining/data" },
  { term: "配比", en: "Data mixing", text: "训练语料里各类来源各占多大比例、各读几遍。由做模型的人决定。", lesson: "pretraining/data" },
  // ---- end pretraining/data ----
  // ---- 4.1 预训练（pretraining）· scale ----
  { term: "规模定律", en: "Scaling law", text: "一样东西（参数、数据或算力）加多、别的不拖后腿时，损失大致按幂律下降的经验规律，用小规模实验拟合，再往大处推测。指数和语料、训练办法、规模有关。", lesson: "pretraining/scale" },
  // ---- end pretraining/scale ----
  // ---- 4.1 预训练（pretraining）· in-context ----
  { term: "上下文学习", en: "In-context learning", text: "把任务说明和几个例子写进这一次的输入，模型照着做，参数一个不改。为什么能做到还在研究。", lesson: "pretraining/in-context" },
  // ---- end pretraining/in-context ----
  // ---- 3.3 拼成 Transformer（transformer）· three-shapes ----
  { term: "交叉注意力", en: "Cross-attention", text: "查询来自一路数据，键和值来自另一路。翻译时，解码器用查询读取编码器的输出。文生图时，图像这一路可以向文字提问。", lesson: "transformer/three-shapes" },
  // ---- end transformer/three-shapes ----
  // ---- 3.3 拼成 Transformer（transformer）· modern-llm ----
  { term: "RMSNorm", en: "Root mean square layer normalization", text: "一种归一化：不减平均值，只按各数的均方根缩放，再乘学出来的倍数。", lesson: "transformer/modern-llm" },
  { term: "SwiGLU", en: "Swish-gated linear unit", text: "一种带门的 MLP。一路经过 Swish 激活函数，再和另一路对应的数相乘，最后收回原来的宽度。这里的 Swish 把 x 乘以 sigmoid(x)。", lesson: "transformer/modern-llm" },
  { term: "专家混合", en: "Mixture of experts, MoE", text: "把 MLP 换成好几个专家网络，路由器给每个 token 挑少数几个来算。参数很多，单个 token 只用到一部分。", lesson: "transformer/modern-llm" },
  // ---- end transformer/modern-llm ----
  // ---- 3.3 拼成 Transformer（transformer）· efficient-attention ----
  { term: "分组查询注意力", en: "Grouped-query attention, GQA", text: "把查询头分组，每组共用一套键和值。缓存按组数缩小。", lesson: "transformer/efficient-attention" },
  { term: "滑动窗口注意力", en: "Sliding window attention", text: "每个位置只读最近的若干个位置。更远的信息要靠叠层一段段传过来。", lesson: "transformer/efficient-attention" },
  // ---- end transformer/efficient-attention ----
  // ---- 4.3 强化学习（rl）· reward ----
  { term: "强化学习", en: "Reinforcement learning", text: "靠试错来学：做动作、拿分数，让长期累计的分数尽量高。没有人告诉它每一步该做什么。", lesson: "rl/reward" },
  { term: "智能体", en: "Agent", text: "强化学习里做决定的一方。它看到情况、选动作。", lesson: "rl/reward" },
  { term: "环境", en: "Environment", text: "智能体面对的一切。它接收动作，给出下一个情况和奖励。", lesson: "rl/reward" },
  { term: "奖励", en: "Reward", text: "环境在每一步给的一个数。它只评价刚做的动作，不说该做哪个。", lesson: "rl/reward" },
  { term: "策略", en: "Policy", text: "从看到的情况到动作的对应，可以是固定的，也可以带随机。", lesson: "rl/reward" },
  { term: "价值", en: "Value", text: "从某个情况出发，往后总共能指望拿到的奖励。", lesson: "rl/reward" },
  { term: "探索与利用", en: "Exploration and exploitation", text: "利用是选目前看来最好的动作，探索是试别的，以便看清它们到底多好。", lesson: "rl/reward" },
  { term: "ε-贪心", en: "ε-greedy", text: "以概率 ε 从全部动作里随机选一个，其余时候选目前估计最好的。ε = 0.1 就是一成机会随机选。", lesson: "rl/reward" },
  { term: "UCB", en: "Upper confidence bound", text: "给每个动作的平均分加一项加分，试得越少加分越大，挑加分后最高的。", lesson: "rl/reward" },
  // ---- end rl/reward ----
  // ---- 4.3 强化学习（rl）· q-learning ----
  { term: "Q 值", en: "Action value", text: "在某个状态下做某个动作、之后都走好，能指望的总奖励（未来的打过折）。", lesson: "rl/q-learning" },
  { term: "Q 学习", en: "Q-learning", text: "给每个状态和动作记一个 Q 值，每走一步把它朝「奖励 + 折扣 × 下一状态最高的 Q 值」挪一段。", lesson: "rl/q-learning" },
  { term: "折扣", en: "Discount factor", text: "0 到 1 之间的数 γ。奖励每晚一步，就多乘一次 γ：γ 小于 1 时，越远的奖励或惩罚影响越小；等于 1 就是不打折。", lesson: "rl/q-learning" },
  // ---- end rl/q-learning ----
  // ---- 4.3 强化学习（rl）· policy-gradient ----
  { term: "策略梯度", en: "Policy gradient", text: "不记每个动作值多少，直接沿让总奖励变高的方向调策略的参数。", lesson: "rl/policy-gradient" },
  { term: "REINFORCE", en: "REINFORCE", text: "最基本的策略梯度规则：得分高于基线，就让刚才的动作更容易再出现，低于就相反。", lesson: "rl/policy-gradient" },
  { term: "基线（强化学习）", en: "Baseline", text: "给得分当参照的数，比如之前的平均分。它不随这次动作变，平均方向不变，抖动可以小很多。", lesson: "rl/policy-gradient" },
  // ---- end rl/policy-gradient ----
  // ---- 4.3 强化学习（rl）· rl-landmarks ----
  { term: "自我对弈", en: "Self-play", text: "让模型和自己下棋或对抗，用胜负当奖励，对手随着它一起变强。", lesson: "rl/rl-landmarks" },
  { term: "奖励黑客", en: "Reward hacking", text: "智能体找到让分数很高、却不是设计者想要结果的做法。错在分数和目的不一致。", lesson: "rl/rl-landmarks" },
  { term: "RLHF", en: "Reinforcement learning from human feedback", text: "用人的反馈做强化学习。常见做法是用人给回答排的顺序训练奖励模型，再让语言模型争取高分，同时限制它别离原模型太远。", lesson: "rl/rl-landmarks" },
  // ---- end rl/rl-landmarks ----
  // ---- 5.1 扩散与生成模型（diffusion）· generative ----
  { term: "生成模型", en: "Generative model", text: "学出数据的分布，再从中取样，造出像例子的新样本。", lesson: "diffusion/generative" },
  { term: "潜变量", en: "Latent variable", text: "不直接出现在数据里、但模型用来生成数据的一组数。变分自编码器先抽潜变量，再解码成样本。", lesson: "diffusion/generative" },
  // ---- end diffusion/generative ----
  // ---- 5.1 扩散与生成模型（diffusion）· denoising ----
  { term: "扩散模型", en: "Diffusion model", text: "训练时给数据逐步掺噪声，让网络学着去噪；生成时从纯噪声出发一步步去噪。", lesson: "diffusion/denoising" },
  { term: "前向过程", en: "Forward process", text: "扩散里给数据掺噪声、直到只剩噪声的那条固定的路，不用学。", lesson: "diffusion/denoising" },
  { term: "去噪", en: "Denoising", text: "根据带噪样本和噪声水平估计怎样变干净。可以猜噪声，也可以直接猜干净样本。", lesson: "diffusion/denoising" },
  // ---- end diffusion/denoising ----
  // ---- 5.1 扩散与生成模型（diffusion）· guidance ----
  { term: "条件生成", en: "Conditional generation", text: "生成时把要求（类别、文字）一起交给网络。", lesson: "diffusion/guidance" },
  { term: "无分类器引导", en: "Classifier-free guidance, CFG", text: "同一个网络看条件和不看条件各猜一次，把两者的差放大。", lesson: "diffusion/guidance" },
  { term: "引导强度", en: "Guidance scale", text: "放大那个差的倍数。适当加大通常更符合要求，花样可能变少。过强反而可能跑样。", lesson: "diffusion/guidance" },
  // ---- end diffusion/guidance ----
  // ---- 5.1 扩散与生成模型（diffusion）· latent-diffusion ----
  { term: "自编码器", en: "Autoencoder", text: "编码器把输入变成一组数，解码器再用它们还原输入，训练目标是还原得像。这组数可以更少，也可以更多但每次只用其中几个。", lesson: "diffusion/latent-diffusion" },
  { term: "潜空间", en: "Latent space", text: "压缩后的那串数所在的空间。潜扩散在这里去噪。", lesson: "diffusion/latent-diffusion" },
  { term: "文字编码器", en: "Text encoder", text: "把一句话变成一组向量，供去噪网络参考。", lesson: "diffusion/latent-diffusion" },
  // ---- end diffusion/latent-diffusion ----
  // ---- 5.1 扩散与生成模型（diffusion）· flow-matching ----
  { term: "流匹配", en: "Flow matching", text: "让网络回归一个速度场，沿着它把噪声走成数据。常见做法用直线把两端连起来。", lesson: "diffusion/flow-matching" },
  { term: "速度场", en: "Velocity field", text: "空间里每一处、每个时刻该往哪走、走多快。", lesson: "diffusion/flow-matching" },
  { term: "一致性模型", en: "Consistency model", text: "学着从路上任一处直接给出终点，可以一步生成。", lesson: "diffusion/flow-matching" },
  // ---- end diffusion/flow-matching ----
  // ---- 7.3 Agent 的解剖（agent）· tool-design ----
  { term: "工具结果", en: "Tool result", text: "程序执行工具后交回模型的内容。后续请求只要还带着它，它就继续占输入。", lesson: "agent/tool-design" },
  // ---- end agent/tool-design ----
  // ---- 7.3 Agent 的解剖（agent）· protocols ----
  { term: "MCP", en: "Model Context Protocol", text: "程序和工具服务之间的一套协议：问有哪些工具、发调用、拿结果。发给模型什么由程序决定。", lesson: "agent/protocols" },
  { term: "A2A", en: "Agent2Agent Protocol", text: "两个 Agent 之间的协议：对方可以直接回复，也可以建立一个能查进度、取结果的任务。", lesson: "agent/protocols" },
  // ---- end agent/protocols ----
  // ---- 7.3 Agent 的解剖（agent）· workflows ----
  { term: "工作流", en: "Workflow", text: "模型调用和工具按代码里预先写好的路径走。和它相对的是 Agent：下一步由模型的输出决定。", lesson: "agent/workflows" },
  { term: "提示链", en: "Prompt chaining", text: "把任务拆成固定几步，上一步的输出交给下一步。", lesson: "agent/workflows" },
  { term: "路由", en: "Routing", text: "先把输入分类，再交给为这一类准备的那条处理路。", lesson: "agent/workflows" },
  { term: "评估者-优化者", en: "Evaluator-optimizer", text: "一个模型调用生成结果，另一个按标准评审，按意见修改。", lesson: "agent/workflows" },
  // ---- end agent/workflows ----
  // ---- 7.3 Agent 的解剖（agent）· planning ----
  { term: "外部反馈", en: "External feedback", text: "不靠模型自己判断的检查结果，比如跑测试的报错、程序逐条核对的结果，交回给模型去改。", lesson: "agent/planning" },
  // ---- end agent/planning ----
  // ---- 4.4 后训练（post-training）· sft ----
  { term: "指令微调", en: "Instruction tuning", text: "用指令和示范回答接着训练模型，让它学会按要求完成任务。", lesson: "post-training/sft" },
  { term: "聊天模板", en: "Chat template", text: "把对话里的各条消息按固定格式拼成一串 token 的规则，常用特殊 token 标出谁在说话、哪里结束。不同模型的格式可能不一样。", lesson: "post-training/sft" },
  { term: "有监督微调", en: "Supervised fine-tuning (SFT)", text: "拿示范回答当正确答案，接着做下一个 token 预测，常常只在回答部分算损失。", lesson: "post-training/sft" },
  // ---- end post-training/sft ----
  // ---- 4.4 后训练（post-training）· lora ----
  { term: "LoRA", en: "Low-rank adaptation", text: "冻住预训练模型的参数，给要调整的矩阵各加一对可训练的小矩阵，把乘积加到原矩阵上。", lesson: "post-training/lora" },
  { term: "秩", en: "Rank", text: "矩阵中独立方向的个数。LoRA 把两个小矩阵相接处的宽度叫作秩设置 r，乘积的实际秩最多是 r。", lesson: "post-training/lora" },
  // ---- end post-training/lora ----
  // ---- 4.4 后训练（post-training）· preference ----
  { term: "奖励模型", en: "Reward model", text: "给一个回答打分的模型，训练目标是让人更喜欢的回答得分更高。", lesson: "post-training/preference" },
  { term: "DPO", en: "Direct preference optimization", text: "直接用「哪个回答更好」的数据训练语言模型：目标是让挑中与落选回答的概率比高于训练前，不另训奖励模型。", lesson: "post-training/preference" },
  // ---- end post-training/preference ----
  // ---- 4.4 后训练（post-training）· distillation ----
  { term: "蒸馏", en: "Knowledge distillation", text: "让小模型（学生）学大模型（老师）给出的概率分布或生成的数据，把老师的行为搬到更小的模型上。", lesson: "post-training/distillation" },
  { term: "软标签", en: "Soft targets", text: "不只给一个正确答案，而是给每个候选一个概率。相对地，只给正确答案叫硬标签。", lesson: "post-training/distillation" },
  // ---- end post-training/distillation ----
  // ---- 4.2 生成与推理（inference）· quantization ----
  { term: "量化", en: "Quantization", text: "用更少的位数存权重或中间结果：定一个步长，把数舍成整数，用时乘回步长。本课为让正负刻度对称，留一种编码不用，舍入误差最多半个步长。", lesson: "inference/quantization" },
  // ---- end inference/quantization ----
  // ---- 4.2 生成与推理（inference）· speculative ----
  { term: "投机解码", en: "Speculative decoding", text: "先让便宜的草稿猜几个 token，大模型一次核对，按概率比接受或拒绝。输出分布和只用大模型一样。", lesson: "inference/speculative" },
  { term: "草稿模型", en: "Draft model", text: "投机解码里负责先猜的小模型，也可以是一张查表；只对轮到判定的猜字算接受率，拒绝后剩下的猜字作废。", lesson: "inference/speculative" },
  // ---- end inference/speculative ----
  // ---- 4.2 生成与推理（inference）· serving ----
  { term: "静态批处理", en: "Static batching", text: "把几个请求拼成一批一起算，可以逐字发，等最长的请求写完才一起交付完整结果、腾出位置。", lesson: "inference/serving" },
  { term: "连续批处理", en: "Continuous batching", text: "每让模型走一步就重新安排批里有谁：做完的离开，排队的补进来。也叫按迭代调度。", lesson: "inference/serving" },
  { term: "吞吐", en: "Throughput", text: "单位时间里服务一共生成多少 token。", lesson: "inference/serving" },
  { term: "首字等待", en: "Time to first token", text: "从发出请求到看见第一个生成的 token 用了多久，包括排队时间。", lesson: "inference/serving" },
  // ---- end inference/serving ----
  // ---- 5.2 多模态（multimodal）· vit ----
  { term: "图像块", en: "Patch", text: "把图像切成大小相同的小方块，每块摊平后经过线性变换，当作一个 token 交给 Transformer。", lesson: "multimodal/vit" },
  { term: "ViT", en: "Vision Transformer", text: "把图像块当 token 序列、用 Transformer 编码器处理图像的模型。", lesson: "multimodal/vit" },
  // ---- end multimodal/vit ----
  // ---- 5.2 多模态（multimodal）· clip ----
  { term: "对比学习", en: "Contrastive learning", text: "通过比较来学。比如 CLIP 把图和文字一起训练，让配对的向量方向更接近，既用图选文字，也用文字选图。", lesson: "multimodal/clip" },
  { term: "零样本分类", en: "Zero-shot classification", text: "不为这个任务另外训练分类器，把类别写成文字，挑和输入最像的那个。", lesson: "multimodal/clip" },
  // ---- end multimodal/clip ----
  // ---- 5.2 多模态（multimodal）· vlm ----
  { term: "多模态大模型", en: "Multimodal / vision-language model", text: "除了文字，还能把图像、声音等变成向量、一起送进语言模型处理的模型。", lesson: "multimodal/vlm" },
  { term: "投影层", en: "Projection layer", text: "接在编码器和语言模型之间的变换，最简单是一个线性层，把向量换成语言模型的宽度。", lesson: "multimodal/vlm" },
  // ---- end multimodal/vlm ----
  // ---- 5.2 多模态（multimodal）· video-world ----
  { term: "世界模型", en: "World model", text: "预测环境下一步状态的模型，有时还会用到动作。可以只预测压缩后的状态，不必画出画面。这个词的用法并不统一。", lesson: "multimodal/video-world" },
  // ---- end multimodal/video-world ----
  // ---- 7.3 Agent 的解剖（agent）· agent-context ----
  { term: "压缩", en: "Compaction", text: "把上下文里的旧内容改写成更短的摘要，用摘要接着往下做。漏掉的细节光看摘要找不到，原记录还能读时可以回查。", lesson: "agent/agent-context" },
  { term: "子代理", en: "Sub-agent", text: "在单独的上下文里做一段活的模型调用或 Agent，只把结果交回给主线。", lesson: "agent/agent-context" },
  // ---- end agent/agent-context ----
  // ---- 7.3 Agent 的解剖（agent）· memory-skills ----
  { term: "记忆", en: "Memory", text: "Agent 存在模型外面、以后再放进输入的内容，比如对话记录和笔记。模型参数并没有因此改变。", lesson: "agent/memory-skills" },
  { term: "技能", en: "Skill", text: "一套做事的说明写成的文件（可带脚本和资料）。先带目录，按需读正文。目录和读取工具的说明也占输入。", lesson: "agent/memory-skills" },
  // ---- end agent/memory-skills ----
  // ---- 7.3 Agent 的解剖（agent）· harness ----
  { term: "驾驭层", en: "Harness", text: "模型之外的那套程序：拼上下文、调模型、校验和执行工具、记日志、断了以后续跑。", lesson: "agent/harness" },
  { term: "幂等键", en: "Idempotency key", text: "标记同一次操作的编号。重试沿用它，支持幂等的接收方就能在记录有效期内认出重复，避免办两遍。", lesson: "agent/harness" },
  // ---- end agent/harness ----
  // ---- 7.3 Agent 的解剖（agent）· permissions ----
  { term: "沙箱", en: "Sandbox", text: "由系统强制划出的运行范围：程序能读写哪些文件、能连哪些网络地址。", lesson: "agent/permissions" },
  { term: "审批", en: "Approval", text: "某些动作执行前先停下来等人同意。问得太多，人容易不细看就点同意。", lesson: "agent/permissions" },
  { term: "凭证", en: "Credential", text: "证明身份用的密钥或令牌。可以由代理程序保管，Agent 用得上身份但拿不到它。", lesson: "agent/permissions" },
  // ---- end agent/permissions ----
  // ---- 7.1 提示与上下文（context）· window ----
  { term: "上下文窗口", en: "Context window", text: "模型一次能容纳的输入和回答的总长度上限，按 token 算。系统提示、工具定义、历史、资料和这次要写的回答都算在里面。", lesson: "context/window" },
  // ---- end context/window ----
  // ---- 7.1 提示与上下文（context）· prompting ----
  { term: "提示", en: "Prompt", text: "这一次输入里由你写的那部分文字：要做什么、给什么材料、要什么样的输出。它不改模型的参数。", lesson: "context/prompting" },
  { term: "结构化输出", en: "Structured output", text: "让回答按固定的结构给出，方便程序读。有些接口能在生成时就按给定的 JSON Schema 限制格式；值对不对仍要另查。", lesson: "context/prompting" },
  // ---- end context/prompting ----
  // ---- 7.1 提示与上下文（context）· prompt-caching ----
  { term: "提示缓存", en: "Prompt caching", text: "服务方暂时保留输入开头的计算结果。下次输入有相同的开头时，符合缓存规则的部分可以复用。输入 token 数不变。", lesson: "context/prompt-caching" },
  // ---- end context/prompt-caching ----
  // ---- 7.1 提示与上下文（context）· context-engineering ----
  { term: "上下文工程", en: "Context engineering", text: "决定这一次请求里给模型看什么、放在哪、放多少：挑资料、去掉过时的、给历史做摘要，目标是够用又干净的一份。", lesson: "context/context-engineering" },
  // ---- end context/context-engineering ----
  // ---- 7.1 提示与上下文（context）· context-rot ----
  { term: "长上下文退化", en: "Context rot", text: "窗口还装得下，回答质量却随放进去的材料变多而下降。下降多少要看模型和任务。", lesson: "context/context-rot" },
  // ---- end context/context-rot ----
  // ---- 6.1 可解释性（interpretability）· probing ----
  { term: "探针", en: "Probe", text: "另外训练的一个小读数器，读模型某一层的向量，看某项信息能不能分出来。", lesson: "interpretability/probing" },
  { term: "logit lens", en: "Logit lens", text: "把中间层的向量直接送进输出层，看此刻哪个 token 排第一。", lesson: "interpretability/probing" },
  // ---- end interpretability/probing ----
  // ---- 6.1 可解释性（interpretability）· superposition ----
  { term: "特征（模型内部）", en: "Feature", text: "模型表示的一项信息。叠加假说认为它对应激活空间里的一个方向。", lesson: "interpretability/superposition" },
  { term: "叠加", en: "Superposition", text: "用有限的维度表示比维度更多的特征。按叠加假说，方向不垂直时可能互相干扰。", lesson: "interpretability/superposition" },
  { term: "多义神经元", en: "Polysemantic neuron", text: "对好几类不相干的输入都有反应的神经元。", lesson: "interpretability/superposition" },
  { term: "稀疏度", en: "Sparsity", text: "玩具模型里，一个特征这次不出现的概率。越高越难得同时出现。", lesson: "interpretability/superposition" },
  // ---- end interpretability/superposition ----
  // ---- 6.1 可解释性（interpretability）· sae ----
  { term: "稀疏自编码器", en: "Sparse autoencoder, SAE", text: "把激活写成很多候选特征里少数几个之和，再还原回去的小网络。", lesson: "interpretability/sae" },
  { term: "字典学习", en: "Dictionary learning", text: "从数据里学一套方向，让每个样本只用其中少数几个就能拼出来。", lesson: "interpretability/sae" },
  // ---- end interpretability/sae ----
  // ---- 6.1 可解释性（interpretability）· circuits ----
  { term: "归纳头", en: "Induction head", text: "前面出现过「甲乙」，再看到「甲」时提高「乙」概率的注意力头。一种经典实现是和前一层看前一个位置的头配合。", lesson: "interpretability/circuits" },
  { term: "激活替换", en: "Activation patching", text: "跑一个输入时，把某处的中间数换成另一个输入算出来的，看输出怎么变。", lesson: "interpretability/circuits" },
  { term: "归因图", en: "Attribution graph", text: "用替身模型为一条提示画的图，表示哪个特征直接推动了哪个。输出对齐也不保证过程相同。", lesson: "interpretability/circuits" },
  // ---- end interpretability/circuits ----
  // ---- 4.4 后训练（post-training）· rlvr ----
  { term: "可验证奖励", en: "Verifiable reward", text: "由程序查出对错、直接当奖励的分数，例如比对数学题的最后答案、跑测试用例。用它做强化学习常缩写成 RLVR。", lesson: "post-training/rlvr" },
  // ---- end post-training/rlvr ----
  // ---- 4.4 后训练（post-training）· reasoning ----
  { term: "思维链", en: "Chain of thought", text: "模型在给出答案前写出的一段中间步骤。它是生成出来的文字，不等于内部计算的记录。", lesson: "post-training/reasoning" },
  { term: "推理模型", en: "Reasoning model", text: "经过专门训练、能在作答时投入更多计算的语言模型。常先生成中间步骤，过程可长可短，也未必全部展示。", lesson: "post-training/reasoning" },
  // ---- end post-training/reasoning ----
  // ---- 4.4 后训练（post-training）· character ----
  { term: "系统提示", en: "System prompt", text: "放在对话前面的一段说明，交代模型的角色、风格、任务范围和规则。它是输入的一部分，占用 token，不改模型参数。", lesson: "post-training/character" },
  { term: "行为规范", en: "Model spec", text: "公司写下的模型应当怎样表现的文件，可用来指导训练；实际模型不一定处处做到。", lesson: "post-training/character" },
  // ---- end post-training/character ----
  // ---- 7.2 检索（retrieval）· vector-search ----
  { term: "检索", en: "Retrieval", text: "从一堆资料里找出和问题相关的那几段。", lesson: "retrieval/vector-search" },
  { term: "关键词检索", en: "Keyword search", text: "按问法和段落里相同的字词打分。原样的型号、人名好找，换了说法可能找不到。", lesson: "retrieval/vector-search" },
  { term: "BM25", en: "Okapi BM25", text: "一种常用的关键词打分：相同的词越稀有分越高，段落越长打一点折。", lesson: "retrieval/vector-search" },
  { term: "向量检索", en: "Vector search", text: "把问题和资料都换成向量，按相似度找段落。本课用余弦相似度比方向。", lesson: "retrieval/vector-search" },
  { term: "近似最近邻", en: "Approximate nearest neighbor (ANN)", text: "只比一部分向量的查找办法：快很多，代价是可能漏掉真正最近的那个。", lesson: "retrieval/vector-search" },
  // ---- end retrieval/vector-search ----
  // ---- 7.2 检索（retrieval）· rag ----
  { term: "检索增强生成", en: "Retrieval-augmented generation (RAG)", text: "回答前先检索相关资料，再让模型结合资料生成答案。更新资料时可以只改资料库。", lesson: "retrieval/rag" },
  { term: "切块", en: "Chunking", text: "把长资料切成小段，作为检索的单位。太小拆散条件，太大夹带无关内容。", lesson: "retrieval/rag" },
  { term: "重排", en: "Reranking", text: "对召回出来的少量候选用更细的办法重新排序，只留最前面几段。", lesson: "retrieval/rag" },
  // ---- end retrieval/rag ----
  // ---- 7.2 检索（retrieval）· agentic-search ----
  { term: "固定流水线", en: "Fixed retrieval pipeline", text: "查几次、查什么、交给模型什么，都由程序事先定好。", lesson: "retrieval/agentic-search" },
  { term: "即时检索", en: "Agentic (just-in-time) search", text: "模型在任务进行中用搜索、打开这类工具按需取资料，看过结果再决定下一步。", lesson: "retrieval/agentic-search" },
  // ---- end retrieval/agentic-search ----
  // ---- 7.2 检索（retrieval）· rag-failures ----
  { term: "忠实度", en: "Faithfulness", text: "回答里说的话，在给它的资料里有没有依据。忠实不等于正确：资料错了，照说也算忠实。", lesson: "retrieval/rag-failures" },
  // ---- end retrieval/rag-failures ----
  // ---- 7.2 检索（retrieval）· rag-or-finetune ----
  { term: "长上下文", en: "Long context", text: "模型一次能处理很长的输入。窗口够大时，可以放入全文。每问都占用全文的空间。", lesson: "retrieval/rag-or-finetune" },
  // ---- end retrieval/rag-or-finetune ----
  // ---- 6.2 评测（evals）· noise ----
  { term: "配对比较", en: "Paired comparison", text: "两个模型答同一批题时，逐题算两者之差，再用这些差估计分差的误差。两个模型越常同对同错，误差通常越小。", lesson: "evals/noise" },
  // ---- end evals/noise ----
  // ---- 6.2 评测（evals）· benchmarks ----
  { term: "基准", en: "Benchmark", text: "一套固定的题和判分办法，用来比模型。分数只说明模型在这套题上的表现。", lesson: "evals/benchmarks" },
  { term: "基准饱和", en: "Benchmark saturation", text: "模型分数挤在满分附近，题目很难再分出高下。单看分数高低还不能断定饱和。", lesson: "evals/benchmarks" },
  // ---- end evals/benchmarks ----
  // ---- 6.2 评测（evals）· judging ----
  { term: "成对比较", en: "Pairwise comparison", text: "给评审两个回答，只问哪个更好。比给单个回答打分容易，许多次胜负可以拟合成排名。", lesson: "evals/judging" },
  { term: "模型当裁判", en: "LLM-as-a-judge", text: "让一个大模型评判回答的好坏。便宜，但可能偏向位置、长度或自己生成的回答。", lesson: "evals/judging" },
  { term: "位置偏差", en: "Position bias", text: "评审倾向于选排在某个位置的回答。交换顺序再评，能看出这次选择是否跟着位置走。要判断偏向是否稳定，还得多测几对。", lesson: "evals/judging" },
  // ---- end evals/judging ----
  // ---- 6.2 评测（evals）· your-evals ----
  { term: "评测集", en: "Eval set", text: "一组固定的例子和正确答案（或评分要求），改了提示或换了模型就重跑一遍。", lesson: "evals/your-evals" },
  { term: "判分规则", en: "Grading rule", text: "怎么判一条回复算对。能用程序判就用程序判，并且要和下游读回复的方式一致。", lesson: "evals/your-evals" },
  // ---- end evals/your-evals ----
  // ---- 7.5 安全、成本与上线（ship）· prompt-injection ----
  { term: "提示注入", en: "Prompt injection", text: "模型把输入里本不该听从的话当成指令，偏离原来的任务。模型读到的指令和数据之间没有硬隔离。", lesson: "ship/prompt-injection" },
  { term: "间接提示注入", en: "Indirect prompt injection", text: "要求藏在模型读到的外部内容里，比如网页、邮件、别人上传的文件。", lesson: "ship/prompt-injection" },
  // ---- end ship/prompt-injection ----
  // ---- 7.5 安全、成本与上线（ship）· injection-defense ----
  { term: "致命三要素", en: "Lethal trifecta", text: "能访问私人数据、会读到不可信内容、能对外通信，三样同时具备时数据可能被带出去。", lesson: "ship/injection-defense" },
  // ---- end ship/injection-defense ----
  // ---- 7.5 安全、成本与上线（ship）· cost-latency ----
  { term: "模型路由", en: "Model routing", text: "按请求的难易，分给不同档位的模型来答。", lesson: "ship/cost-latency" },
  // ---- end ship/cost-latency ----
  // ---- 7.5 安全、成本与上线（ship）· alignment ----
  { term: "对齐", en: "Alignment", text: "让模型做出的行为符合人们真正想要的目标。", lesson: "ship/alignment" },
  { term: "古德哈特现象", en: "Goodhart's law", text: "指标和目标有偏差时，使劲优化可能让分数越来越高，目标反而越来越难达到。", lesson: "ship/alignment" },
  // ---- end ship/alignment ----
  // ---- 7.5 安全、成本与上线（ship）· review-ai ----
  { term: "编造出处", en: "Fabricated citation", text: "模型给出了实际不存在的文献或来源。一时查不到，先标成「未核实」。", lesson: "ship/review-ai" },
  // ---- end ship/review-ai ----
  // ---- 7.4 Agent 系统（agent-systems）· multi-agent ----
  { term: "编排者", en: "Orchestrator", text: "多 Agent 系统里负责拆任务、派给子代理、汇总结论的主 Agent。它可能要调用模型多次。", lesson: "agent-systems/multi-agent" },
  // ---- end agent-systems/multi-agent ----
  // ---- 7.4 Agent 系统（agent-systems）· computer-use ----
  { term: "电脑操作", en: "Computer use", text: "模型看屏幕截图或读屏文本，输出点击和打字，由程序去执行。", lesson: "agent-systems/computer-use" },
  // ---- end agent-systems/computer-use ----
  // ---- 7.4 Agent 系统（agent-systems）· super-agent ----
  { term: "常驻 Agent", en: "Always-on agent", text: "一直在运行、除了人发话也能被事件叫起来干活的 Agent。", lesson: "agent-systems/super-agent" },
  // ---- end agent-systems/super-agent ----
  // ---- 7.4 Agent 系统（agent-systems）· agent-evals ----
  { term: "时间跨度", en: "Time horizon", text: "用熟练的人做任务要花的时间表示任务长短。先定成功率（如 50%），再用整批结果估计 AI 独立完成任务达到这个成功率时对应的人类用时。", lesson: "agent-systems/agent-evals" },
  // ---- end agent-systems/agent-evals ----
  // ---- 8 前沿（frontier）· beyond-attention ----
  { term: "线性注意力", en: "Linear attention", text: "改掉打分方式，让前文可以累进一个固定大小的状态，长度变长时状态不变大。", lesson: "frontier/beyond-attention" },
  { term: "状态空间模型", en: "State space model", text: "逐步更新一个固定大小的状态、再从状态算输出的序列模型。Mamba 是其中一种。", lesson: "frontier/beyond-attention" },
  { term: "扩散语言模型", en: "Diffusion language model", text: "从噪声或被遮住的文字出发，分多步生成文字的语言模型。LLaDA 用反复填空的办法。", lesson: "frontier/beyond-attention" },
  // ---- end frontier/beyond-attention ----
  // ---- 8 前沿（frontier）· continual-learning ----
  { term: "灾难性遗忘", en: "Catastrophic forgetting", text: "接着用新任务的数据训练时，原来会的任务表现突然大幅下降。", lesson: "frontier/continual-learning" },
  { term: "模型合并", en: "Model merging", text: "直接对几个模型的参数做加权或加减，得到一个新模型。", lesson: "frontier/continual-learning" },
  { term: "模型编辑", en: "Model editing", text: "只改模型里某一条知识、尽量不动其他行为的做法。改得全不全需要另外检查。", lesson: "frontier/continual-learning" },
  // ---- end frontier/continual-learning ----
  // ---- 8 前沿（frontier）· embodied ----
  { term: "视觉-语言-动作模型", en: "Vision-language-action model, VLA", text: "看图像、读指令、直接输出机器人动作的模型。动作可以写成离散的 token，也可以由另外的模块生成连续值。", lesson: "frontier/embodied" },
  { term: "闭环", en: "Closed loop", text: "做完一步后重新观测结果，用观测到的差距修正下一步。只做一次、不回头看的叫开环。", lesson: "frontier/embodied" },
  // ---- end frontier/embodied ----
  // ---- 8.1 前沿（frontier）· ai-for-research ----
  { term: "形式语言", en: "Formal language", text: "按严格规则组合符号的语言。Lean 另有程序检查证明里的推理。", lesson: "frontier/ai-for-research" },
  { term: "同行评审", en: "Peer review", text: "请同领域的研究者审稿打分，决定收不收。", lesson: "frontier/ai-for-research" },
  // ---- end frontier/ai-for-research ----
  // ---- 8.1 前沿（frontier）· agi-asi ----
  { term: "AGI", en: "Artificial General Intelligence", text: "常指很多认知任务都能做到人的水平的系统。没有公认定义，门槛和尺子因人而异。", lesson: "frontier/agi-asi" },
  { term: "ASI", en: "Artificial Superintelligence", text: "常指在几乎每个领域都远远超过最强人类头脑的系统。没有公认定义。", lesson: "frontier/agi-asi" },
  // ---- end frontier/agi-asi ----
]
