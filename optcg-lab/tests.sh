#!/bin/sh
# tests.sh [log dir]: open-optcg's own tests plus ours (test/lab-rules.test.ts) on the corrected rules, in 12 parts. Takes a while.
cd "$(dirname "$0")/${LAB_WORK:-.work}/open-optcg" || exit 1
out=${1:-$(mktemp -d)}; bad=0
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do npx vitest run --exclude 'test/arbitro/**' --shard=$i/12 > "$out/$i.log" 2>&1 || bad=1; echo "$i/12: $(grep -E '^ +Tests ' "$out/$i.log")"; done
grep -hE '^ FAIL' "$out"/*.log | sort -u; exit $bad
