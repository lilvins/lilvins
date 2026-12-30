#!/bin/sh
# tests.sh [log dir]: the referee's tests (arbitro/), then open-optcg's own plus ours (test/lab-*.test.ts) on the corrected rules, in 12 parts. Takes a while.
here=$(cd "$(dirname "$0")" && pwd); cd "${LAB_WORK:-$here/.work}/open-optcg" || exit 1
out=${1:-$(mktemp -d)}; bad=0; mkdir -p test/arbitro; cp "$here"/arbitro/*.ts test/arbitro/
npx vitest run test/arbitro > "$out/arbitro.log" 2>&1 || bad=1; echo "arbitro: $(grep -E '^ +Tests ' "$out/arbitro.log")"
[ -n "$ONLY_REFEREE" ] || for i in 1 2 3 4 5 6 7 8 9 10 11 12; do npx vitest run --exclude 'test/arbitro/**' --shard=$i/12 > "$out/$i.log" 2>&1 || bad=1; echo "$i/12: $(grep -E '^ +Tests ' "$out/$i.log")"; done
grep -hE '^ FAIL' "$out"/*.log | sort -u; exit $bad
