#!/bin/bash
# notte2.sh SPEC GAMES SEED P N [HH:MM]: one part of a round of the night (NOTTE2.md): four processes, few matches at a time so that the memory holds, the diary of every choice kept, stopped at HH:MM UTC when one is given. The same command goes on from where it was. Then hand in misure/notte2/SEED-P.jsonl.gz.
# NET must be the directory of network G; other networks of a round are named in its SPEC.
set -e; here=$(cd "$(dirname "$0")" && pwd); spec=$1 games=$2 seed=$3 P=$4 N=$5 end=$6; out=$here/.work/notte2/$seed-$P; mkdir -p "$out" "$here/misure/notte2"
[ "$(python3 -c "import json,base64,hashlib,sys;print(hashlib.sha256(base64.b64decode(json.load(open(sys.argv[1]+'/scorer-model.json'))['data'])).hexdigest()[:16])" "$NET")" = dd45d5e90defcce2 ] || { echo "NET is not network G"; exit 1; }
left=7000; [ -n "$end" ] && { left=$(( $(date -ud "$end" +%s) - $(date +%s) )); [ $left -gt 0 ] || left=1; [ $left -lt 7000 ] || left=7000; }
export NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=${HEAP:-2800}" # last, because node obeys the last one and some machines already set 8192; four of these must fit in 16 GB: without it one was killed now and then, with the matches it had on the table
last=$((SECONDS + left))
for k in 0 1 2 3; do (for try in 1 2 3 4 5 6; do # a process that falls takes up again the matches that are missing; one that ends, or is out of time, does not
  t=$((last - SECONDS)); [ $t -gt 0 ] || break; code=0; SHARD=$((4 * P + k))/$((4 * N)) PAR=${PAR:-4} DIARY=1 DONE=$out/$k.jsonl LEADERS=OP09-042,OP17-039,OP18-021,ST10-002,OP15-058,OP18-060,OP13-001,OP14-001,EB05-010,OP18-079,OP05-098,ST38-001 timeout $t "$here/run.sh" sfida.ts "$(realpath "$spec")" "$games" "$seed" >> "$out/$k.jsonl" 2>> "$out/$k.err" || code=$?
  [ $code = 0 ] || [ $code = 124 ] && break; echo "process $k fell with code $code" >> "$out/$k.err"; done) & done; wait
cat "$out"/?.jsonl | gzip -9 > "$here/misure/notte2/$seed-$P.jsonl.gz"; echo "$seed part $P: $(cat "$out"/?.jsonl | wc -l) matches, $(cat "$out"/?.jsonl | grep -c '"error"') errors; $(ls -la "$here/misure/notte2/$seed-$P.jsonl.gz" | awk '{print $5}') bytes"
