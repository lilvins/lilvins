#!/bin/bash
# measure.sh BOT_DIR BASE_DIR OUT_DIR: the final measurement of phase 3 as fixed in STATO.md, all but the exploiter (exploit.sh). The seeds are drawn here, written down, and used once.
set -e
cd "$(dirname "$0")"; bot=$1 base=$2 out=$3; mkdir -p "$out"; seed() { echo "m$(od -An -N8 -tx8 /dev/urandom | tr -d ' ')"; }; say() { echo "== $(date -u +%H:%M) $*" | tee -a "$out/report.txt"; }
export LISTS=field JOBS=${JOBS:-4}
a=$(seed) b=$(seed) c=$(seed); say "seeds: network $a, full bot $b, matrix $c"
say "rule 1"; for t in "hidden-test.ts 40 $a" "imagine-test.ts 40" "mind-test.ts 10 $a"; do NET=$bot ./run.sh $t | tr -d '\n' | tee -a "$out/report.txt"; echo | tee -a "$out/report.txt"; done
say "network against the starting network, 2,000 games"; BYLEADER=1 OUT=$out/net.jsonl python3 arena.py "net:$bot" "net:$base" 2000 "$a" | tee -a "$out/report.txt"
say "full bot against the starting network, 400 games"; BYLEADER=1 OUT=$out/full.jsonl python3 arena.py "plan:@$bot" "net:$base" 400 "$b" | tee -a "$out/report.txt"
say "matrix, 9,000 games"; PAIRS=all OUT=$out/matrix.jsonl python3 arena.py "net:$bot" "net:$bot" 9000 "$c" > /dev/null; python3 matrix.py "$out/matrix.jsonl" | tee -a "$out/report.txt"; say "done"
