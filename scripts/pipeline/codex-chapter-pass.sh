#!/bin/zsh
# Chapter pass after a chapter's lessons are merged (docs/PIPELINE.md「主理人合并」step 5), done by Codex, read-only:
# recall questions, cross-lesson references and links, and naming across the chapter. Codex writes nothing; its final
# message (the list of fixes) lands in .cache/pipeline/pass-<chapters>.md for the lead to apply.
#
#   scripts/pipeline/codex-chapter-pass.sh <chapter> [<chapter> …]
set -u
root=/Users/jim/Code/descent
name=${(j:-:)@}
out=$root/.cache/pipeline/pass-$name.md
mkdir -p ${out:h}
lessons=$(for c in $@; do ls $root/src/content/$c/*.mdx 2>/dev/null; done | sed "s#$root/##" | tr '\n' ' ')
prompt="你是 Descent 课程（$root）的通读审稿。这几章的课都已经合并：$*。课文：$lessons。
每节课由不同的人并行写成，写的时候看不到同章别的课，所以要找的是课与课之间对不上的地方。先读 docs/AUTHORING.md 的「回想题」「叫法」相关段落和 src/curriculum/curriculum.ts 里这几章的目录。

逐节查：
1. <Recall from=\"…\">：题目考的东西，from 指向的那节课真的讲了吗？叫法和那节课一致吗？答案和解释和那节课的说法一致吗？from 指向的课如果还没写（src/content 下没有文件），列出来就行。
2. 正文、细究、小测解释、片子旁白（src/films/<章>/<课>/film.json 的 text）里提到别的课的地方：「上一节讲过……」「数学预备里讲的……」「见《……》」、链接 /learn/<章>/<课>。被提到的课真的讲了这件事吗？顺序对吗（说「上一节」的，目录里的上一节是不是它）？链接指向的课存在吗？
3. 同一个概念，在这几章的不同课里叫法一致吗（术语表 src/site/glossary-data.ts 里有没有同一个词的两条、或者两个词说同一件事）？
4. 前后衔接：某节课假定读者已经会的东西，前面的课（按目录顺序）有没有讲过？

只报真问题，不报风格偏好。每条写：文件和行号（或 film.json 的句子 id）、现在的原文、问题、建议改成的原文（给出能直接替换的文字）。按文件分组。没有问题的课写一句「没发现问题」。
不改任何文件，不跑 git 写操作。最后一条消息就是完整的清单（会原样存成文件），用中文。"
timeout 2400 codex exec -C $root -s read-only --ephemeral -o $out "$prompt" < /dev/null > $out.log 2>&1
echo "pass $name: codex exit $? → $out"
