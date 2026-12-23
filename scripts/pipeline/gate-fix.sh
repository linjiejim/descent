#!/bin/zsh
# After the lead has read a codex-fix diff: commit it, test the chapter (one place in the heavy queue), merge into main
# and remove the tree. Any failure leaves everything in place.
#   scripts/pipeline/gate-fix.sh <chapter>
set -u
root=/Users/jim/Code/descent
c=$1; tree=$root/.claude/worktrees/fix-$c
cd $tree || exit 1
cp .cache/pipeline/fix-$c.md $root/.cache/pipeline/ 2>/dev/null
git add -A src scripts docs public
git diff --cached --quiet || git commit -q -m "$c：按统一审查改

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
git rebase -q main || { echo "$c: rebase stopped"; exit 1 }
$root/scripts/pipeline/heavy.sh sh -c "npx tsc --noEmit > .cache/tsc.log 2>&1 && npx vitest run src/widgets/$c src/films/$c --maxWorkers=4 --testTimeout=60000 > .cache/fix.log 2>&1 && npx vitest run src/tests/films.test.tsx src/tests/lessons.test.tsx src/tests/design src/tests/dated-facts.test.ts src/tests/sliders.test.tsx -t '$c/|design guards|dated' --maxWorkers=4 --testTimeout=60000 > .cache/fix2.log 2>&1"
rc=$?
grep -hE "error TS|FAIL|Tests |AssertionError|Error:" .cache/tsc.log .cache/fix.log .cache/fix2.log 2>/dev/null | sort -u | cut -c1-300 | head -20
[[ $rc == 0 ]] || { echo "$c: gate failed ($rc)"; exit 1 }
$root/scripts/pipeline/merge-many.sh fix-$c && git -C $root worktree remove --force $tree && git -C $root branch -d fix/$c && echo "$c: merged"
