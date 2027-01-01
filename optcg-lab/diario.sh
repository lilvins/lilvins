#!/bin/bash
# diario.sh STEP [...]: network D of NOTTE2.md, each step one command that can be given again. DATA (default /home/user/dati/d) keeps everything that is not for the repo; NET is network G.
#   fetch [SEED = giro1-80a2325d]   the parts of the round from the branches of the night, as they are now: DATA/parti/BRANCH-FILE
#   rows                            every match played again (diario-righe.ts, 4 processes): DATA/righe, and the count of those that do not end as written
#   tell                            the check of the diary's promises on the real results; trains nothing
#   train NAME [key=value ...]      diario-d.py from NET on DATA/righe: DATA/NAME/best is the network
#   pack NAME                       DATA/NAME-pacco: the files for the site (rete.py pack) and the sum of the weights
set -e; here=$(cd "$(dirname "$0")" && pwd); DATA=${DATA:-/home/user/dati/d}; export NET=${NET:-/home/user/dati/G/best} MODEL=${MODEL:-${NET:-/home/user/dati/G/best}}; step=$1; shift || true
case $step in
fetch) seed=${1:-giro1-80a2325d}; mkdir -p "$DATA/parti"; cd "$here/.."
  for b in claude/optcg-notte-1 claude/optcg-notte-2 claude/optcg-notte-3 claude/optcg-notte-4 claude/optcg-piani-1 claude/optcg-piani-2 claude/optcg-piani-3 claude/nice-goodall-fnxilz; do
    git fetch -q origin "$b" 2>/dev/null || { echo "$b: not fetched"; continue; }
    for f in $(git ls-tree --name-only FETCH_HEAD optcg-lab/misure/notte2/ | grep "/$seed-[0-9]*\.jsonl\.gz$" || true); do git show "FETCH_HEAD:$f" > "$DATA/parti/${b##*/}-${f##*/}"; echo "$b ${f##*/} $(zcat "$DATA/parti/${b##*/}-${f##*/}" | wc -l) matches"; done
  done;;
rows) rm -rf "$DATA/righe"; mkdir -p "$DATA/righe"; files=$(ls "$DATA"/parti/*.jsonl.gz | python3 -c "import sys,json;print(json.dumps(sys.stdin.read().split()))")
  for k in 0 1 2 3; do "$here/run.sh" diario-righe.ts "{\"out\":\"$DATA/righe\",\"files\":$files,\"shard\":\"$k/4\"}" & done; wait;;
tell) python3 "$here/diario-d.py" "$DATA/tell" rows="$DATA/righe" tell=1 "$@";;
train) name=$1; shift; python3 "$here/diario-d.py" "$DATA/$name" rows="$DATA/righe" "$@";;
pack) rm -rf "$DATA/$1-pacco"; python3 "$here/rete.py" pack "$DATA/$1/best" "$DATA/$1-pacco";;
*) sed -n 2,7p "$0";;
esac
