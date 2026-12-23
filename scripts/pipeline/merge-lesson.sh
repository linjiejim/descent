#!/bin/zsh
# Lead's merge of one finished lesson (docs/PIPELINE.md「主理人合并」steps 2–4, minus share cards and the ledger):
# rebase the lesson branch on main, re-run its gate in the worktree, fast-forward main, remove the worktree and branch.
#
#   scripts/pipeline/merge-lesson.sh <chapter> <slug>
#
# The gate here is the type check plus the lesson's own tests; the full suite and the build run on main after a group
# of merges (npm run og first, so the share-card test passes). Stops at the first failure and leaves everything in place.
set -u
chapter=$1 slug=$2
root=/Users/jim/Code/descent
tree=$root/.claude/worktrees/$chapter-$slug
branch=lesson/$chapter-$slug
log=$root/.cache/pipeline/$chapter-$slug-merge.log
cd $root || exit 1
[[ -z $(git status --porcelain) ]] || { echo "$chapter/$slug: main has uncommitted changes"; exit 1 }
[[ -z $(git -C $tree status --porcelain | grep -v ' node_modules$') ]] || { echo "$chapter/$slug: worktree has uncommitted changes"; exit 1 }
git -C $tree rebase main > $log 2>&1 || { echo "$chapter/$slug: rebase failed (left in progress), see $log"; exit 1 }
( cd $tree && $root/scripts/pipeline/heavy.sh npx tsc --noEmit &&
  $root/scripts/pipeline/heavy.sh npx vitest run --maxWorkers=4 src/widgets/$chapter src/films/$chapter/$slug src/tests/films.test.tsx src/tests/lessons.test.tsx --testTimeout=60000 ) >> $log 2>&1 ||
  { echo "$chapter/$slug: gate failed, see $log"; tail -15 $log; exit 1 }
git merge --ff-only $branch >> $log 2>&1 || { echo "$chapter/$slug: not a fast-forward"; exit 1 }
git worktree remove $tree && git branch -d $branch > /dev/null && echo "$chapter/$slug: merged at $(git rev-parse --short HEAD)"
