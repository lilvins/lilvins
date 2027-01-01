#!/bin/bash
# finali.sh PART [PART...]: the trial of the endings (CHIUSURE.md, "Se non chiudo, al prossimo turno muoio?"), part 0 to 15 of misure/finali/casi.jsonl, 50 endings each, in three ways, on the four processors of one machine. NET: folder of network G; NETS: folder with S2, ace-1, rocks-1, franky-1, teach-1, mr0-1, rp-1. Stops by itself a little before two hours; the same command goes on from where it was. Hands in misure/finali/ris-PART.jsonl on this branch when a part is over. In the background.
set -e; cd "$(dirname "$0")"; out=.work/finali; mkdir -p $out; b=$(git branch --show-current); export NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=2800"
for p in "$@"; do
  python3 -I - "$p" <<'P' > $out/casi-$p.jsonl
import sys
print("".join(l for k, l in enumerate(open("misure/finali/casi.jsonl")) if k % 16 == int(sys.argv[1])), end="")
P
  left=$((6900 - SECONDS)); [ $left -gt 60 ] || break; pids=(); for i in 0 1 2 3; do SHARD=$i/4 timeout $left ./run.sh finali.ts play $PWD/$out/casi-$p.jsonl $PWD/$out/ris-$p-$i.jsonl "com'è=" "resiste=,end=3" "chiudo o aspetto=,end=3,kill=48,last=48" > $out/log-$p-$i.txt 2>&1 & pids+=($!); done
  code=0; for x in "${pids[@]}"; do wait "$x" || code=$?; done; [ $code = 124 ] && { echo "two hours: run the same command again"; exit 0; }; [ $code = 0 ] || { tail -3 $out/log-$p-?.txt; exit $code; }
  n=$(cat $out/ris-$p-?.jsonl | wc -l); [ "$n" = 150 ] || { echo "part $p: $n rows, 150 wanted"; exit 1; }
  cat $out/ris-$p-?.jsonl > misure/finali/ris-$p.jsonl; git add misure/finali/ris-$p.jsonl; git commit -qm "Trial of the endings, part $p" -- misure/finali/ris-$p.jsonl; git push -q origin "$b" || { git fetch -q origin "$b" && git merge -q --no-edit FETCH_HEAD && git push -q origin "$b"; }; echo "part $p: done, $(grep -c '"error"' misure/finali/ris-$p.jsonl || true) broken"
done
