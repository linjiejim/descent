#!/bin/zsh
# Bring several finished branches onto main, one after another, without testing in between: the lead tests main once
# afterwards. Stops at the first conflict and leaves that rebase in place. Worktrees and branches stay (remove by hand).
#   scripts/pipeline/merge-many.sh <worktree dir name> [<worktree dir name> …]
set -u
root=/Users/jim/Code/descent
[[ -z $(git -C $root status --porcelain) ]] || { echo "main has uncommitted changes"; exit 1 }
for name in $@; do
  tree=$root/.claude/worktrees/$name
  [[ -z $(git -C $tree status --porcelain | grep -v ' node_modules$') ]] || { echo "$name: uncommitted changes"; exit 1 }
  git -C $tree rebase main > $root/.cache/pipeline/$name-merge.log 2>&1 || { echo "$name: rebase stopped"; git -C $tree status --short | grep -E '^(UU|AA|DU|UD)'; exit 1 }
  git -C $root merge -q --ff-only $(git -C $tree branch --show-current) || { echo "$name: not a fast-forward"; exit 1 }
  echo "$name → $(git -C $root rev-parse --short HEAD)"
done
