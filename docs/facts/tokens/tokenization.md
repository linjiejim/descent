# tokens/tokenization 分词：事实底稿

来源缩写：
- **SHB**：Sennrich、Haddow、Birch，《Neural Machine Translation of Rare Words with Subword Units》，https://arxiv.org/pdf/1508.07909 （v5，2016-06-10）
- **GPT-2**：Radford 等，《Language Models are Unsupervised Multitask Learners》，https://cdn.openai.com/better-language-models/language_models_are_unsupervised_multitask_learners.pdf
- **enc**：https://raw.githubusercontent.com/openai/gpt-2/master/src/encoder.py
- **RFC**：https://www.rfc-editor.org/rfc/rfc3629
- **SS**：Singh、Strouse，《Tokenization counts》，https://arxiv.org/pdf/2402.14903 （2024-02-22）
- **Fu**：Fu 等，《Why Do Large Language Models (LLMs) Struggle to Count Letters?》，https://arxiv.org/pdf/2412.18626 （2024-12-19）

| # | 断言 | 确定程度 | 来源 | 核实 | 用在 |
| --- | --- | --- | --- | --- | --- |
| 1 | 模型不直接读字：文字先切成片段，每个片段对应词表里的一个编号；切分的部分叫分词器 | 定论 | SS §1（tokenization 是把字节序列切成离散 token，训练出词表再做映射）；enc 的 `encode` 返回编号列表 | 开 | 旁白 `hook` `tok`、引言 |
| 2 | GPT-2 一次能读的长度按 token 数算（只以 GPT-2 为例） | 定论 | GPT-2 §2.3："context size from 512 to 1024 tokens" | 开 | 旁白 `window` |
| 3 | 词级模型翻不出、也生成不出没见过的词 | 定论 | SHB §1："word-level models are unable to translate or generate unseen words" | 开 | 旁白 `words` |
| 4 | 词的数量太多，词表固定；按字母或字节词表小，但文本变长 | 定论 | SHB §1（词表通常限于 3 万到 5 万词）；SHB §3.2（文本变长降低效率、拉长信息要走的距离） | 开 | 旁白 `words` `chars` |
| 5 | BPE 是介于按词和按字符之间的做法：常见序列像词，少见序列像字符 | 定论 | GPT-2 §2.2："practical middle ground between character and word level" | 开 | 旁白 `middle` |
| 6 | BPE 原本是数据压缩办法（Gage 1994 年 2 月）：反复把最常见的一对字节换成一个没用过的字节；SHB 2015 年首发（v1，2015-08-31；本课读的是 2016-06-10 的 v5）把它改用于给神经机器翻译切词 | 定论 | Gage，《A New Algorithm for Data Compression》，https://jacobfilipp.com/DrDobbs/articles/CUJ/1994/9402/gage/gage.htm ；https://arxiv.org/abs/1508.07909 的版本记录；SHB §3.2、§1 | 开 | 旁白 `origin`、细究「来历」 |
| 7 | 算法：从字符词表起步，数所有相邻对，把最常见的合成新符号，重复；词表大小 = 起始大小 + 合并次数；不跨词边界 | 定论 | SHB §3.2 和算法 1 | 开 | 旁白 `bpe` `count` `first` `repeat`、正文、小测 2 |
| 8 | 编码新文字时按学到的合并依次应用 | 定论 | SHB §3.2（测试时先拆成字符，再应用学到的合并）；enc `bpe()` 按 rank 取最小 | 开 | 旁白 `apply`、细究 |
| 9 | 本课 BPE 的合并规则从语料里学；其他设置相同时，换语料可能改变切法（起步单位、分块、合并预算、并列取法也影响结果） | 定论 | 推导：合并由语料里的计数决定（#7）；实验可复现 | 推导 | 旁白 `depends`、小测 1、小结 |
| 10 | GPT-2 用按字节起步的 BPE：基础词表 256，词表 50257；按整套 Unicode 字符起步要超过 13 万 | 定论 | GPT-2 §2.2："a byte-level version of BPE only requires a base vocabulary of size 256"；§2.3："The vocabulary is expanded to 50,257" | 开 | 旁白 `bytes`、细究 |
| 11 | 分词前先按 GPT-2 的正则分块（连续的字母或汉字、连续的数字、标点各成一块，前面可带一个空格；正则另有缩写和空白的规则，课文不展开），合并不跨块 | 定论 | enc `self.pat`，`re.findall` 后逐块做 BPE | 开 | 实验、细究 |
| 12 | UTF-8 一个有效 Unicode 码点占 1–4 个字节（代理区 U+D800–U+DFFF 除外）；ASCII 占 1 个；U+0800–U+FFFF 占 3 个（常用汉字在这一段） | 定论 | RFC §1、§3 的码点区间表 | 开 | 旁白 `utf` `ascii`、细究 |
| 13 | 贪心合并不保证合并 K 次后 token 最少 | 定论（反例） | 推导：第二局语料上，BPE 6 次剩 38，`BETTER_MERGES` 剩 37；`tokenization.test.tsx` 断言 | 推导 | 预测题 1、第二局讲评、细究 |
| 14 | 论文举例：GPT-4o 的分词器把 strawberry 切成 st、raw、berry | 定论（论文转述） | Fu §1："“strawberry” is decomposed by the GPT4-o tokenizer into three tokens: “st”, “raw” and “berry”" | 开 | 旁白 `straw`、哪里会错 |
| 15 | 有些模型会数错单词里的字母；分词是否主因有争议。Fu 的实验里模型认得出字母，出错和词、token 的常见程度关系不大；相关最强的是总字母数减不同字母数（重复字母多少），单个字母出现多次时错误率也更高；作者说还需要进一步研究 | 有争议 | Fu 摘要、表 1、图 9 及前后正文 | 开 | 旁白 `count_r`、细究「还没有定论」、小测 3 |
| 16 | SS：GPT-3.5、GPT-4 默认把长数字从左往右每三位切一组，末尾不足三位也单成一组；用逗号让分组变成从右往左，加法正确率明显提高（GPT-4 84.4% → 98.9%，2023 年 3 月版模型）；作者用对照和错误分析归因于加数和答案的切分对齐 | 定论（限于该研究的模型和题目） | SS 摘要、图 1 及图注、§1 | 开 | 旁白 `math` `comma`、哪里会错、细究 |
| 17 | 图中 8302080、3529456 与和 11831536 从左往右切成 830/208/0、352/945/6、118/315/36；从右分组是 8/302/080、3/529/456、11/831/536（逗号另占 token） | 定论 | SS 图 1（紫色分段）；和为重算 | 开 | 片子第 5 章画面 |
| 18 | 这次训练里少见的组合没并起来时，会占多个 token（不推广到所有生僻字或错别字） | 定论 | 推导（#7）；唐诗正文中没有「龘」，启用 2000 条规则后它仍分成两个 token（E9 BE 和 98），切分有测试断言 | 推导 | 旁白 `merged` `few`、哪里会错 |
| 19 | 回想题：回看时对各位置打分，变成权重，再加权平均 | 定论 | `docs/facts/representations/seq2seq.md` #10 | 推导 | `<Recall>` |
| 20 | 游戏第一局诗句出自刘长卿（《瓜洲道中送李端公南渡后归扬州道中寄》《赠秦系征君》）、张籍（《别于鹄》）、韦应物（《同德阁期元侍御李博士不至各投赠二首 二》）；第三局出自韦应物（《咏夜》）、王维（《杂诗三首 二》《辋川集 竹里馆》）、李白（《秋浦歌十七首 十五》） | 定论 | 仓库诗库 `public/data/corpus/tang-wujue.json` 的作者和题目字段 | 开 | 游戏出处 |

## 实验里的数（代码算出，测试断言）

语料：`public/data/corpus/tang-wujue.json` 全部正文，换行连接；「唐诗 + 英文和代码」再接 `EXTRA_TEXT` 重复 30 遍。`BpeTrainer` 无随机数，同样的语料得同样的词表；次数相同时取编号小的一对。游戏里次数相同时取先出现的一对。

- 「床前看月光，疑是地上霜。」：0 次合并 36 个 token，2000 次 11 个（疑是合成一个，编号见 `FILM_DATA`）。
- 单独输入（前面没有空格；strawberry 有同名例子按钮）。strawberry：唐诗分词器 10 个；混合语料 3 个（st、raw、berry，和 #14 的切法相同是这份语料上的巧合，页面和片子没有拿它互相印证）。
- receive 4 个、recieve 7 个（混合语料，2000 次）。
- 游戏四局起始 → BPE 之后：第一局 48 → 34（6 次，首个是青+山，4 次），第二局 59 → 38（6 次），第三局 48 → 39（4 次），第四局 62 → 36（6 次）。
- 片子的玩具语料：hop、hope、hoping 学两次（h+o 3 次、ho+p 3 次），hopper 切成 hop|p|e|r；paper、super、pepper 学两次，hopper 切成 h|o|p|per。
