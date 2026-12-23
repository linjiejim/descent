#!/bin/zsh
# Apply the chapter review: Codex works through .cache/pipeline/review-<chapter>-*.md in a worktree of its own
# (.claude/worktrees/fix-<chapter>, branch fix/<chapter>), then the lead reads the diff, tests, commits and merges.
#   scripts/pipeline/codex-fix.sh <chapter> <review file> [<review file> …]
set -u
root=/Users/jim/Code/descent
chapter=$1; shift
tree=$root/.claude/worktrees/fix-$chapter
[[ -d $tree ]] || { git -C $root worktree add -q $tree -b fix/$chapter main && ln -s $root/node_modules $tree/node_modules }
mkdir -p $tree/.cache/pipeline
for f in $@; do cp $f $tree/.cache/pipeline/; done
out=$tree/.cache/pipeline/fix-$chapter.md
prompt="你在 Descent 课程的一棵工作树里（当前目录）。.cache/pipeline/review-$chapter-*.md 是对「$chapter」章的独立审查意见，请把它改进课里。先读 docs/AUTHORING.md 的「字幕片：不配音」「容易说过头的几种情况」和「交互组件怎么写」。

做法：
- A 档全部改。B 档照改，除非改了会把话说绕或把课改复杂，那就不改并写明理由。意见给的替换文字可以缩短：读者零基础，限定语用最短的说法，能靠换例子、加「这一次」解决的不加长句。
- 意见要求改实验、算法或画面的，就改代码，不只改文字。画面和读数的数从实验同一份函数算出来，不手填。不重训模型、不重录数据；非重训不可的，改成照实说明，并在最后列出来。
- 同一个说法在正文、小测、hints、片子（film.json 的 text、caption、beats 和 Film.tsx 屏幕字）、实验提示、src/site/glossary-data.ts、docs/facts/$chapter/ 里都要同步，改完用 rg 查漏。
- 改 film.json：beats 的每个词必须原样出现在 text 里，caption 和 text 的句数、逗号数一致；每个 beat 名在 Film.tsx 里用到的都要还在。改完跑 node scripts/films/draft.ts src/films/$chapter/<课>，片长不低于 1 分 45 秒。
- 三段样板课的片子有真配音（fit/gradient-descent、attention/qkv、agent/loop），它们的 src/films 目录一个字节都不动，也不对它们跑 draft。
- 正文每课不超过 700 个汉字（段落、列表、提示框；实验、小测、表格、公式、Deeper 不算）。字号只用规范里的类名。不加依赖。
- 测试里写死的旧文字、旧数字跟着改；测试要守的性质不许删。A 档里的计算错误各补一条断言。
- 不跑 vitest、tsc、构建、开发服务器和训练，不跑 git 写操作，不碰别的章的文件，不提问。
最后一条消息：逐条列出 A 档怎么改的、哪些 B 档没改和理由、哪些需要主理人定。中文，不超过 60 行。"
timeout 3000 codex exec -C $tree -s workspace-write --ephemeral -o $out "$prompt" < /dev/null > $out.log 2>&1
echo "fix $chapter: codex exit $? → $out"
git -C $tree diff --stat | tail -1
