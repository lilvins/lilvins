#!/bin/bash
# round.sh NAME [NAME...]: plays world/evento/$ROUND/part-NAME.jsonl (quote-2 unless told) one after the other with the strongest bot on the four processors of one machine, and every ten minutes puts the matches already over on this branch as ris-NAME.jsonl, for the ladder that moves while it is played. NET: folder of network G; NETS: folder with the networks named in the round's nets.json that the parts need. It stops by itself a little before two hours; the same command goes on from where it was. In the background.
set -e; lab=$(cd "$(dirname "$0")/.." && pwd); cd "$lab"; R=${ROUND:-quote-2}; d=world/evento/$R; out=.work/$R; mkdir -p $out; export MODEL=$NET NETS_FILE=$PWD/$d/nets.json NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=2800"
mine=$(python3 -c "import sys;sys.path.insert(0,'world');import tick as T;print(T.dump(T.stamp(False)))"); [ "$mine" = "$(cat $d/stamp.json)" ] || { echo "this machine would play with something else: $mine, not $(cat $d/stamp.json). NET must be network G (dd45d5e90defcce2) with its hands.json, and claude/nice-goodall-fnxilz merged"; exit 1; }
b=$(git branch --show-current)
put() { for n in "$@"; do f=$d/ris-$n.jsonl; [ -f $out/$n.jsonl ] && ! { grep '}$' $out/$n.jsonl | cmp -s - $f; } && grep '}$' $out/$n.jsonl > $f && git add $f; done; git diff --cached --quiet -- $d || git commit -qm "Ranked round $R, parts $*: matches over so far" -- $d; git push -q origin "$b" 2>/dev/null || { git fetch -q origin "$b" && git merge -q --no-edit FETCH_HEAD && git push -q origin "$b"; }; }
(while sleep 600; do put "$@" || true; done) > /dev/null 2>&1 & live=$!; trap 'kill $live 2>/dev/null' EXIT
for n in "$@"; do
  left=$((6900 - SECONDS)); [ $left -gt 60 ] || break; code=0; timeout $left python3 world/tick.py event play $d/part-$n.jsonl $out/$n.jsonl || code=$?
  [ $code = 124 ] && { put "$@"; echo "two hours: run the same command again"; exit 0; }; [ $code = 0 ] || { put "$@"; exit $code; }
done
kill $live 2>/dev/null || true; put "$@"; for n in "$@"; do echo "$n: $(grep -c '"id"' $out/$n.jsonl) of $(grep -c . $d/part-$n.jsonl), $(grep -c '"error"' $out/$n.jsonl || true) broken"; done
