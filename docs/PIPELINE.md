# 流水线：并行写课

2026-12-07 起，剩下的课由多个代理并行写。这份文件写给参与的每个代理：自己是哪个角色、在哪干活、按什么顺序做、交出什么。课该写成什么样，以 [AUTHORING.md](AUTHORING.md) 为准；这里只管流程。进度在 [PROGRESS.md](PROGRESS.md)，只有主理人改。

## 角色

| 角色 | 谁 | 做什么 | 不做什么 |
| --- | --- | --- | --- |
| 主理人 | 主会话 | 派活、终审、合并、记台账、回答主笔的问题 | |
| 主笔 | 一节课一个代理 | 在自己的工作树里，从事实底稿一直写到片子，自查、过闸门、提交 | 不合并，不碰别的课 |
| 核查 | 另一个代理 | 不看主笔的推理，只拿成品和来源逐条核，写核查记录 | 不改课文、片子、组件 |
| 修订 | 又一个代理 | 按核查记录逐条改，改完再过闸门 | 不跳过任何一条：不改的要写理由和证据 |

## 工作树

每节课一棵工作树、一个分支，主笔建，核查和修订在同一棵里接着干：

```bash
git -C /Users/jim/Code/descent worktree add .claude/worktrees/<章>-<课> -b lesson/<章>-<课> main
ln -s /Users/jim/Code/descent/node_modules /Users/jim/Code/descent/.claude/worktrees/<章>-<课>/node_modules
```

- 所有命令都在自己的工作树里跑（`cd` 进去，或者用子 shell `( cd <树> && … )`）。不改主目录 `/Users/jim/Code/descent` 的任何文件，不切它的分支；不 merge、不 rebase、不 push。
- 开发服务器自己起一个，端口用派活时给的：`npx vite --port <端口> --strictPort`，放后台跑，记下它的 PID；交差前只杀这一个（`ps -p <pid> -o command=` 确认是自己的 vite 再杀）。
- 已有的工作树（核查、修订接手时）直接用，不重建。

## 几十节课同时在写：共享文件的规矩

- **以新增文件为主。** 不改别的课的文件。
- 已有的公共文件（`src/lab/`、`src/engine/` 里已有的模块、`src/films/kit.tsx`、`three.tsx`、`LessonFilm.tsx`、`src/tests/` 里的公共测试、`src/dev/`）：能不改就不改。非改不可时改动要小，交付说明里写清改了什么、为什么。新的公共零件放新文件，在 `src/lab/index.ts` 或 `src/engine/index.ts` 末尾加一行导出。
- `src/site/glossary-data.ts`：加在自己这一章的分组里；这一章还没有分组，就在数组末尾新开一组，用 `// ---- <小节号> <章名>（<章 id>）· <课 slug> ----` 和 `// ---- end <章 id>/<课 slug> ----` 括起来。**一条一行**（合并时按行合并）。
- `src/site/dated-facts.ts`：一条一行。
- `src/curriculum/curriculum.ts`：不改。标题、摘要、时长、关键词要改的，写进交付说明，主理人合并时改。
- `public/og/`：不跑 `npm run og`，不提交这个目录。`src/tests/seo.test.ts` 里「share cards」那一条在分支上会失败，是预期的，主理人合并后统一重画。
- `package.json`：不加依赖，不加脚本。缺什么先在交付说明里提。
- 不下载数据集和文件。已经有的两份（2026-12-07 Jim 批准下载，`scripts/data/corpus/fetch.sh` 记着来源和校验和）：
  - **唐诗**：`public/data/corpus/tang-wujue.json`（五言绝句 3656 首）、`tang-wulv.json`（五言律诗 13934 首），简体，`poems` 是 `[作者, 题目, 正文]`，说明见 `scripts/data/corpus/tang_wuyan.py`。全课「我的模型」最后要会写五言诗，用的就是它。注意是《全唐诗》的版本（如《静夜思》是「床前看月光……举头望山月」），引用时按这个版本，不要按课本版本改。
  - **MNIST**：原始文件在 `/Users/jim/Code/descent/.cache/datasets/mnist/`（不入库）。要用的课自己写处理脚本（`scripts/data/<章>/`），只把需要的一小份（几千张以内、可以缩小）写进 `public/data/<章>/`。
  - 别的真实数据集，先用合成数据或当场算的数据做；非真实数据不可的，在交付说明里写明，主理人去问 Jim。查资料时打开网页读（WebSearch、WebFetch）不受限。
- Python 用 `/Users/jim/Code/descent/.venv/bin/python`（有 PyTorch 2.15、numpy），离线算的数据脚本放 `scripts/data/<章>/`，带种子，能重跑出同样的文件。
- 录真实大模型调用：密钥在 `~/jim-skills/.secrets/descent-llm.env`（DeepSeek 的 OpenAI 兼容接口），用时 `set -a; source …; set +a`，并用 `DESCENT_LLM_MODEL=deepseek-flash` 覆盖文件里拼错的模型名。密钥的值不进对话、日志、提交。录制脚本照 `scripts/data/agent/` 的写法，原始记录入库。
- **先不配音**（2026-12-07 Jim 定的）：片子照写照画，时间轴用 `npm run films:draft` 估算，不跑 `npm run films build`，不碰 MiniMax。

## 主笔

### 0. 读

按顺序读，不跳：

1. `docs/OUTLINE.md`：自己这一章整章，加上前后两章的标题；知道前一节讲到哪、后一节从哪接。
2. `docs/AUTHORING.md` 全文。「容易说过头的几种情况」「开篇讲解片」两节读两遍。
3. 三节样板课，当作成品标准（不是模板，形式按自己这一课来）：
   - `src/content/fit/gradient-descent.mdx`、`src/films/fit/gradient-descent/`（`film.json` 全文、`Film.tsx` 开头的注释和一章场景）、`src/widgets/fit/`
   - `src/content/attention/qkv.mdx`、`src/films/attention/qkv/film.json`
   - `src/content/agent/loop.mdx`、`src/films/agent/loop/film.json`
4. 这一章已经合并的课和底稿（`docs/facts/<章>/`、`docs/facts/<章>.md`），保持叫法一致；`src/site/glossary-data.ts` 里已有的术语照用。
5. 开发服务器上的 `/dev/lab`（源码 `src/dev/LabDemo.tsx`）：现成的实验零件。`src/engine/index.ts`：现成的模型和算子。
6. `docs/research/` 里和本课有关的部分（如果有）。

### 1. 事实底稿

`docs/facts/<章>/<课>.md`，格式照 AUTHORING「事实底稿」。课文、旁白、屏幕上的字、`<Deeper>`、小测解释里每一条事实性断言都要有编号条目。

- 每条都实际打开来源（WebFetch 论文、官方文档、教材的公开章节）；「核实」写 `开`，并在条目后附读到的依据（原句或节号、页码）。只看到摘要或转述的写 `摘`，`摘` 的不能进课文。
- 数学事实写 `推导`，推导写在底稿下面，自己推完整；核查会重推。
- 实验里的数字由代码算出：底稿写清是哪个函数、哪组设置、哪个种子算的，测试里断言同一个数。
- 历史归属（谁、哪年、哪篇）一律一手来源。拿不准就不写进课文。

### 2. 先定实验

动笔写字前先想清楚，写进 `Film.tsx` 开头的注释或交付说明的草稿里：

- 读者在实验里动什么、看到什么规律（OUTLINE 的「形式」一列：调、推、关、诊、放、养）；
- 押注题押的是哪个真实的误解，片子讲的规律怎么用一次才答得出；
- 闯关的目标和判定的数；
- 数值来源（现场算、预计算、真实记录、示意），示意能不用就不用。
- 标了「养」的课，用 `src/lab/MyModel.tsx` 的 `<MyModelCard>` 把读者的模型存下来（`stage` 见 `MY_MODEL_STAGES`），存下的数要是读者自己训练出来的。

### 3. 实验组件和测试

`src/widgets/<章>/`，一个组件一个文件。照 AUTHORING「交互组件怎么写」和「设计守则」。测试放 `src/widgets/<章>/<课>.test.tsx`：关键数字（正文和旁白引用的）由测试断言，任何控件拖到两端不出 `NaN`。

### 4. 旁白

`src/films/<章>/<课>/film.json`。照 AUTHORING「开篇讲解片 → 分章、旁白」。约 750–800 个汉字、25 句上下、4–6 章，最后一章讲「往下动手做什么、盯住什么」。`sfx` 照样写（以后配音时用），10–16 个。

写完读两遍：一遍对「容易说过头」和「听的人没法回头看」的三条；一遍对着页面，片子点名的实验、目标、按钮和页面上的一字不差。

然后估出时间轴：

```bash
npm run films:draft src/films/<章>/<课>
```

改了 `film.json` 就重跑。

### 5. 画面

`src/films/<章>/<课>/Film.tsx` 和 `film.test.ts`。照 AUTHORING「开篇讲解片 → 画面」。先在文件开头的注释里列出每一章的画面、每个换场靠什么接，再写场景。时间一律取自 `b.<beat>`，不写绝对秒数。画面里的数从实验的同一份函数和数据算出来，`film.test.ts` 断言它们和旁白、正文说的一致。

### 6. 正文

`src/content/<章>/<课>.mdx`。照 AUTHORING「一节课的合同」：不超过 700 个汉字，`<Recall>`（全课第一节除外）、主实验前的 `<Predict>` 或 `<Guess>`、实验、`<Deeper>`、「哪里会错」、至少 2 道 `<Quiz>`（每个错项写 `hints`）、`## 小结`。用到数学预备的概念，第一次出现处链到 `/learn/math/<slug>`。

`<Recall>` 考前一节的要点。前一节还没合并时，按 OUTLINE 和它的底稿（如果有）出题，交付说明里注明「回想题按大纲出，前一节合并后要对一遍」。

### 7. 术语和会过期的数字

正文里加粗的术语进 `src/site/glossary-data.ts`（`lesson` 填本课）；会过期的数字进 `src/site/dated-facts.ts`。规矩见上文「共享文件」。

### 8. 看画面

开着自己的开发服务器：

```bash
npm run films:sheets <章>/<课> -- --url http://localhost:<端口>
```

它在 `.cache/films/frames/<章>-<课>/` 下出一组联系表（每 2 秒一帧，16 帧一张，浅色和深色），每帧下面印着时间和那一刻的字幕。**每一张都用 Read 打开看**，对照 AUTHORING「看画面」逐帧过：画面和字幕说的是同一件事；没有空画面；没有压字、出框；换场有东西接着走；数字和旁白同时出现。有问题就改、重出、再看。脚本报的 layout 问题必须清零。

### 9. 闸门

```bash
npx tsc --noEmit
npx vitest run                # 只允许 seo.test.ts 的 share cards 那一条失败
npm run build
npm run audit -- --url http://localhost:<端口> --prefix <章>/<课>
```

全部通过才提交。

### 10. 提交和交付说明

`docs/reviews/<章>/<课>.md`，开头一节「主笔」：

- 这节课有什么：片子几章、多长（草稿时长）、几个实验、数值来源各是什么；
- 偏离 OUTLINE 的地方和理由；
- 改了哪些公共文件、为什么；
- 要主理人改 `curriculum.ts` 的（摘要、时长、关键词）；
- 自己拿不准、需要核查重点看的地方；
- 回想题是不是按大纲出的。

然后提交（不含 `public/og/`）：

```bash
git add -A -- . ':!public/og' ':!node_modules' && git commit -m "<章>/<课>：课文、实验和开篇片（片子未配音）"
```

杀掉自己的开发服务器。最后回复不超过 150 字：分支名、片子时长、实验个数、闸门结果、要主理人注意的一两件事。详细的都在交付说明里。

## 核查

你和主笔是两个人：**不读主笔的交付说明里的推理，不读 git log 里的说明**，只拿成品自己判断。只在 `docs/reviews/<章>/<课>.md` 里写「核查」一节，其他文件一律不改。

要核的东西：`src/content/<章>/<课>.mdx`（含 `<Deeper>`、小测的选项、hints、解释）、`src/films/<章>/<课>/film.json`（旁白、`caption`、分章的 `title` 和 `why`）、`Film.tsx` 里屏幕上出现的字、实验组件里给读者看的字（标题、`LabNote`、提示、闯关目标）、新加的术语条目、`docs/facts/<章>/<课>.md`。

1. **事实**：每条事实性断言找到底稿条目，自己打开来源核对（WebFetch）；底稿没有的、来源对不上的、只有 `摘` 的，都是问题。历史归属和年份逐条核。
2. **算**：公式自己推一遍；正文、旁白、屏幕上的每个数，用仓库里的代码自己重算（写个一次性脚本或跑测试），不信底稿的说法。
3. **说过头**：对着 AUTHORING「容易说过头的几种情况」逐条过正文、旁白和屏幕上的字。旁白再对「听的人没法回头看」三条：一词一义、范围和条件说出口、归属分清。
4. **对得上**：片子点名的实验、目标、按钮和页面上一致；正文里的数和实验显示的一致；`<Predict>` 的答案没有被片子（旁白或画面）直接说出来。
5. **画面**：开自己的开发服务器（端口用派活时给的），`npm run films:sheets <章>/<课> -- --url …`，每张联系表都打开看，对着字幕找：画面和字幕不是一回事、数字对不上、空画面、压字出框、限定语在屏幕上丢了。
6. **读者**：从零基础读者的位置读一遍：哪个名词没解释就用了、哪一步跳了。

核查记录的格式，每条一行：

```markdown
## 核查

| # | 类别 | 在哪 | 问题 | 依据 | 怎么改 |
| --- | --- | --- | --- | --- | --- |
| 1 | 事实 | 旁白 `rule` | … | 来源原句 / 重算结果 | … |
```

类别只用：`事实`（错了）、`说过头`、`对不上`、`画面`、`读者`、`其他`。没问题的部分写一句「已核：…」列出核过的范围（多少条断言、多少个数、几张联系表）。

提交记录文件：`git add docs/reviews && git commit -m "<章>/<课>：核查记录"`。杀掉自己的开发服务器。最后回复不超过 100 字：各类问题几条，有没有事实错误。

## 修订

读 `docs/reviews/<章>/<课>.md` 的「核查」，逐条处理：改，或者写明为什么不改（附证据：来源原句、重算结果）。在记录文件里加一节「修订」，每条对应一行：`#n 已改：…` 或 `#n 不改：…`。

- 改了旁白就重跑 `npm run films:draft`，重出联系表并全部重看（时间轴会挪）。
- 改了事实就同步底稿。
- 重过一遍闸门（主笔第 9 步），提交：`git commit -m "<章>/<课>：按核查改"`。

最后回复不超过 100 字。

## 主理人合并

1. 读核查和修订记录；抽查：事实条目抽几条自己打开来源，画面抽几张联系表，正文和旁白通读。
2. `git -C <树> rebase main`；冲突按行合并（术语、导出），`curriculum.ts` 按交付说明改。
3. 在树里重跑闸门；通过后 `git merge --ff-only lesson/<章>-<课>`（检查和合并用 `&&` 串起来）。
4. 主目录 `npm run og`，提交分享卡；更新 `docs/PROGRESS.md`；删工作树和分支。
5. 一章合完，把这一章的回想题、叫法、前后衔接通读一遍。
