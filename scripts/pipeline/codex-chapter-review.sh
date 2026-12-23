#!/bin/zsh
# The one independent review a sprint chapter gets, after it is merged (docs/PIPELINE.md「冲刺打法」): Codex reads up
# to four lessons of one chapter from main, opens the sources, recomputes the numbers, and lists what must change.
# It changes no file; its last message is the list, kept in .cache/pipeline/review-<chapter>-<first slug>.md.
#
#   scripts/pipeline/codex-chapter-review.sh <chapter> <slug> [<slug> …]
set -u
root=/Users/jim/Code/descent
chapter=$1; shift
(( $# <= 4 )) || { echo "at most four lessons a run: more and the later ones are read shallowly"; exit 2 }
out=$root/.cache/pipeline/review-$chapter-$1.md
mkdir -p ${out:h}
# Codex works in a scratch folder of its own: it can read the course but has no way to write into it
work=$root/.cache/pipeline/scratch-$chapter-$1
mkdir -p $work
prompt="你是 Descent 课程（仓库在 $root，用绝对路径读；当前目录是你的草稿目录）的独立审查，审「$chapter」章的这几节：$*。它们是冲刺写出来的初稿，没人核过。你和作者是两个模型，只拿成品和来源自己判断，不读 docs/reviews。

每一节都要看：src/content/$chapter/<课>.mdx（含回想、押注、小测的选项和 hints、Deeper）、src/films/$chapter/<课>/film.json（字幕）和 Film.tsx 里屏幕上的字、src/widgets/$chapter/ 里这一课给读者看的字和算法、docs/facts/$chapter/<课>.md、src/site 里这一课加的术语和会过期的数字。先读 docs/AUTHORING.md 的「容易说过头的几种情况」。

只报会让读者学错或被卡住的问题，分两档：
A 必须改：事实错误（年份、归属、论文结论、公式、数字）；实验算错或读数标错；示意的数冒充真算、录制的内容被改写；押注题答案被片子说破；正确答案或 hints 有错；点名的按钮、目标页面上没有。
B 应该改：没有条件的说法读者会当成规律；一个词两种意思；零基础读者跟不上的一步。
不报：措辞偏好、可有可无的限定语、只在底稿里的精确度、极端反例。每节 A 不限，B 最多 5 条，挑最要紧的。

做法：历史归属、年份、论文数字逐条用网络搜索打开一手原文核对；公式和正文引用的关键数字用当前目录下的一次性脚本调仓库代码重算（单个脚本一分钟内，不起开发服务器，不跑 vitest、tsc、构建和训练）。
不改任何文件，不跑 git 写操作。最后一条消息就是完整清单，中文，按课分组，每条写：档次、文件和行号（或 film.json 的句子 id）、现在的原文、问题和依据（来源链接或重算结果）、能直接替换的新文字。某节没有 A 档就写「A 档：没有」。结尾列出你核过的来源数和重算过的数。"
timeout 2700 codex exec -C $work --skip-git-repo-check -s workspace-write -c tools.web_search=true --ephemeral -o $out "$prompt" < /dev/null > $out.log 2>&1
rc=$?
rm -rf $work
echo "review $chapter ($*): codex exit $rc, A $(grep -cE '^[-*0-9. ]*\**A' $out 2>/dev/null) → $out"
git -C $root status --porcelain | head -5
