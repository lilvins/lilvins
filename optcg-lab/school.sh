#!/bin/bash
# school.sh P [OF]: machine P of OF (7) judges its part of Spritz's choices (SPRITZ.md) with four processes, into runs/spritz/. NET: the network G. Can be stopped and started again.
cd "$(dirname "$0")"; P=$1; OF=${2:-7}; mkdir -p runs/spritz; D=$PWD/misure/spritz
python3 school-keep.py runs/spritz/$P-?.jsonl
for i in 0 1 2 3; do SHARD=$((P * 4 + i))/$((OF * 4)) ./run.sh school.ts $D/jobs.jsonl $D/games.jsonl $PWD/runs/spritz/$P-$i.jsonl $D/looks.jsonl & done; wait
cat runs/spritz/$P-?.jsonl | gzip -9n > misure/spritz/judge-$P.jsonl.gz; grep -c '"end":1' <(cat runs/spritz/$P-?.jsonl)
