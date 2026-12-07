# generalize/decision-boundary 决策边界与特征：核查记录

## 主笔

主笔 2026-12-08。分支 `lesson/generalize-decision-boundary`，工作树 `.claude/worktrees/generalize-decision-boundary`。

### 这节课有什么

- **片子**：5 章，27 句，旁白 817 个汉字，14 个音效；草稿时长 3:35（214.7 s，`npm run films:draft` 估算，未配音）。200 个点贯穿全片，每个点从头到尾保持自己的类别（三份数据都是第 i 个点属于第 i mod 2 类）：先是月牙，滑进圆环，被抬进三维再放回，滑进螺旋，再滑进螺旋专用特征的平面，最后回到圆环陪着收尾卡片。分章：决策边界 → 一条直线分不开 → 加一个特征 → 特征要对上形状 → 接下来动手做什么。联系表 7 张 × 浅深两套，全部打开看过，脚本报的版面问题清零。
- **实验 2 个**，形式都是「调」，数值来源都标「现场算」：
  1. 「把点抬起来」（`LiftLab.tsx`）：圆环的 200 个点抬到 x₁² + x₂² 的高度，读者拖「隔板的高度」「隔板的倾斜」两个滑条（高度 = c + k·x₁），俯视图和侧视图同时看。规律：侧视图里隔板是直线，俯视图里切口始终是圆，倾斜只挪圆心、改半径；放平时高度 0.32–0.57 全分对。没有训练，全部当场算。
  2. 「加特征，弯直线」（`FeatureLab.tsx`）：三份数据（圆环、月牙、螺旋）× 三组特征（只有 x₁、x₂ / 加二次项 / 再加三次项），九个用课程引擎训练好的模型；页面当场算边界、着色、分对个数和交叉熵，并写出模型的式子（两类分数之差 = 各特征的加权和 + 常数）。规律：圆环加二次项全对，月牙二次项没用、三次项 99.5%，螺旋二次项反而降、三次项 91.0%。
- **数值来源**：模型是引擎的 `Linear(d, 2)` + `crossEntropy`（softmax）+ `AdamW`（学习率 0.1，全批量，600 步，种子 1），由 `scripts/data/generalize/train-boundary.ts` 训练，权重写进 `src/widgets/generalize/boundary-weights.ts`（生成文件，照 attention/qkv 的先例）。没有在浏览器里训练：一次训练约 15–20 ms（M1，node），中档手机约 4 倍，切换一次控件会超过 AUTHORING 的 20 ms。测试重新训练全部 11 个模型，和文件逐字节对比；并逐点检查页面自己算的分数和引擎的前向判成同一类、交叉熵一致。`Source` 标 `live`，`detail` 写明权重来自哪个脚本和种子（按 AUTHORING「权重离线训练、前向在浏览器里算，标 live」）。没有示意数据；片子第 4 章末尾的「神经网络自己学特征」方框图标了「示意图，不是真实的网络」。
- 正文 589 个汉字（上限 700）。回想题 1、预测题 2、小测 3（错项都有 hints）、细究 3 段。
- 测试：`src/widgets/generalize/decision-boundary.test.tsx`（20 条：权重可复现、页面和引擎逐点一致、课文和片子引用的每个数、隔板切出圆的几何、圆环的内圈都在外环的凸包里、最好的直线 145/200、螺旋专用特征把两条螺旋分到两边、二次边界是双曲线、XOR、两个实验拖到两端和切遍九种设置）；`src/films/generalize/decision-boundary/film.test.ts`（9 条：旁白和字幕里的每个数、实验标题、旁白没有替两道预测题给出答案、每一帧点的位置都是有限数）。
- 事实底稿 `docs/facts/generalize/decision-boundary.md`：35 条，`开` 的都附了原句（Grosse CSC311 讲义、CS231n、scikit-learn 用户指南、Goodfellow 等 *Deep Learning* 第 6 章、d2l、PyTorch 文档）；推导 A–I；代码算的数对应到函数和测试。

### 偏离 OUTLINE 的地方

- 形式「调」、数值「现算」照 OUTLINE。多了第二个实验之外的第一个实验（把点抬起来）：「加特征为什么能弯」要靠「在特征里是平的」才说得清，这一点只看训练好的边界看不出来，所以让读者亲手挪一块隔板。

### 改了哪些公共文件

- `src/site/glossary-data.ts`：数组末尾新开一组 `// ---- 1.2 分类与泛化（generalize）· decision-boundary ----` … `// ---- end generalize/decision-boundary ----`，4 条，一条一行：决策边界、线性可分、特征、特征工程。这一章别的课合并时，分组可能要挪到一起。
- 别的公共文件都没改。复用（没改）`src/widgets/fit/isolines.ts`（等值线）和 `src/widgets/fit/plots.tsx` 的 `clippedPath`。本课的文件都以 `boundary` 或课名开头（`boundary-data.ts`、`boundary.ts`、`boundary-weights.ts`、`boundary-format.ts`、`BoundaryPlot.tsx`、`BoundaryNumbers.tsx`、`LiftLab.tsx`、`FeatureLab.tsx`），免得和同一章并行写的课在 `src/widgets/generalize/` 里撞名。

### 要主理人改 `curriculum.ts` 的

- 摘要可以不动（「一条直线分不开时，换一种特征表示就可能分开。」和课文一致）。时长 10 分钟、难度「基础」不变。
- 关键词建议加：`特征工程`、`feature engineering`、`多项式特征`、`polynomial features`、`XOR`。

### 拿不准、需要核查重点看的地方

1. **回想题和片子第一句按大纲出**：`generalize/classification` 还没合并。回想题考「两类分数一样高时 softmax 给出的两个概率」，片子开头说「上一节的分类模型，给每一类打一个分，再用 softmax 变成概率」。如果上一节用的是单个分数加 sigmoid（逻辑回归）的讲法，这两处要改说法（细究里写了两者等价：两类时 softmax 只看分数之差，就是 logistic 函数）。合并后要对一遍叫法（「分数」「softmax」「交叉熵」「准确率/分对的比例」）。
2. **「隔板」这个叫法**：片子和正文里「平面」已经指原来的输入平面（「平面上的一个点」「回到原来的平面」），抬起来以后切开两类的那个三维平面就改叫「隔板」，免得一词两义；正文第一次出现时写了「一块隔板（一个平面）」。实验一的两个滑条也叫「隔板的高度」「隔板的倾斜」。
3. **训练出来的直线不是最准的直线**：圆环上训练出来的直线分对 107 个，可任何直线最多能分对 145 个（`bestLineRight` 按临界方向试遍所有直线，测试另用 2000 个方向扫描对照）。正文细究和实验二的 `LabNote` 都说了「训练压低的是交叉熵，不是分错的个数」；螺旋加二次项时交叉熵降了、分对比例也降了，是同一件事。请看这一点有没有说清、有没有说过头。
4. **螺旋专用特征** cos(θ − 3πr)、sin(θ − 3πr) 用了生成器的参数（每单位距离转 3π，另一条多转半圈，见 `src/engine/data.ts`）。课文和片子都说「如果知道螺旋是怎么画出来的」，没有把它说成普适的办法。
5. **两道预测题和片子**：预测题一问斜的隔板俯视是什么形状，片子只出现训练出来的那块（几乎是平的）；预测题二问月牙加二次项，片子全程没提月牙的二次项（结尾卡片里月牙只以点的形式闪过，没有边界），`film.test.ts` 检查旁白里没有「斜…圆/椭圆」「月牙」「八十七」。
6. **「好特征没有现成的配方」「往往要先懂这份数据」**：前一句是 Grosse 讲义的原话，后一句靠 Goodfellow 书里「人工设计特征要各领域专门的人投入大量人力」和本课的螺旋例子支撑，用了「往往」。
7. **旁白 27 句、817 字**，比 AUTHORING 的「25 句上下、750–800 字」略多。
8. **双曲线**：螺旋加二次项的边界是双曲线（测试只检查判别式 $B^2-4AC>0$，退化成两条相交直线的情形没有单独排除；画面上看是两支曲线）。

### 回想题

按大纲出，出处 `generalize/classification`（OUTLINE：「模型怎么输出「有多确定」：概率、softmax 与交叉熵」），考「两类分数相等时 softmax 给出各 0.5，与分数大小无关」，错项是「分数都大时更确定」和「相等时归第一类」。这一点不管上一节怎么写都成立，又正好引出本课的决策边界。**上一节合并后要对一遍**题干的说法。

### 闸门

- `npx tsc --noEmit`：通过。
- `npx vitest run`：386 通过，1 失败，失败的是 `seo.test.ts` 的 share cards（预期内）。
- `npm run build`：通过（大于 500 kB 的警告出在共用的 `index` chunk；本课的代码在单独的 chunk 里：课文和实验约 49 kB，和片子共用的实验约 21 kB，片子另一个 chunk）。
- `npm run audit -- --url http://localhost:5422 --prefix generalize/decision-boundary`：1280px、390px 都没有问题。
- `npm run films:sheets generalize/decision-boundary`：浅色、深色 14 张都没有问题，全部打开看过。
