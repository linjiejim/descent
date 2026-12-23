#!/bin/zsh
# Independent review of one lesson by Codex (another model family than the author), in the lesson's worktree.
#
#   scripts/pipeline/codex-review.sh check   <chapter> <slug> <port>   核查: the whole lesson
#   scripts/pipeline/codex-review.sh recheck <chapter> <slug> <port>   复核: only what changed since the check
#
# Before Codex starts, the contact sheets are redrawn from the committed lesson (a Vite of our own on <port>,
# stopped afterwards), so Codex looks at the film as it is. Codex writes its section into
# docs/reviews/<chapter>/<slug>.md; in a recheck it may also fix small things itself. This script commits what it
# wrote and lists every other file Codex touched, for the lead to look at. See docs/PIPELINE.md.
set -u
mode=$1 chapter=$2 slug=$3 port=$4
key="$chapter/$slug"
tree=/Users/jim/Code/descent/.claude/worktrees/$chapter-$slug
log=/Users/jim/Code/descent/.cache/pipeline/$chapter-$slug-$mode.log
mkdir -p ${log:h}
cd $tree || { echo "$key: no worktree"; exit 1 }

# the film as committed, light and dark. The port given is where the search for a free one starts: other projects
# on this machine use the same range
root=/Users/jim/Code/descent
while lsof -ti tcp:$port -sTCP:LISTEN > /dev/null; do (( port++ )); done
npx vite --port $port --strictPort --bypass-lock > ${log}.vite 2>&1 &
vite=$!
for i in {1..60}; do curl -s -o /dev/null http://localhost:$port/ && break; sleep 1; done
if kill -0 $vite 2>/dev/null; then
  $root/scripts/pipeline/heavy.sh node $root/scripts/films/sheets.ts $key --url http://localhost:$port > ${log}.sheets 2>&1
else
  echo "vite did not start, see ${log}.vite" > ${log}.sheets
fi
kill $vite 2>/dev/null
wait $vite 2>/dev/null
# without the sheets the review would miss the whole picture side
grep -q "all sheets" ${log}.sheets || grep -q "problem line" ${log}.sheets || { echo "$key $mode: no contact sheets, Codex not started: $(tail -2 ${log}.sheets)"; exit 1 }

if [[ $mode == check ]]; then
  prompt="你是 Descent 课程（/Users/jim/Code/descent）的独立核查，这一课是 $key，你现在就在它的工作树里。
先读 /Users/jim/Code/descent/docs/PIPELINE.md 的「核查」一节和 /Users/jim/Code/descent/docs/AUTHORING.md（尤其「容易说过头的几种情况」「开篇讲解片」两节）。你和写这一课的人是两个模型：不读 docs/reviews/$chapter/$slug.md 里「主笔」一节，不读 git log 的说明，只拿成品和来源自己判断。

和 PIPELINE 写的有三处不同，以这里为准：
1. 不起开发服务器、不跑全套测试。联系表已经按提交的版本重出好了：.cache/films/frames/$chapter-$slug/ 下的 01.png、01-dark.png……每张 16 帧，每帧下面印着时间和字幕。每一张都用你看本地图片的工具打开看。
2. 来源用网络搜索打开一手原文核对（论文、官方文档、教材）。重算数字写一次性的 node 或 python 脚本，放在 /tmp，用仓库里的代码和数据（python 用 /Users/jim/Code/descent/.venv/bin/python）。
3. 只写 docs/reviews/$chapter/$slug.md 末尾的「## 核查」一节（格式照 PIPELINE），别的文件一个都不改，不提交，不跑 git 的写操作。

要核：src/content/$chapter/$slug.mdx（含 Deeper、小测的选项和 hints）、src/films/$chapter/$slug/film.json（旁白、caption、分章）、Film.tsx 里屏幕上的字、src/widgets/$chapter/ 里本课组件给读者看的字、src/site/glossary-data.ts 里本课的术语、docs/facts/$chapter/$slug.md。
要严：已经写完的课里，数字基本都对，问题集中在措辞说过头、一词多义、限定语丢失、和页面对不上、片子剧透押注题、零基础读者跟不上。这些都要找。事实错误单独标出来。
最后一条消息不超过 100 字：各类问题几条，有没有事实错误。"
else
  base=$(git log --format=%H --grep="核查记录" -1)
  prompt="你是 Descent 课程（/Users/jim/Code/descent）的复核，这一课是 $key，你现在就在它的工作树里。
先读 /Users/jim/Code/descent/docs/PIPELINE.md 的「复核」一节。核查记录和修订记录在 docs/reviews/$chapter/$slug.md。只看核查之后的改动：git diff $base..HEAD。
- 逐条对「修订」一节：说改了的确实改了、改得对（数字自己重算，新加的事实用网络搜索打开来源）；说不改的理由站得住。
- 改动里新写的话（旁白、正文、屏幕上的字、小测）照 AUTHORING「容易说过头的几种情况」再过一遍。改到旁白的，联系表已按现在的版本重出在 .cache/films/frames/$chapter-$slug/，打开改到的那几章看。
- 小问题（措辞、漏掉的同步）你可以直接改文件。改了 film.json 就跑 npm run films:draft src/films/$chapter/$slug。不跑开发服务器，不跑全套测试，不提交，不跑 git 的写操作。事实错误或要大改的，写清楚，不硬改。
- 在记录文件末尾加「## 复核」一节：核了几条、你改了什么（文件和改动）、还剩什么问题（没有就写「没有遗留」）。
最后一条消息不超过 80 字：有没有遗留问题，改了哪些文件。"
fi

codex exec -C $tree -s workspace-write -c tools.web_search=true --ephemeral -o ${log}.last "$prompt" > $log 2>&1
rc=$?

changed=$(git status --porcelain --untracked-files=all | grep -v ' node_modules$' | awk '{print $2}')
others=$(print -l $changed | grep -v "^docs/reviews/$chapter/$slug.md$" | grep -v '^$')
section=$([[ $mode == check ]] && echo "核查记录" || echo "复核")
if print -l $changed | grep -q "^docs/reviews/$chapter/$slug.md$"; then
  if [[ $mode == check ]]; then
    git add docs/reviews/$chapter/$slug.md && git commit -q -m "$key：$section（Codex）"
  else
    git add -A -- . ':!public/og' && git commit -q -m "$key：$section（Codex）"
  fi
fi
echo "$key $mode: codex exit $rc"
[[ $mode == check && -n $others ]] && echo "  !! Codex 改了记录之外的文件（没提交）：$(print -l $others | tr '\n' ' ')"
echo "  $(tr '\n' ' ' < ${log}.last 2>/dev/null)"
grep -q "all sheets: no issues" ${log}.sheets || echo "  !! 联系表：$(tail -1 ${log}.sheets)"
