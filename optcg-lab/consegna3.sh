#!/bin/bash
# consegna3.sh: while scelta.py runs, hands in each pairing as soon as both its plans are done: sheets, games, board, commit, push on this branch.
cd "$(dirname "$0")"; seen=${1:-0}
while :; do
  alive=$(pgrep -f "python3 scelta.py" | head -1); n=$(grep -c " giri " runs/scelta.log); n=$((n / 2))
  if [ $n -gt $seen ]; then
    python3 consegna3.py > runs/consegna.log || { echo "consegna3.py failed"; exit 1; }
    left=$(((12 - n) * 27)); sed -i "s|^- \*\*Stato.*|- **Stato ($(date -u +'%d/%m, %H:%M') UTC)**: $n incroci su 12 finiti, con partite, .json e schede .md in \`misure/piani/\` (fasi A, C, G e D). Fine prevista verso le $(date -u -d "+$left min" +%H:%M) UTC. Candidati in \`candidati-3.json\`, criterio in \`scelta.py\`.|" bacheca/piani-3.md
    git add -A . && git add -f misure/piani/*.base.jsonl.gz $(grep " giri " runs/scelta.log | awk '{print "misure/piani/"$1"_"$2}' | while read p; do ls $p.*.jsonl.gz; done)
    git commit -qm "Plans, group 3: $n pairings of 12 handed in

Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01CJvkyPmfEjUTsHcXmxYuBJ"
    for i in 1 2 3 4; do git push -q origin claude/optcg-piani-3 && break; sleep $((i * 5)); done
    seen=$n; echo "$n handed in"
  fi
  [ -z "$alive" ] && break; sleep 20
done
tail -3 runs/scelta.log
