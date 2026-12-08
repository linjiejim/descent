# training/backprop 交付说明

## 主笔

接手上一位被额度打断的主笔：事实底稿、组件、测试、旁白、画面、正文都已写好，我逐项复读、重出联系表（浅色深色 14 张全部看过）、重过闸门后提交。

**有什么**
- 片子 6 章，草稿时长 3:40（220 s），21 句，sfx 13 个；未配音，`timing.json` 是 `films:draft` 估的。
- 2 个实验：`BackpropStepThrough`（换输入，8 步单步推演，图、数字、公式、代码四栏）、`NudgeLab`（梯度检验，拧任一参数）。另有小组件 `BpNum`（正文引用数字）。
- 数值来源：全部现场算（`live`）。网络 13 个参数由种子 327567 的 `rng` 生成；反向用引擎自己的 `Tensor.backward`；`backprop.test.tsx` 与 `film.test.ts` 断言正文、旁白、屏幕上的每个数。
- 形式「推」，用到 `backwardSteps` 的同一网络（测试里对照标量版）。region `backward`、新增 `relu-backward`。

**偏离 OUTLINE**：无。历史归属放在「还没有定论」细究里，只列各方做了什么（Rumelhart 等 1986、Parker 和 Le Cun 独立工作、Linnainmaa 1970、Werbos 1974/1981、Schmidhuber 的看法），一手来源见底稿第 15、20–26 条；Linnainmaa 的硕士论文原文（芬兰语）未打开，写成「常被引为最早」并注明出自综述。

**改了公共文件**
- `src/engine/ops.ts`：给 `relu` 反向那一行加 `// #region relu-backward` 标记（只加注释标记，不改行为），供代码栏摘录。
- `src/site/glossary-data.ts`：按规矩新开一组，2 条（反向传播、梯度检验）。

**curriculum.ts（主理人改）**：关键词建议加「反向传播、链式法则、偏导、梯度检验」；时长按页面约 10 分钟。

**核查重点**
- 旁白 `cost`「一般是前向的两三倍」：第 11 条来自综述转引 Griewank 与 Walther，教材本身未开。
- 旁白 `earlier`、屏幕上的时间线：Linnainmaa 一条是综述和 Schmidhuber 的转述。
- `wide`：「1986 年那篇论文把改参数也算进这个词」依据论文摘要与 Werbos 1988。
- 「偏导为 0 的参数 4 个」只是预测题那个例子；预测题没有被片子剧透（`film.test.ts` 断言片子的例子里没有关着的神经元）。
- 画面：网络在舞台左侧约 40% 宽，右侧是文字和算式；第 5 章以后网络淡出。

**回想题**：按大纲出（考 `training/autograd` 的「倒着走完每个节点记下偏导」），autograd 合并后要对一遍。

**闸门**：`tsc` 通过；全套 vitest 只有 share cards 一条是预期失败，另有 gpt 训练、attention/qkv、agent loop-data 三条在多个代理同时跑时超时，与本课无关，单独跑过；本课两个耗时的组件测试加了 30 s 超时。`build` 通过；`audit` 1280 px 和 390 px 均无问题；联系表脚本报告无 layout 问题。
