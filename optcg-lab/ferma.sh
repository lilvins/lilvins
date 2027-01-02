#!/bin/bash
# ferma.sh PART [PART...]: does Black Teach do better to keep Burgess standing in its first turns (FERMA.md)? Part 0 to 7 of misure/ferma/casi-burgess.jsonl, 39 or 40 positions each, two ways, twice, on the four processors of one machine. NET: folder of network G; NETS: folder with S2, ace-1, rocks-1, franky-1, teach-1, mr0-1, rp-1. Stops by itself a little before two hours; the same command goes on from where it was. Hands in misure/ferma/burgess-PART.jsonl on this branch when a part is over. In the background.
# 2.8 GB a processor, as in the ranked; what breaks is played again alone with 9. Memory changes no move.
set -e; cd "$(dirname "$0")"; out=.work/ferma; mkdir -p $out; b=$(git branch --show-current); mine=${NODE_OPTIONS:-}
for p in "$@"; do
  python3 -I - "$p" <<'P' > $out/casi-$p.jsonl
import sys
print("".join(l for k, l in enumerate(open("misure/ferma/casi-burgess.jsonl")) if k % 8 == int(sys.argv[1])), end="")
P
  play() { local left=$((6900 - SECONDS)); [ $left -gt 60 ] || return 124; NODE_OPTIONS="$mine --max-old-space-size=$2" SHARD=$1/4 timeout $left ./run.sh ferma.ts play $PWD/$out/casi-$p.jsonl $PWD/$out/ris-$p-$1.jsonl OP09-086 4 > $out/log-$p-$1.txt 2>&1; }
  pids=(); for i in 0 1 2 3; do play $i 2800 & pids+=($!); done
  for i in 0 1 2 3; do code=0; wait "${pids[$i]}" || code=$?; [ $code = 0 ] || [ $code = 124 ] || { echo "part $p, $i of 4: broke ($code), again alone"; again+=" $i"; }; [ $code != 124 ] || late=1; done
  for i in ${again:-}; do code=0; play $i 9000 || code=$?; [ $code != 124 ] || late=1; [ $code = 0 ] || [ $code = 124 ] || { tail -3 $out/log-$p-$i.txt; exit $code; }; done; again=
  [ -z "${late:-}" ] || { echo "two hours: run the same command again"; exit 0; }
  n=$(cat $out/ris-$p-?.jsonl | wc -l); want=$((4 * $(wc -l < $out/casi-$p.jsonl))); [ "$n" = $want ] || { echo "part $p: $n rows, $want wanted"; exit 1; }
  cat $out/ris-$p-?.jsonl > misure/ferma/burgess-$p.jsonl; git add misure/ferma/burgess-$p.jsonl; git commit -qm "Burgess standing or attacking, part $p" -- misure/ferma/burgess-$p.jsonl; git push -q origin "$b" || { git fetch -q origin "$b" && git merge -q --no-edit FETCH_HEAD && git push -q origin "$b"; }; echo "part $p: done, $(grep -c '"error"' misure/ferma/burgess-$p.jsonl || true) broken"
done
