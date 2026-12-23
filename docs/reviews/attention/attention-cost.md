# attention/attention-cost

## 主笔（冲刺打法）

- 片子：5 章、22 句，草稿时长 2 分 32 秒（字幕片；films.test 要求不少于 150 秒，所以写到了 22 句）。
- 实验两个，都是现场算：主实验「预算里搭一个」（公式，和引擎对过）带 3 关；第二个「长度翻一倍，慢几倍」在 Worker 里实测引擎的 causalSelfAttention。
- 偏离：原想单独做「逐行加一行」和「交叉点」两个实验，按冲刺打法去掉；交叉点放在主实验的一个读数和乘加条里（拖长度、宽度可见），逐行由片子和小测讲。
- 回想题考 attention/qkv（heads-mask 还没合并）。押注题：宽 768 的一层，1000 → 2000 token，乘加约 2.2 倍。
- 公共文件：只在 `src/site/glossary-data.ts` 3.2 组加了三条术语（打分矩阵、乘加、KV 缓存）。inference/kv-cache 可能也会登记「KV 缓存」，合并时留一条。
- 建议改 `curriculum.ts` 摘要：「打分矩阵随长度平方涨，逐个生成的累计计算也是平方级，所以上下文越长越贵。」
- 没有会过期的数字。链到 transformer/efficient-attention、inference/kv-cache。
- 请核查重点看：乘加的数法省掉了哪些（输出层、归一化等）；分块算时打分矩阵按 0 计的简化。
- 深色联系表、audit 之外的整批检查按冲刺打法没跑。
