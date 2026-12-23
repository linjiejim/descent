#!/bin/zsh
# One heavy job at a time across every lesson worktree and agent (Jim, 2026-12-24: the machine was overloaded).
#
#   /Users/jim/Code/descent/scripts/pipeline/heavy.sh <command> [args…]
#
# Heavy = vitest, vite build, tsc, contact sheets (films:sheets), page audits, og cards, and any script that keeps
# a core busy for more than a few seconds (training, sweeps). Waits its turn, runs the command, passes on its exit code.
# The lock belongs to the process (flock), so a killed job never leaves it behind. Calls nested in a held one just run.
[[ $# -gt 0 ]] || { echo "usage: heavy.sh <command> [args…]"; exit 2 }
[[ -n ${DESCENT_HEAVY:-} ]] && exec "$@"
lock=/Users/jim/Code/descent/.cache/pipeline/heavy.lock
mkdir -p ${lock:h}
export DESCENT_HEAVY=1
exec perl -e '
  use Fcntl ":flock";
  my $file = shift; open(my $f, ">>", $file) or die "lock: $!";
  my $t = time;
  unless (flock($f, LOCK_EX | LOCK_NB)) { print STDERR "heavy: 排队中\n"; flock($f, LOCK_EX) or die "lock: $!"; }
  printf STDERR "heavy: 等了 %d 秒，开始\n", time - $t if time - $t > 1;
  my $s = time;
  my $rc = system(@ARGV);
  # who waited how long and ran how long: .cache/pipeline/heavy.log
  if (open(my $l, ">>", "$file.log")) { printf $l "%s\twait %d\trun %d\t%s\t%s\n", scalar(localtime), $s - $t, time - $s, $ENV{PWD} =~ s{.*/}{}r, substr(join(" ", @ARGV), 0, 120); }
  exit($rc == -1 ? 127 : ($rc & 127) ? 128 + ($rc & 127) : $rc >> 8);
' $lock "$@"
