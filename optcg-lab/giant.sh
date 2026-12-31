#!/bin/bash
# giant.sh P K: a quarter of part P (0-6) of the trial of Franky's six DON!! (NOTTE.md), K from 0 to 3, on the four processors of one machine; NET=folder of network G. The same command goes on from where it was. The planner is the one the trial was written for, on both sides.
set -e; P=$1 K=$2; here=$(cd "$(dirname "$0")" && pwd); out=$here/.work/giant-$P-$K; mkdir -p "$out"
[ "$(python3 -c "import json,base64,hashlib,sys;print(hashlib.sha256(base64.b64decode(json.load(open(sys.argv[1]+'/scorer-model.json'))['data'])).hexdigest()[:16])" "$NET")" = dd45d5e90defcce2 ] || { echo "NET is not network G"; exit 1; }
export NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=2800"
for j in 0 1 2 3; do (for try in 1 2 3 4 5 6; do code=0; SHARD=$((P + 7 * K + 28 * j))/112 AT_ONCE=3 FOEPLAN=robin-seven PILOT=ways=16,second=3,third=6,worlds=4,turns=2 "$here/run.sh" pilot.ts "$out/$j.jsonl" 1000 giant-003a0b971123 "$here/misure/notte/giant.json" 2>> "$out/$j.err" || code=$?; [ $code = 0 ] && break; done) & done; wait
cat "$out"/?.jsonl | gzip -9 > "$here/misure/notte/giant-$P-$K.jsonl.gz"; echo "part $P quarter $K: $(cat "$out"/?.jsonl | wc -l) pairs"
