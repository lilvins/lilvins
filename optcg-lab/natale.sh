#!/bin/bash
# natale.sh P [N]: part P (0-5) of N (6) of the trial of Mr.4 & Miss.MerryChristmas as a suggestion for Buggy against Franky (PROVE-31-DICEMBRE.md), on the four processors of one machine; NET=folder of network G. The same command goes on from where it was; it stops by itself a little before two hours.
set -e; P=$1 N=${2:-6}; here=$(cd "$(dirname "$0")" && pwd); out=$here/.work/natale-$P; mkdir -p "$out"
[ "$(python3 -c "import json,base64,hashlib,sys;print(hashlib.sha256(base64.b64decode(json.load(open(sys.argv[1]+'/scorer-model.json'))['data'])).hexdigest()[:16])" "$NET")" = dd45d5e90defcce2 ] || { echo "NET is not network G"; exit 1; }
export NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=${HEAP:-2800}" HINT=1 HINTS=$here/misure/natale/piano.json WITH=OP18-051 PILOT="$(python3 -c "import json,sys;print(json.load(open(sys.argv[1]))['pilot'])" "$here/forte.json"),hints=1"
last=$((SECONDS + 7000))
for k in 0 1 2 3; do (for try in 1 2 3 4 5 6; do t=$((last - SECONDS)); [ $t -gt 0 ] || break; code=0; SHARD=$((P + N * k))/$((4 * N)) AT_ONCE=3 timeout $t "$here/run.sh" pilot.ts "$out/$k.jsonl" ${GAMES:-1000} natale-85865b3afc9f "$here/misure/natale/coppie.json" 2>> "$out/$k.err" || code=$?; [ $code = 0 ] || [ $code = 124 ] && break; done) & done; wait
cat "$out"/?.jsonl | gzip -9 > "$here/misure/natale/natale-$P.jsonl.gz"; echo "natale part $P: $(cat "$out"/?.jsonl | wc -l) of $(python3 -c "print(len([i for i in range(${GAMES:-1000}) if i % $N == $P]))") pairs, $(cat "$out"/?.jsonl | grep -c '"error"') errors"
