#!/bin/bash
# finali.sh PART [PART...]: the trial of the endings (CHIUSURE.md, "Se non chiudo, al prossimo turno muoio?"), part 0 to 15 of misure/finali/casi.jsonl, 50 endings each, in three ways, on the four processors of one machine. NET: folder of network G; NETS: folder with S2, ace-1, rocks-1, franky-1, teach-1, mr0-1, rp-1. Stops by itself a little before two hours; the same command goes on from where it was. Hands in misure/finali/ris-PART.jsonl on this branch when a part is over. In the background.
# A few positions ask for some 5 GB for a minute or two: 6 GB a processor, and what still breaks is played again alone with 12. Memory changes no move.
set -e; cd "$(dirname "$0")"; out=.work/finali; mkdir -p $out; b=$(git branch --show-current); mine=${NODE_OPTIONS:-}
for p in "$@"; do
  python3 -I - "$p" <<'P' > $out/casi-$p.jsonl
import sys
print("".join(l for k, l in enumerate(open("misure/finali/casi.jsonl")) if k % 16 == int(sys.argv[1])), end="")
P
  play() { local left=$((6900 - SECONDS)); [ $left -gt 60 ] || return 124; NODE_OPTIONS="$mine --max-old-space-size=$2" SHARD=$1/4 timeout $left ./run.sh finali.ts play $PWD/$out/casi-$p.jsonl $PWD/$out/ris-$p-$1.jsonl "com'è=" "resiste=,end=3" "chiudo o aspetto=,end=3,kill=48,last=48" > $out/log-$p-$1.txt 2>&1; }
  pids=(); for i in 0 1 2 3; do play $i 6000 & pids+=($!); done
  for i in 0 1 2 3; do code=0; wait "${pids[$i]}" || code=$?; [ $code = 0 ] || [ $code = 124 ] || { echo "part $p, $i of 4: broke ($code), again alone"; again+=" $i"; }; [ $code != 124 ] || late=1; done
  for i in ${again:-}; do code=0; play $i 12000 || code=$?; [ $code != 124 ] || late=1; [ $code = 0 ] || [ $code = 124 ] || { tail -3 $out/log-$p-$i.txt; exit $code; }; done; again=
  [ -z "${late:-}" ] || { echo "two hours: run the same command again"; exit 0; }
  n=$(cat $out/ris-$p-?.jsonl | wc -l); [ "$n" = 150 ] || { echo "part $p: $n rows, 150 wanted"; exit 1; }
  cat $out/ris-$p-?.jsonl > misure/finali/ris-$p.jsonl; git add misure/finali/ris-$p.jsonl; git commit -qm "Trial of the endings, part $p" -- misure/finali/ris-$p.jsonl; git push -q origin "$b" || { git fetch -q origin "$b" && git merge -q --no-edit FETCH_HEAD && git push -q origin "$b"; }; echo "part $p: done, $(grep -c '"error"' misure/finali/ris-$p.jsonl || true) broken"
done
