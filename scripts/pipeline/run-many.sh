#!/bin/zsh
# Run codex-review.sh on many lessons, a few at a time.
#   scripts/pipeline/run-many.sh check|recheck <list file: "chapter slug port" per line> [parallel=3]
mode=$1 list=$2 par=${3:-3}
here=${0:A:h}
grep -v '^#' $list | grep -v '^$' | xargs -P $par -L 1 zsh -c 'exec "$0" "$1" "$2" "$3" "$4"' $here/codex-review.sh $mode
