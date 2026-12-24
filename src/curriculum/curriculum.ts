import { Blocks, Bot, Eye, Gamepad2, Gauge, Image, Layers, Library, Microscope, Network, Play, Rocket, Ruler, Search, Shapes, ShieldCheck, Sigma, Sparkles, Telescope, TrendingDown, Trees, Type, Users, Wrench, Zap } from "lucide-react"
import { defineCurriculum, type Stage } from "jim-learn/kit/config"

export type { Chapter, Level, LessonMeta, LessonRef, Stage } from "jim-learn/kit/config"

/*
 * The whole course in one place: stages → chapters → lessons, in learning
 * order. A lesson's text lives in src/content/<chapter id>/<lesson slug>.mdx;
 * everything the site needs to list, link and search it lives here.
 * A lesson listed here without its .mdx yet shows as「编写中」.
 *
 * Source of truth for slugs and titles: docs/OUTLINE.md.
 * The lookups and paths (LESSONS, findLesson, lessonPath…) are jim-learn/kit's defineCurriculum.
 * vite.config.ts and the kit's scripts load this file in plain Node.
 */

export const STAGES: Stage[] = [
  {
    id: "prologue",
    title: "序章",
    summary: "先动手玩五分钟，再看整门课的地图，然后决定要不要补数学。",
    chapters: [
      {
        id: "start",
        title: "从这里开始",
        summary: "先玩一个只会接下一个字的小模型，再看全课怎么走。",
        icon: Play,
        cover: "map",
        terms: ["语言模型", "概率", "参数", "按概率抽", "全课地图"],
        lessons: [
          { slug: "play", title: "先玩五分钟", summary: "不讲原理，先玩一个只会接下一个字的小模型，建立第一印象。", level: "入门", minutes: 5, keywords: ["体验", "next token", "下一个字", "语言模型", "language model", "唐诗"] },
          { slug: "map", title: "全课地图", summary: "从一条直线到 Agent，全课分成哪几段，每一段为什么排在那里。", level: "入门", minutes: 10, keywords: ["地图", "大纲", "roadmap", "学习路线", "outline", "数学自测", "我的模型"] },
        ],
      },
    ],
  },
  {
    id: "prereq",
    title: "预备 · 数学补给",
    summary: "可以跳过，哪里不会补哪里：入口有 8 道自测题，一题对应一节。",
    chapters: [
      {
        id: "math",
        title: "数学补给",
        summary: "后面要用的向量、导数、概率和高维直觉，哪里不会补哪里，一节补一个。",
        icon: Sigma,
        cover: "matrices",
        terms: ["向量", "导数", "矩阵", "概率", "交叉熵", "置信区间", "余弦相似度"],
        lessons: [
          { slug: "vectors", title: "向量与点积", summary: "两个向量有多像，怎么算成一个数：点积、长度和余弦相似度。", level: "入门", minutes: 10, keywords: ["向量", "vector", "点积", "dot product", "余弦相似度", "cosine similarity", "投影", "projection"] },
          { slug: "matrices", title: "矩阵", summary: "矩阵怎么一次变换一整批向量，两步变换怎么合成一个矩阵。", level: "入门", minutes: 10, keywords: ["矩阵", "matrix", "矩阵乘法", "matrix multiplication", "线性变换", "linear transformation", "转置", "transpose"] },
          { slug: "derivatives", title: "导数", summary: "站在一点上，导数的正负说明往哪边挪一小步函数值会变小；导数为零的地方不一定最低。", level: "入门", minutes: 10, keywords: ["导数", "derivative", "斜率", "slope", "极值", "minimum", "切线", "tangent", "局部最低点", "local minimum"] },
          { slug: "chain-rule", title: "偏导、梯度与链式法则", summary: "只动一个旋钮时的斜率是偏导，排在一起是梯度；函数一层套一层时，各层的斜率相乘。", level: "入门", minutes: 10, keywords: ["偏导", "partial derivative", "梯度", "gradient", "链式法则", "chain rule", "复合函数", "composite function", "方向导数", "directional derivative"] },
          { slug: "probability", title: "概率与分布", summary: "怎么把「不确定」写成数字：概率和分布、条件概率，以及最大似然。", level: "入门", minutes: 10, keywords: ["概率", "probability", "分布", "distribution", "条件概率", "conditional probability", "似然", "likelihood", "最大似然", "maximum likelihood"] },
          { slug: "logs-entropy", title: "对数、信息量与交叉熵", summary: "用对数量出一件事有多意外，再给「猜得准不准」打分。", level: "入门", minutes: 10, keywords: ["对数", "logarithm", "信息量", "information", "熵", "entropy", "交叉熵", "cross-entropy", "比特", "bit"] },
          { slug: "statistics", title: "抽样与估计", summary: "从一把样本推断整体：估计会散开多少，置信区间说的是什么，抽偏了为什么加样本也没用。", level: "入门", minutes: 10, keywords: ["抽样", "sampling", "估计", "estimation", "方差", "variance", "标准误", "standard error", "置信区间", "confidence interval", "抽样偏差", "sampling bias"] },
          { slug: "high-dimensions", title: "高维空间的直觉", summary: "随机的两个方向几乎互相垂直，随机撒的点远近差不多：高维和纸上的直觉哪里不一样。", level: "入门", minutes: 10, keywords: ["高维", "high dimensions", "维度灾难", "curse of dimensionality", "正交", "orthogonal", "几乎正交", "almost orthogonal", "最近邻", "nearest neighbor"] },
        ],
      },
    ],
  },
  {
    id: "learn",
    title: "一 · 机器怎么学",
    summary: "从一条直线开始：学习就是拧旋钮，让错误变小。学完能看懂训练、过拟合和评估这几件事。",
    chapters: [
      {
        id: "fit",
        title: "模型、损失与梯度下降",
        summary: "把「学习」拆成三样：带旋钮的函数、衡量错误的数、让错误变小的拧法。",
        icon: TrendingDown,
        cover: "gradient-descent",
        terms: ["梯度下降", "损失", "学习率", "参数", "小批量", "均方误差"],
        lessons: [
          { slug: "model", title: "模型就是带旋钮的函数", summary: "模型是一个带参数的函数，学习改的是参数的值。", level: "入门", minutes: 10, keywords: ["模型", "model", "参数", "parameter", "线性回归", "linear regression", "函数", "function", "权重", "weight", "偏置", "bias"] },
          { slug: "loss", title: "损失", summary: "把「错了多少」变成一个数，训练才有一个可以追的目标。", level: "入门", minutes: 10, keywords: ["损失", "loss", "均方误差", "MSE", "损失函数", "loss function", "平均绝对误差", "MAE", "离群点", "outlier", "损失地形", "loss landscape", "最小二乘"] },
          { slug: "gradient-descent", title: "梯度下降", summary: "沿着损失下降最快的方向一步步修改参数，步子大小由学习率决定。", level: "基础", minutes: 10, keywords: ["梯度下降", "gradient descent", "学习率", "learning rate", "收敛", "convergence"] },
          { slug: "sgd", title: "小批量与随机性", summary: "每步只用一小批数据估计梯度：平均下来不偏，代价是噪声；快到谷底要让学习率变小才停得稳。", level: "基础", minutes: 10, keywords: ["小批量", "mini-batch", "随机梯度下降", "SGD", "batch size", "epoch", "学习率衰减", "learning rate decay", "轮"] },
        ],
      },
      {
        id: "generalize",
        title: "分类与泛化",
        summary: "从输出数字到输出类别，再到分清「背下来」和「学会了」。",
        icon: ShieldCheck,
        cover: "overfitting",
        terms: ["过拟合", "泛化", "决策边界", "softmax", "正则化", "双下降"],
        lessons: [
          { slug: "classification", title: "从数字到类别", summary: "用 softmax 把分数变成概率，再用交叉熵衡量分类得准不准。", level: "基础", minutes: 10, keywords: ["分类", "classification", "softmax", "交叉熵", "cross-entropy", "逻辑回归", "准确率", "accuracy", "校准", "calibration", "logit"] },
          { slug: "decision-boundary", title: "决策边界与特征", summary: "一条直线分不开时，换一种特征表示就可能分开。", level: "基础", minutes: 10, keywords: ["决策边界", "decision boundary", "特征", "feature", "线性可分", "linearly separable", "特征工程", "feature engineering", "多项式特征", "polynomial features"] },
          { slug: "overfitting", title: "过拟合", summary: "模型把训练数据背了下来，换一批新数据就错得很多。", level: "基础", minutes: 10, keywords: ["过拟合", "overfitting", "欠拟合", "underfitting", "泛化", "generalization", "训练损失", "training loss", "提前停止", "early stopping"] },
          { slug: "regularization", title: "正则化与容量", summary: "模型容量该多大：偏差、方差的取舍，以及双下降现象。", level: "进阶", minutes: 10, keywords: ["正则化", "regularization", "偏差", "bias", "方差", "variance", "容量", "capacity", "双下降", "double descent", "权重衰减", "weight decay"] },
          { slug: "train-val-test", title: "怎么算学会了", summary: "数据怎么分成训练、验证、测试三份，准确率什么时候会骗人，数据泄漏又怎么发现。", level: "基础", minutes: 10, keywords: ["训练集", "验证集", "测试集", "validation", "数据泄漏", "data leakage", "超参数", "hyperparameter", "召回率", "recall", "精确率", "precision", "数据污染"] },
        ],
      },
      {
        id: "classic",
        title: "不一定要神经网络",
        summary: "树、聚类和降维：认识神经网络之外的几类方法，知道什么时候该用哪一类。",
        icon: Trees,
        terms: ["决策树", "聚类", "随机森林", "k-means", "降维", "主成分分析"],
        lessons: [
          { slug: "trees", title: "决策树与集成", summary: "表格数据上树模型为什么常常更好，集成又怎么让它更稳。", level: "基础", minutes: 10, keywords: ["决策树", "decision tree", "随机森林", "random forest", "梯度提升", "gradient boosting", "基尼不纯度", "Gini impurity", "集成", "ensemble", "表格数据", "tabular data", "自助采样", "bootstrap"] },
          { slug: "unsupervised", title: "没有标签也能学", summary: "没有标签时，k-means 把离得近的点分成组，主成分分析找方差最大的方向，把数据压成几个数。", level: "基础", minutes: 10, keywords: ["无监督", "unsupervised", "聚类", "clustering", "k-means", "降维", "主成分分析", "PCA", "dimensionality reduction"] },
          { slug: "which-model", title: "什么时候不需要深度学习", summary: "按有没有现成的规则、数据是表格还是原始信号、数据有多少，判断先试哪一类方法，再在留出的数据上检验。", level: "基础", minutes: 10, keywords: ["模型选择", "model selection", "基线", "baseline", "深度学习", "deep learning", "表格数据", "tabular data", "特征工程", "feature engineering", "微调", "fine-tuning"] },
        ],
      },
    ],
  },
  {
    id: "nn",
    title: "二 · 神经网络",
    summary: "从一个神经元搭到深层网络，再看它怎么被训练、学到了什么。学完能读懂一次训练的曲线。",
    chapters: [
      {
        id: "neurons",
        title: "从神经元到网络",
        summary: "一个神经元算什么，为什么必须有非线性，宽度和深度各带来什么。",
        icon: Network,
        terms: ["神经元", "激活函数", "ReLU", "加权求和", "宽度", "深度"],
        lessons: [
          { slug: "neuron", title: "一个神经元在算什么", summary: "神经元先做加权求和，再过一道门（激活函数）；用这节课的几种门，一个神经元只能用一条直线分出两边。", level: "入门", minutes: 10, keywords: ["神经元", "neuron", "激活函数", "activation function", "加权求和", "weighted sum", "偏置", "bias", "异或", "XOR"] },
          { slug: "nonlinearity", title: "为什么要非线性", summary: "没有激活函数，多层线性层叠起来只等于一层；层间加一道 ReLU，边界才能弯。", level: "基础", minutes: 10, keywords: ["非线性", "nonlinearity", "ReLU", "sigmoid", "tanh", "线性变换", "激活函数", "线性层", "万能近似定理", "universal approximation"] },
          { slug: "depth", title: "宽度与深度", summary: "ReLU 网络把输入空间切成一块块：加宽是多切几刀，加深是把空间折起来再切。", level: "基础", minutes: 10, keywords: ["宽度", "width", "深度", "depth", "表达能力", "expressivity", "线性区域", "linear region", "万能近似定理"] },
        ],
      },
      {
        id: "training",
        title: "把网络训练起来",
        summary: "自动求导、反向传播、优化器，以及深层网络难训的原因和排查办法。",
        icon: Gauge,
        cover: "backprop",
        terms: ["反向传播", "计算图", "Adam", "残差连接", "梯度消失", "归一化"],
        lessons: [
          { slug: "autograd", title: "计算图", summary: "前向时把计算记成一张图，再反向走一遍，就得到每个参数的导数。", level: "基础", minutes: 10, keywords: ["计算图", "computational graph", "自动求导", "autograd", "automatic differentiation", "局部导数", "local gradient", "反向模式", "reverse mode"] },
          { slug: "backprop", title: "反向传播", summary: "输出错了，沿计算图倒着走一遍，算出每个参数该负多大责任。", level: "进阶", minutes: 10, keywords: ["反向传播", "backpropagation", "backprop", "链式法则", "chain rule", "梯度", "偏导", "梯度检验", "gradient check"] },
          { slug: "optimizers", title: "优化器", summary: "在狭长的山谷里比较动量、Adam 和 AdamW 各补了什么，再看权重衰减该放在哪。", level: "进阶", minutes: 10, keywords: ["优化器", "optimizer", "动量", "momentum", "Adam", "AdamW", "权重衰减", "weight decay"] },
          { slug: "deep-nets", title: "深了为什么难训", summary: "梯度消失和爆炸怎么出现，初始化、归一化和残差连接各解决什么。", level: "进阶", minutes: 10, keywords: ["梯度消失", "vanishing gradient", "初始化", "initialization", "归一化", "normalization", "残差连接", "residual connection", "梯度爆炸", "exploding gradient"] },
          { slug: "debugging", title: "训练诊断", summary: "从 loss 曲线的起点、形状和两条线的关系诊断训练问题，再救一个网络。", level: "进阶", minutes: 10, keywords: ["训练诊断", "debugging", "loss 曲线", "loss curve", "学习率", "learning rate", "欠拟合", "过拟合", "死掉的 ReLU", "dead ReLU"] },
        ],
      },
      {
        id: "representations",
        title: "学到的表示",
        summary: "网络内部的数字是什么意思：词向量、卷积、循环网络，以及注意力的由来。",
        icon: Shapes,
        terms: ["字向量", "卷积", "循环网络", "特征图", "隐状态", "瓶颈"],
        lessons: [
          { slug: "embeddings", title: "把意思变成坐标", summary: "字向量怎么从身边的字里学出来，向量加减在这份唐诗字向量上灵不灵。", level: "基础", minutes: 10, keywords: ["词向量", "word embedding", "word2vec", "嵌入", "embedding", "语义空间", "字向量", "skip-gram", "类比题", "余弦相似度"] },
          { slug: "cnn", title: "卷积", summary: "图像用共享的小卷积核扫描：参数少，图挪了，特征图也跟着挪。", level: "基础", minutes: 10, keywords: ["卷积", "convolution", "CNN", "卷积核", "kernel", "池化", "权重共享", "weight sharing", "最大池化", "max pooling"] },
          { slug: "rnn", title: "循环网络", summary: "一边读一边更新状态，读得越长，早先的信息越容易丢。", level: "基础", minutes: 10, keywords: ["循环网络", "RNN", "隐状态", "hidden state", "LSTM", "梯度消失", "沿时间展开", "BPTT", "梯度爆炸"] },
          { slug: "seq2seq", title: "瓶颈与注意力的由来", summary: "只把编码器最后的隐状态交给解码器，长句可能卡在这个瓶颈；Bahdanau 等人让解码器每一步回看原文。", level: "基础", minutes: 10, keywords: ["seq2seq", "编码器-解码器", "encoder-decoder", "信息瓶颈", "bottleneck", "注意力", "隐状态", "Bahdanau"] },
        ],
      },
    ],
  },
  {
    id: "transformer-stage",
    title: "三 · Transformer",
    summary: "把文字变成数字，用注意力让位置之间交换信息，再拼成一个完整的 GPT。学完能数清它的参数和计算量。",
    chapters: [
      {
        id: "tokens",
        title: "把文字变成数字",
        summary: "分词、向量表和位置信息：一段文字进入模型之前要经过的三步。",
        icon: Type,
        terms: ["token", "分词", "词表", "向量表", "位置编码", "旋转编码"],
        lessons: [
          { slug: "tokenization", title: "分词", summary: "文字先切成 token 再进模型；词表是从语料里反复合并最常见的相邻对学出来的。", level: "入门", minutes: 10, keywords: ["分词", "tokenization", "token", "BPE", "词表", "vocabulary", "字节对编码", "UTF-8", "数字母"] },
          { slug: "embedding-table", title: "向量表", summary: "编号只是行号；那一行数字是训练出来的参数，出口打分还可以再用一次。", level: "基础", minutes: 10, keywords: ["向量表", "embedding table", "嵌入矩阵", "embedding matrix", "查表", "lookup", "one-hot", "权重共享"] },
          { slug: "position", title: "位置", summary: "注意力按内容打分，顺序要另外给：学出来的位置向量、正弦编码和旋转编码。", level: "基础", minutes: 10, keywords: ["位置编码", "positional encoding", "正弦位置编码", "sinusoidal", "RoPE", "绝对位置", "位置向量", "旋转位置编码"] },
        ],
      },
      {
        id: "attention",
        title: "注意力",
        summary: "每个位置按内容去别处取信息：查询、键、值怎么算，代价在哪。",
        icon: Eye,
        terms: ["注意力权重", "多头", "查询", "键", "值", "因果掩码"],
        lessons: [
          { slug: "attention-idea", title: "按内容取信息", summary: "当一回注意力：打分、权重、加权平均，权重跟着内容走。", level: "基础", minutes: 10, keywords: ["注意力", "attention", "注意力权重", "attention weights", "加权平均", "softmax", "自注意力", "点积注意力"] },
          { slug: "qkv", title: "查询、键、值", summary: "查询、键、值三套矩阵各自算什么，一步步算出注意力的输出。", level: "进阶", minutes: 10, keywords: ["查询", "query", "键", "key", "值", "value"] },
          { slug: "heads-mask", title: "多头与因果掩码", summary: "几个头读同一份输入、各算各的注意力；因果掩码禁止看到后面的 token。", level: "进阶", minutes: 10, keywords: ["多头注意力", "multi-head attention", "因果掩码", "causal mask", "自回归", "autoregressive"] },
          { slug: "attention-cost", title: "注意力的代价", summary: "打分矩阵随长度平方涨，逐个生成累计下来也是平方级，所以上下文越长越贵。", level: "进阶", minutes: 10, keywords: ["平方复杂度", "quadratic complexity", "上下文长度", "context length", "FlashAttention", "显存", "KV 缓存"] },
        ],
      },
      {
        id: "transformer",
        title: "拼成 Transformer",
        summary: "把注意力和前馈网络拼成 block，叠成 GPT，再数一数参数和计算量。",
        icon: Blocks,
        terms: ["残差流", "专家混合", "block", "MLP", "归一化", "滑动窗口"],
        lessons: [
          { slug: "block", title: "一个 block", summary: "拆开一个 block：残差流、注意力、MLP 和归一化各管什么，怎样配合。", level: "进阶", minutes: 10, keywords: ["Transformer block", "残差流", "residual stream", "MLP", "前馈网络", "layer norm"] },
          { slug: "three-shapes", title: "三种形态", summary: "只编码、只解码、编码加解码三种结构，各适合哪类任务。", level: "基础", minutes: 10, keywords: ["编码器", "encoder", "解码器", "decoder", "BERT", "GPT"] },
          { slug: "count-params", title: "数一数一个 GPT", summary: "按层数和宽度数出参数分布，并估算一次前向计算的计算量。", level: "进阶", minutes: 10, keywords: ["参数量", "parameter count", "FLOPs", "计算量", "层数", "隐藏维度"] },
          { slug: "modern-llm", title: "现代大模型改了什么", summary: "现代大模型在归一化、激活、位置编码、注意力和专家混合上做了哪些改动。", level: "进阶", minutes: 10, keywords: ["RMSNorm", "SwiGLU", "RoPE", "GQA", "分组查询注意力", "专家混合"] },
          { slug: "efficient-attention", title: "省钱的注意力与长上下文", summary: "分组、滑动窗口、稀疏和线性注意力各省了什么，位置编码怎样撑到更长。", level: "进阶", minutes: 10, keywords: ["分组查询注意力", "GQA", "滑动窗口", "sliding window", "稀疏注意力", "线性注意力"] },
        ],
      },
    ],
  },
  {
    id: "llm",
    title: "四 · 炼成大模型",
    summary: "预训练、生成、强化学习和后训练：一个大模型从一堆文本变成能对话的助手，中间的每一步。",
    chapters: [
      {
        id: "pretraining",
        title: "预训练",
        summary: "目标、数据、规模：只靠预测下一个 token，模型为什么能学到这么多。",
        icon: Library,
        cover: "train-gpt",
        terms: ["下一个 token", "上下文学习", "去重", "配比", "算力", "规模"],
        lessons: [
          { slug: "next-token", title: "训练目标", summary: "只靠预测下一个 token 这一个目标训练，模型为什么能学到这么多东西。", level: "基础", minutes: 10, keywords: ["下一个 token", "next-token prediction", "语言建模", "language modeling", "自监督", "self-supervised"] },
          { slug: "train-gpt", title: "亲手训练一个小 GPT", summary: "亲手训练一个小 GPT，看输出怎样从乱码一步步变成像样的诗。", level: "进阶", minutes: 10, keywords: ["训练", "training", "小 GPT", "nanoGPT", "五言诗", "loss 曲线", "过拟合", "检查点"] },
          { slug: "data", title: "数据", summary: "模型读了什么：数据的来源、清洗、去重和各类数据的配比。", level: "基础", minutes: 10, keywords: ["训练数据", "training data", "数据清洗", "data cleaning", "去重", "deduplication"] },
          { slug: "scale", title: "规模", summary: "参数、数据和算力怎么相互换算，一笔固定的算力预算该怎么分。", level: "进阶", minutes: 10, keywords: ["规模定律", "scaling law", "Chinchilla", "算力", "compute", "参数量"] },
          { slug: "in-context", title: "训练出来了什么", summary: "上下文学习是什么，示例放进提示后模型的输出为什么会跟着变。", level: "基础", minutes: 10, keywords: ["上下文学习", "in-context learning", "少样本", "few-shot", "涌现", "emergence"] },
        ],
      },
      {
        id: "inference",
        title: "生成与推理",
        summary: "模型怎么一个 token 一个 token 地输出，为什么会编造，部署为什么贵。",
        icon: Zap,
        terms: ["温度", "幻觉", "KV 缓存", "量化", "top-p", "投机解码", "吞吐"],
        lessons: [
          { slug: "sampling", title: "采样", summary: "温度、top-k 和 top-p 各自改动的是下一个 token 概率分布的哪个部分。", level: "基础", minutes: 10, keywords: ["采样", "sampling", "温度", "temperature", "top-k", "top-p"] },
          { slug: "hallucination", title: "幻觉从哪来", summary: "模型按概率续写，没有查证这一步，所以会流畅地编出不存在的内容。", level: "基础", minutes: 10, keywords: ["幻觉", "hallucination", "编造", "校准", "calibration", "事实性"] },
          { slug: "kv-cache", title: "推理为什么贵", summary: "逐 token 生成时每一步都要重算前文，KV 缓存省掉重复计算，代价是占内存。", level: "进阶", minutes: 10, keywords: ["KV 缓存", "KV cache", "推理", "inference", "显存带宽", "memory bandwidth"] },
          { slug: "quantization", title: "量化", summary: "用更少的比特存权重，模型变小变快，精度会掉多少。", level: "进阶", minutes: 10, keywords: ["量化", "quantization", "INT8", "INT4", "精度", "precision"] },
          { slug: "speculative", title: "投机解码", summary: "用便宜的办法先猜几个 token，再由大模型一次核对，速度从哪里来。", level: "进阶", minutes: 10, keywords: ["投机解码", "speculative decoding", "草稿模型", "draft model", "接受率", "acceptance rate"] },
          { slug: "serving", title: "从权重到服务", summary: "批处理、吞吐和延迟之间怎么取舍，才能把权重变成可用的服务。", level: "进阶", minutes: 10, keywords: ["推理服务", "serving", "批处理", "batching", "吞吐", "throughput"] },
        ],
      },
      {
        id: "rl",
        title: "强化学习",
        summary: "没有标准答案、只有奖励时怎么学：从查表的 Q 学习到直接调策略。",
        icon: Gamepad2,
        cover: "q-learning",
        terms: ["奖励", "策略", "Q 学习", "价值", "策略梯度", "试错"],
        lessons: [
          { slug: "reward", title: "没有标准答案怎么学", summary: "智能体靠试错和奖励学习，奖励、策略和价值是三个基本概念。", level: "基础", minutes: 10, keywords: ["强化学习", "reinforcement learning", "奖励", "reward", "策略", "policy"] },
          { slug: "q-learning", title: "Q 学习", summary: "用一张表记下每个状态下每个动作的价值，反复更新直到会走迷宫。", level: "基础", minutes: 10, keywords: ["Q 学习", "Q-learning", "Q 表", "状态", "state", "动作", "探索率", "折扣"] },
          { slug: "policy-gradient", title: "策略梯度", summary: "不记价值表，直接用梯度把带来更高奖励的动作调得更常出现。", level: "进阶", minutes: 10, keywords: ["策略梯度", "policy gradient", "REINFORCE", "基线", "baseline", "PPO"] },
          { slug: "rl-landmarks", title: "从下棋到大模型", summary: "强化学习从下棋到训练大模型做成了什么，难点又在哪里。", level: "基础", minutes: 10, keywords: ["AlphaGo", "AlphaZero", "自我对弈", "self-play", "奖励黑客", "reward hacking", "RLHF", "CoastRunners"] },
        ],
      },
      {
        id: "post-training",
        title: "后训练",
        summary: "从续写机到助手：指令微调、偏好对齐、高效微调、蒸馏、推理模型和行为规范。",
        icon: Wrench,
        cover: "preference",
        terms: ["指令微调", "RLHF", "LoRA", "DPO", "蒸馏", "推理模型", "聊天模板"],
        lessons: [
          { slug: "sft", title: "指令微调", summary: "用聊天模板和有监督微调，把只会续写的模型变成会回答的助手。", level: "基础", minutes: 10, keywords: ["指令微调", "instruction tuning", "有监督微调", "SFT", "聊天模板", "chat template"] },
          { slug: "lora", title: "高效微调", summary: "只训练一小组附加参数，能做到什么，代价是什么。", level: "进阶", minutes: 10, keywords: ["LoRA", "低秩适配", "low-rank adaptation", "参数高效微调", "PEFT", "微调"] },
          { slug: "preference", title: "偏好对齐", summary: "只知道哪个回答更好时，RLHF 和 DPO 各自怎么把偏好训进模型。", level: "进阶", minutes: 10, keywords: ["偏好", "preference", "RLHF", "DPO", "奖励模型", "reward model"] },
          { slug: "rlvr", title: "可验证的奖励", summary: "答案能自动判对错时，怎样把对错当成奖励，用强化学习训练模型。", level: "进阶", minutes: 10, keywords: ["可验证奖励", "RLVR", "强化学习", "reinforcement learning", "GRPO", "自动判分"] },
          { slug: "reasoning", title: "推理模型", summary: "多想一会儿为什么通常更准，写出来的推理过程又有多可信。", level: "进阶", minutes: 10, keywords: ["推理模型", "reasoning model", "思维链", "chain of thought", "测试时计算", "test-time compute"] },
          { slug: "distillation", title: "蒸馏", summary: "大模型怎么教小模型，几个专家模型又怎样合成一个。", level: "进阶", minutes: 10, keywords: ["蒸馏", "distillation", "合成数据", "synthetic data", "模型合并", "model merging"] },
          { slug: "character", title: "模型的性格与规矩", summary: "系统提示、行为规范和拒答的做法，是怎样在训练和部署中形成的。", level: "基础", minutes: 10, keywords: ["系统提示", "system prompt", "行为规范", "model spec", "拒答", "refusal"] },
        ],
      },
    ],
  },
  {
    id: "beyond-language",
    title: "五 · 语言之外",
    summary: "同样的思路用到图像、声音和视频上：怎么生成图，怎么让模型同时看懂图和字。",
    chapters: [
      {
        id: "diffusion",
        title: "扩散与生成模型",
        summary: "从噪声一步步去噪得到图像：去噪的训练、提示引导、文生图系统和少步采样。",
        icon: Sparkles,
        cover: "denoising",
        terms: ["去噪", "潜空间", "引导强度", "流匹配", "文生图", "步数"],
        lessons: [
          { slug: "generative", title: "生成是什么", summary: "学出数据的分布再从中取样，这件事有几条不同的路线。", level: "基础", minutes: 10, keywords: ["生成模型", "generative model", "分布", "distribution", "GAN", "VAE"] },
          { slug: "denoising", title: "学会去噪", summary: "训练网络预测并去掉噪声，反复去噪就能把一团噪声变成图。", level: "进阶", minutes: 10, keywords: ["扩散模型", "diffusion model", "去噪", "denoising", "前向过程", "反向过程"] },
          { slug: "guidance", title: "条件与引导", summary: "用文字条件和引导强度，让生成的图更贴近提示。", level: "进阶", minutes: 10, keywords: ["条件生成", "conditional generation", "引导", "guidance", "classifier-free guidance", "CFG"] },
          { slug: "latent-diffusion", title: "文生图系统", summary: "潜空间、文字编码器和去噪网络，怎样拼成一个文生图系统。", level: "进阶", minutes: 10, keywords: ["潜空间", "latent space", "潜在扩散", "latent diffusion", "Stable Diffusion", "文生图"] },
          { slug: "flow-matching", title: "流匹配与少步采样", summary: "流匹配怎样把生成的路径变直，少步出图又靠哪些办法做到。", level: "进阶", minutes: 10, keywords: ["流匹配", "flow matching", "少步采样", "few-step sampling", "一致性模型", "consistency model"] },
        ],
      },
      {
        id: "multimodal",
        title: "多模态",
        summary: "图像和语音怎么变成 token，图文怎么对齐，视频生成又学到了什么。",
        icon: Image,
        cover: "clip",
        terms: ["CLIP", "图像块", "对比学习", "世界模型", "编码器"],
        lessons: [
          { slug: "vit", title: "图像变成 token", summary: "把图像切成小块，每一块当作一个 token，就能交给 Transformer 处理。", level: "基础", minutes: 10, keywords: ["ViT", "Vision Transformer", "图像块", "patch", "图像 token", "视觉编码器"] },
          { slug: "clip", title: "对齐图文", summary: "对比学习让匹配的图和文字在同一个空间里靠得更近。", level: "基础", minutes: 10, keywords: ["CLIP", "对比学习", "contrastive learning", "图文对齐", "共享空间", "零样本分类"] },
          { slug: "vlm", title: "多模态大模型", summary: "图像怎样变成语言模型能读的向量，和文字排在一起处理。", level: "进阶", minutes: 10, keywords: ["多模态大模型", "vision-language model", "VLM", "投影层", "projector"] },
          { slug: "video-world", title: "视频生成与世界模型", summary: "视频生成和世界模型在说什么，长程预测为什么会跑偏。", level: "进阶", minutes: 10, keywords: ["视频生成", "video generation", "世界模型", "world model", "时空一致", "物理规律"] },
        ],
      },
    ],
  },
  {
    id: "understand",
    title: "六 · 看懂与衡量",
    summary: "打开模型内部看它怎么算，再用靠得住的方法衡量它好不好。",
    chapters: [
      {
        id: "interpretability",
        title: "可解释性",
        summary: "探针、叠加、稀疏自编码器和回路：模型内部能读出什么，解释到什么程度为止。",
        icon: Microscope,
        terms: ["探针", "回路", "叠加", "稀疏自编码器", "归因图", "logit lens"],
        lessons: [
          { slug: "probing", title: "模型里存了什么", summary: "探针和 logit lens 能从中间层读出哪些信息，又读不出哪些。", level: "进阶", minutes: 10, keywords: ["探针", "probing", "logit lens", "中间层", "激活", "activation"] },
          { slug: "superposition", title: "特征与叠加", summary: "特征比神经元多的时候，多个特征怎样叠在同一组神经元上。", level: "进阶", minutes: 10, keywords: ["叠加", "superposition", "特征", "feature", "多义神经元", "polysemantic neuron"] },
          { slug: "sae", title: "稀疏自编码器", summary: "用稀疏自编码器把叠在一起的特征拆开，得到更好读的单元。", level: "进阶", minutes: 10, keywords: ["稀疏自编码器", "sparse autoencoder", "SAE", "字典学习", "dictionary learning", "单义特征"] },
          { slug: "circuits", title: "回路与归因图", summary: "追踪一个回答在模型里一步步怎么算出来，并看清这种解释能到哪一步。", level: "进阶", minutes: 10, keywords: ["回路", "circuit", "归因图", "attribution graph", "激活替换", "激活修补", "activation patching"] },
        ],
      },
      {
        id: "evals",
        title: "评测",
        summary: "榜单分数的误差有多大，基准怎么失效，自己的应用怎么搭评测。",
        icon: Ruler,
        terms: ["基准", "误差", "污染", "成对比较", "裁判", "饱和"],
        lessons: [
          { slug: "noise", title: "榜单差 1 分是不是噪声", summary: "一个分数带着多大的误差，差 1 分算不算真的差距。", level: "基础", minutes: 10, keywords: ["噪声", "noise", "置信区间", "confidence interval", "标准误", "standard error"] },
          { slug: "benchmarks", title: "基准怎么坏掉", summary: "数据污染、分数饱和和被针对性优化，都会让基准失去意义。", level: "基础", minutes: 10, keywords: ["基准", "benchmark", "数据污染", "contamination", "饱和", "saturation"] },
          { slug: "judging", title: "评生成质量", summary: "人评、成对比较和模型当裁判三种办法，各有各的偏差。", level: "进阶", minutes: 10, keywords: ["人工评测", "human evaluation", "成对比较", "pairwise comparison", "LLM-as-a-judge", "Bradley-Terry"] },
          { slug: "your-evals", title: "给自己的应用做评测", summary: "从十个真实例子起步，搭出一套能反复跑的应用评测。", level: "基础", minutes: 10, keywords: ["评测集", "eval set", "应用评测", "测试用例", "test case", "评分标准"] },
        ],
      },
    ],
  },
  {
    id: "apply",
    title: "七 · 把模型用起来",
    summary: "上下文、检索、Agent 和上线：怎么给模型搭上下文、接工具、做评测，把它放进真实的应用。",
    chapters: [
      {
        id: "context",
        title: "提示与上下文",
        summary: "模型每次能看到什么，提示为什么有效，上下文长了为什么会变差。",
        icon: Layers,
        terms: ["上下文窗口", "提示缓存", "示例", "前缀", "角色", "上下文工程"],
        lessons: [
          { slug: "window", title: "上下文窗口", summary: "模型每次调用能看到的全部内容，都得装进这个有长度上限的窗口。", level: "入门", minutes: 10, keywords: ["上下文窗口", "context window", "token 上限", "输入", "输出", "无状态"] },
          { slug: "prompting", title: "提示怎么起作用", summary: "示例、格式要求和角色，哪样真的改变了模型的输出，怎么测出来。", level: "基础", minutes: 10, keywords: ["提示词", "prompt", "提示工程", "prompt engineering", "少样本", "few-shot"] },
          { slug: "prompt-caching", title: "提示缓存", summary: "缓存复用的是完全相同的前缀，哪些操作会让缓存失效，又该怎么排布提示。", level: "基础", minutes: 10, keywords: ["提示缓存", "prompt caching", "前缀", "prefix", "缓存命中", "cache hit"] },
          { slug: "context-engineering", title: "上下文工程", summary: "放什么、放在哪、放多少，决定了模型这一次能做得多好。", level: "进阶", minutes: 10, keywords: ["上下文工程", "context engineering", "信息排布", "上下文选择", "上下文预算", "long context"] },
          { slug: "context-rot", title: "长上下文为什么会退化", summary: "窗口还没装满，掺进相似的无关内容，回答为什么就可能出错。", level: "进阶", minutes: 10, keywords: ["长上下文退化", "上下文腐烂", "context rot", "长上下文", "long context", "大海捞针", "needle in a haystack"] },
        ],
      },
      {
        id: "retrieval",
        title: "检索",
        summary: "按意思找东西，查完再答，让模型自己去查，出错时分清是没查到还是没用上。",
        icon: Search,
        terms: ["RAG", "向量检索", "召回", "重排", "切块", "长上下文"],
        lessons: [
          { slug: "vector-search", title: "向量检索", summary: "把文本变成向量，再按向量的距离找出意思最近的内容。", level: "基础", minutes: 10, keywords: ["向量检索", "vector search", "最近邻", "nearest neighbor", "ANN", "向量数据库"] },
          { slug: "rag", title: "先查再答", summary: "RAG 的四个步骤：切块、召回、重排、生成，每一步各做什么。", level: "基础", minutes: 10, keywords: ["RAG", "检索增强生成", "retrieval-augmented generation", "切块", "chunking", "重排序"] },
          { slug: "agentic-search", title: "让模型自己去查", summary: "固定流水线一次查完，Agent 则用工具边查边改查询，两者差在哪里。", level: "进阶", minutes: 10, keywords: ["即时检索", "Agent 检索", "agentic search", "agentic RAG", "工具检索", "grep", "迭代检索"] },
          { slug: "rag-failures", title: "RAG 怎么坏、怎么评", summary: "没查对和查对了没用上是两种错，评测要把它们分开看。", level: "进阶", minutes: 10, keywords: ["召回率", "recall", "精确率", "precision", "忠实度", "faithfulness"] },
          { slug: "rag-or-finetune", title: "微调、RAG 还是长上下文", summary: "按知识的变化频率、数据量和成本，选择适合的那条路。", level: "进阶", minutes: 10, keywords: ["微调", "fine-tuning", "RAG", "长上下文", "long context", "技术选型"] },
        ],
      },
      {
        id: "agent",
        title: "Agent 的解剖",
        summary: "把模型放进循环，配上工具、协议、记忆和权限：拆开看一个 Agent。",
        icon: Bot,
        terms: ["工具调用", "循环", "MCP", "驾驭层", "沙箱", "审批"],
        lessons: [
          { slug: "loop", title: "Agent 是循环里的模型", summary: "把模型放进循环：它输出工具调用，程序执行并把结果放回，聊天就变成了行动。", level: "基础", minutes: 10, keywords: ["Agent", "智能体", "Agent 循环", "agent loop", "工具调用", "tool use"] },
          { slug: "tool-design", title: "工具设计", summary: "工具的名字、描述和返回值都会进入上下文，本身就是写给模型的提示。", level: "进阶", minutes: 10, keywords: ["工具设计", "tool design", "工具描述", "tool description", "函数调用", "function calling"] },
          { slug: "protocols", title: "协议", summary: "函数调用、MCP 和 Agent 之间的协议，各自解决接入的哪一层问题。", level: "进阶", minutes: 10, keywords: ["协议", "protocol", "MCP", "Model Context Protocol", "A2A", "函数调用"] },
          { slug: "workflows", title: "工作流还是 Agent", summary: "几种常见的编排模式各适合什么，以及哪些场景其实不该用 Agent。", level: "基础", minutes: 10, keywords: ["工作流", "workflow", "编排", "orchestration", "提示链", "prompt chaining"] },
          { slug: "planning", title: "规划与验证", summary: "先计划、边做边查、做完让别人审，三种做法各自的用处。", level: "进阶", minutes: 10, keywords: ["规划", "planning", "验证", "verification", "自我检查", "plan-and-execute"] },
          { slug: "agent-context", title: "上下文是稀缺资源", summary: "压缩、笔记和隔离三种办法，各自丢掉什么、留下什么。", level: "进阶", minutes: 10, keywords: ["上下文压缩", "compaction", "笔记", "note-taking", "上下文隔离", "context isolation"] },
          { slug: "memory-skills", title: "记忆与技能", summary: "让 Agent 记住事情，并在需要时才加载某项做事的方法。", level: "进阶", minutes: 10, keywords: ["记忆", "memory", "技能", "skills", "长期记忆", "按需加载"] },
          { slug: "harness", title: "驾驭层", summary: "模型之外的那一半：循环、会话记录和检查点怎样把一次次调用串成任务。", level: "进阶", minutes: 10, keywords: ["驾驭层", "harness", "会话记录", "transcript", "检查点", "checkpoint"] },
          { slug: "permissions", title: "权限与隔离", summary: "沙箱、审批和凭证各管哪一层，怎样设置才不会给 Agent 过大的权限。", level: "进阶", minutes: 10, keywords: ["权限", "permission", "沙箱", "sandbox", "审批", "凭证"] },
        ],
      },
      {
        id: "agent-systems",
        title: "Agent 系统",
        summary: "多个 Agent 分工、自己用电脑、长时间运行：怎么评，又怎么出事。",
        icon: Users,
        cover: "computer-use",
        terms: ["子代理", "编排者", "检查点", "时间跨度", "截图", "成功率"],
        lessons: [
          { slug: "multi-agent", title: "多 Agent", summary: "编排者把任务分给多个子代理，多花的 token 换来了什么。", level: "进阶", minutes: 10, keywords: ["多 Agent", "multi-agent", "编排者", "orchestrator", "子代理", "subagent"] },
          { slug: "computer-use", title: "会用电脑的 Agent", summary: "模型看屏幕截图并输出点击和输入，操作一台电脑。", level: "进阶", minutes: 10, keywords: ["电脑操作", "computer use", "截图", "screenshot", "浏览器自动化", "browser automation"] },
          { slug: "long-running", title: "长时间自主", summary: "几小时的任务靠检查点、进度记录和验证来避免跑偏。", level: "进阶", minutes: 10, keywords: ["长时间任务", "long-running", "自主", "autonomy", "检查点", "checkpoint"] },
          { slug: "super-agent", title: "常驻 Agent 与「超级智能体」", summary: "这个词的几种用法，以及它背后几个能核实的工程特征。", level: "进阶", minutes: 10, keywords: ["通用 Agent", "general agent", "超级智能体", "常驻 Agent", "always-on agent", "产品架构"] },
          { slug: "agent-evals", title: "评 Agent", summary: "成功率、时间跨度和成本怎么量，Agent 基准又是怎么坏掉的。", level: "进阶", minutes: 10, keywords: ["Agent 评测", "agent evaluation", "成功率", "success rate", "时间跨度", "time horizon"] },
          { slug: "agent-failures", title: "Agent 怎么出事", summary: "单步的小错怎样累积成大错，再看真实事故里到底发生了什么。", level: "进阶", minutes: 10, keywords: ["Agent 失败", "agent failure", "错误累积", "compounding errors", "最小权限", "least privilege"] },
        ],
      },
      {
        id: "ship",
        title: "安全、成本与上线",
        summary: "提示注入、成本和延迟的账、AI 安全，以及拿到 AI 的产出后先查什么。",
        icon: Rocket,
        terms: ["提示注入", "对齐", "缓存", "路由", "隔离", "延迟"],
        lessons: [
          { slug: "prompt-injection", title: "提示注入", summary: "模型分不清指令和数据，所以这类攻击很难被彻底防住。", level: "进阶", minutes: 10, keywords: ["提示注入", "prompt injection", "间接注入", "indirect injection", "越狱", "jailbreak"] },
          { slug: "injection-defense", title: "架构级防御", summary: "既然提示注入防不干净，系统要按这个前提来设计权限和数据流。", level: "进阶", minutes: 10, keywords: ["注入防御", "injection defense", "权限分离", "数据隔离", "致命三要素", "lethal trifecta"] },
          { slug: "cost-latency", title: "成本与延迟", summary: "选模型、做路由和用缓存，三件事怎么算清成本和延迟的账。", level: "基础", minutes: 10, keywords: ["成本", "cost", "延迟", "latency", "模型路由", "model routing"] },
          { slug: "alignment", title: "AI 安全", summary: "对齐问题具体指什么，前沿模型的风险又是怎么被评估出来的。", level: "进阶", minutes: 10, keywords: ["AI 安全", "AI safety", "对齐", "alignment", "风险评估", "红队"] },
          { slug: "review-ai", title: "审 AI 的产出", summary: "拿到 AI 给的一次结果，先查哪几样，才不会把错的当成对的。", level: "基础", minutes: 10, keywords: ["审查", "review", "核实", "verification", "AI 产出", "引用核对"] },
        ],
      },
    ],
  },
  {
    id: "frontier-stage",
    title: "八 · 前沿（持续更新）",
    summary: "还在变化的方向，每节带截至日期，定期增删。",
    chapters: [
      {
        id: "frontier",
        title: "前沿",
        summary: "AGI 与 ASI、AI 做科研、具身智能，还有 Transformer 之外的架构。",
        icon: Telescope,
        cover: "embodied",
        terms: ["AGI", "具身智能", "持续学习", "状态空间模型", "遗忘", "线性注意力"],
        lessons: [
          { slug: "beyond-attention", title: "注意力之外", summary: "线性注意力、混合架构、状态空间模型和扩散语言模型各在争什么。", level: "进阶", minutes: 10, keywords: ["线性注意力", "linear attention", "混合架构", "状态空间模型", "Mamba", "扩散语言模型"] },
          { slug: "continual-learning", title: "持续学习与记忆", summary: "模型能不能边用边学：遗忘、合并与编辑各是怎么回事。", level: "进阶", minutes: 10, keywords: ["持续学习", "continual learning", "灾难性遗忘", "catastrophic forgetting", "模型编辑", "model editing"] },
          { slug: "ai-for-research", title: "AI 做科研", summary: "五个发表过的成果，一步步分清人、模型和程序各做了什么。", level: "进阶", minutes: 10, keywords: ["AI 科研", "AI for science", "自动化研究", "AI scientist", "形式语言", "同行评审"] },
          { slug: "embodied", title: "具身智能", summary: "语言模型怎样指挥机械臂：视觉-语言-动作模型、边看边纠正和从仿真到真机。", level: "进阶", minutes: 10, keywords: ["具身智能", "embodied AI", "机器人", "robotics", "VLA", "仿真到真机", "sim-to-real"] },
          { slug: "agi-asi", title: "从 AGI 到 ASI", summary: "AGI 和 ASI 这两个词各指什么，怎么衡量，争论的焦点在哪里。", level: "基础", minutes: 10, keywords: ["AGI", "ASI", "通用人工智能", "超级智能", "superintelligence", "能力衡量"] },
        ],
      },
    ],
  },
]

export const curriculum = defineCurriculum(STAGES)

export const { CHAPTERS, LESSONS, findLesson, findChapter, lessonPath, chapterPath } = curriculum
