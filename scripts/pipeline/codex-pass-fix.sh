#!/bin/zsh
# Apply chapter-pass lists (codex-chapter-pass.sh) in one worktree, .claude/worktrees/fix-pass-<name>. The lead reads
# the diff, then gates and merges it by hand (several chapters are touched).
#   scripts/pipeline/codex-pass-fix.sh <name> <list file> [<list file> …]
set -u
root=/Users/jim/Code/descent
name=$1; shift
tree=$root/.claude/worktrees/fix-pass-$name
[[ -d $tree ]] || { git -C $root worktree add -q $tree -b fix/pass-$name main && ln -s $root/node_modules $tree/node_modules }
mkdir -p $tree/.cache/pipeline
for f in $@; do cp $f $tree/.cache/pipeline/; done
out=$tree/.cache/pipeline/pass-fix.md
prompt="你在 Descent 课程的一棵工作树里（当前目录）。.cache/pipeline/pass-*.md 是按章通读的清单：课和课之间对不上的地方。请把它们改进课里。先读 docs/AUTHORING.md 的「字幕片：不配音」「容易说过头的几种情况」。清单写完以后有些课又改过，先看现在的文件，已经改好的跳过。

取舍（主理人定的）：
- 必须改：回想题考的东西前面没讲过或和出处说法相反；概念还没讲就拿来用（补一句话解释，或把用到它的句子改简单）；「上一节」「本章」指错；链接内容对不上；同一个概念两个叫法（统一成先讲它的那节课的叫法）；同一个词两个意思；前后两节规则或数字互相矛盾。
- 不改：只为补极端情况的限定（例如最高分并列）、可有可无的措辞、把短句改成长句才成立的精确度。读者零基础，改完不能比原来更绕。
- 术语表 src/site/glossary-data.ts：同名两条的，意思相同就合成一条（lesson 留先讲它的那课，另一条删掉）；意思不同的，在 term 里加括号区分，例如「基线（强化学习）」，并保证课文里用到的叫法还找得到。现在重名的有：KV 缓存、RLHF、交叉注意力、基线、数据污染、权重共享、特征、系统提示，另有「上下文窗口」和「上下文窗口（大模型）」：前者改名「上下文窗口（skip-gram）」，后者改成「上下文窗口」。
- 三段样板课的片子有真配音（fit/gradient-descent、attention/qkv、agent/loop），它们的 src/films 目录一个字节都不动；要改的列在最后告诉主理人。
- post-training/lora 和 post-training/preference 的课文、组件、数据正由别人在改，不碰；清单里关于它们的列在最后。
- 改 film.json：beats 的词必须原样出现在 text 里，caption 和 text 的句数、逗号数一致；改完跑 node scripts/films/draft.ts <目录>，片长不低于 1 分 45 秒，单条字幕不超过 26 字。
- 正文每课不超过 700 个汉字（段落、列表、提示框）。测试里写死的旧文字跟着改，要守的性质不删。
- 不跑 vitest、tsc、构建、开发服务器和训练，不跑 git 写操作，不提问。
最后一条消息：改了哪些（按课一行）、跳过哪些和理由、要主理人定的。中文，不超过 70 行。"
timeout 3000 codex exec -C $tree -s workspace-write --ephemeral -o $out "$prompt" < /dev/null > $out.log 2>&1
echo "pass-fix $name: codex exit $? → $out"
git -C $tree diff --stat | tail -1
