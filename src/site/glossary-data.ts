import type { GlossaryEntry } from "jim-learn/kit/config"

/*
 * Every term the course uses. The page (<GlossaryPage>) and the ⌘K terms are jim-learn/kit's; the entries are this
 * course's. An entry may carry `textEn` once the course has English. Entries are grouped by chapter, in course order,
 * each group under a comment naming its chapter, so lessons written in parallel add to their own group.
 */
export const GLOSSARY: GlossaryEntry[] = [
  // ---- 1.1 模型、损失与梯度下降（fit）· model ----
  { term: "模型", en: "Model", text: "一个带参数的函数：用输入按写好的式子算出输出，输入和输出可以各是一个数，也可以各是一组。式子里能调的数是参数，像旋钮；按固定的结构训练时，学习改的是参数的值，式子不变。", lesson: "fit/model" },
  { term: "函数", en: "Function", text: "旋钮定下以后，每个允许的输入都只对应一个输出。比如直线 ŷ = wx + b：给一个 x，就算出一个 ŷ。", lesson: "fit/model" },
  { term: "预测", en: "Prediction, ŷ", text: "模型对一个输入算出的输出。在直线这个例子里，它是对点的真实值 y 的猜测，写作 ŷ，读作「y 帽」。", lesson: "fit/model" },
  { term: "参数", en: "Parameter", text: "模型的式子里能调的数，像旋钮。直线 ŷ = wx + b 有两个：w 是 x 增加 1 时预测的变化量，b 是 x = 0 时的预测。训练时改的就是参数的值。", lesson: "fit/model" },
  { term: "学习", en: "Learning, training", text: "也叫训练：用数据把模型的参数一步步调到合适的值。在这节的实验里，数据不动，式子不变，改的只是参数的值，学完的直线里没有多出写好的规则。", lesson: "fit/model" },
  { term: "线性回归", en: "Linear regression", text: "给每个输入配一个权重，把各项乘积相加，再加一个偏置，作为预测。用数据去找这些权重和偏置，就是这里的线性回归。只有一个输入时就是一条直线 ŷ = wx + b。", lesson: "fit/model" },
  // ---- end fit/model ----
  // ---- 1.1 模型、损失与梯度下降（fit）· loss ----
  { term: "误差", en: "Error", text: "一个数据点上，模型的预测减去真实值（ŷ − y）。直线比点高时是正的，比点低时是负的。", lesson: "fit/loss" },
  { term: "损失", en: "Loss", text: "把模型在一批数据上错了多少合成的一个数，越小越好。训练就是去找让它尽量小的参数。", lesson: "fit/loss" },
  { term: "均方误差", en: "Mean squared error, MSE", text: "每个误差先平方再求平均：(1/n)Σ(ŷᵢ − yᵢ)²。不会正负抵消；一个误差变成两倍，它这一项变成四倍，所以对离得远的点很敏感。", lesson: "fit/loss" },
  { term: "平均绝对误差", en: "Mean absolute error, MAE", text: "每个误差先取绝对值再求平均：(1/n)Σ|ŷᵢ − yᵢ|。一个误差变成两倍，它这一项只变成两倍。离得很远的点不会像在均方误差里那样被平方放大；本课的实验里，一个点往下挪过一段以后，这种损失下最好的直线就不再动。", lesson: "fit/loss" },
  { term: "损失地形", en: "Loss landscape", text: "把每一组参数的损失画出来得到的「地形」。两个参数时可以画成等高线图，最低处叫谷底，是这种损失下最好的参数。", lesson: "fit/loss" },
  { term: "离群点", en: "Outlier", text: "离同一批数据里别的点特别远的点，常常是坏数据，比如记错了的数。均方误差最好的直线可能被它明显拉走。", lesson: "fit/loss" },
  { term: "最小二乘法", en: "Least squares", text: "让误差的平方和最小来定参数的做法。直线配均方误差时，最好的 w、b 可以用公式直接解出来。", lesson: "fit/loss" },
  // ---- end fit/loss ----
  // ---- 1.1 模型、损失与梯度下降（fit）· gradient-descent ----
  { term: "梯度", en: "Gradient", text: "损失对每个参数的偏导排在一起组成的向量，指向损失上升最快的方向。", lesson: "fit/gradient-descent" },
  { term: "梯度下降", en: "Gradient descent", text: "反复沿梯度的反方向走一小步来降低损失：参数 ← 参数 − 学习率 × 梯度。", lesson: "fit/gradient-descent" },
  { term: "学习率", en: "Learning rate, η", text: "决定梯度下降每一步迈多大的系数：步长 = 学习率 × 梯度的大小。不是越大学得越快：太小走得慢，太大会在弯得最急的方向上越过谷底，甚至发散。", lesson: "fit/gradient-descent" },
  { term: "收敛", en: "Convergence", text: "一步步走下来，参数稳定地靠近最低点，损失不再明显下降。", lesson: "fit/gradient-descent" },
  { term: "发散", en: "Divergence", text: "学习率超过一条界线（由弯得最急的方向决定）时，在这个方向上每一步都越过谷底，而且越跳越远，损失迟早越来越大。", lesson: "fit/gradient-descent" },
  { term: "条件数", en: "Condition number, κ", text: "损失地形上弯得最急和弯得最缓的两个方向，弯曲程度之比。山谷越狭长，这个比值越大，固定学习率的梯度下降越慢。", lesson: "fit/gradient-descent" },
  // ---- end fit/gradient-descent ----
  // ---- 3.2 注意力（attention）----
  { term: "查询", en: "Query, q", text: "一个位置的向量乘上查询矩阵 W^Q 得到的向量，说的是「这个位置在找什么」。它和每个位置的键做点积，算出该从哪里取。", lesson: "attention/qkv" },
  { term: "键", en: "Key, k", text: "一个位置的向量乘上键矩阵 W^K 得到的向量，说的是「这个位置是什么」。别的位置的查询和它做点积，决定它分到多少权重。", lesson: "attention/qkv" },
  { term: "值", en: "Value, v", text: "一个位置的向量乘上值矩阵 W^V 得到的向量，说的是「这个位置被取走时交出去什么」。注意力的输出是各位置的值按权重的加权平均。", lesson: "attention/qkv" },
  { term: "缩放点积注意力", en: "Scaled dot-product attention", text: "softmax(QKᵀ/√d_k)·V：查询和键做点积，除以键维度的平方根，过 softmax 得到权重，再按权重把值加起来。", lesson: "attention/qkv" },
  { term: "注意力权重", en: "Attention weights", text: "softmax 之后的那组数，都不小于 0，加起来等于 1：注意力做加权平均时各位置的值乘的系数。值向量有大有小，系数不等于份额；权重高也不等于模型「依据」了那个位置。", lesson: "attention/qkv" },
  // ---- 7.3 Agent 的解剖（agent）· loop ----
  { term: "工具", en: "Tool", text: "程序交给模型使用的一项操作，比如查订单、做算术。模型只能输出调用它的请求，执行的是程序。", lesson: "agent/loop" },
  { term: "工具定义", en: "Tool definition", text: "随请求发给模型的一段说明：工具的名字、用途、参数格式。它和其他内容一样占输入 token。", lesson: "agent/loop" },
  { term: "工具调用", en: "Tool call, function calling", text: "模型输出的一段结构化文字，写明要调用哪个工具、参数是什么。由程序执行，结果作为新消息放回对话。", lesson: "agent/loop" },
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
]
