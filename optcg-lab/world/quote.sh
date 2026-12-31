#!/bin/bash
# quote.sh NAME: plays world/evento/quote-1/part-NAME.jsonl with the strongest bot on the four processors of one machine and puts the results beside it, ris-NAME.jsonl. NET: folder of network G. NETS: folder of the networks of their own, needed only by the parts that use them. The same command goes on from where it was; it stops by itself a little before two hours.
set -e; lab=$(cd "$(dirname "$0")/.." && pwd); cd "$lab"; d=world/evento/quote-1; out=.work/quote-1; mkdir -p $out; export MODEL=$NET NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=2800"
[ "$(python3 -c "import json,base64,hashlib,sys;print(hashlib.sha256(base64.b64decode(json.load(open(sys.argv[1]+'/scorer-model.json'))['data'])).hexdigest()[:16])" "$NET")" = dd45d5e90defcce2 ] || { echo "NET is not network G"; exit 1; }
case $1 in ace-*) want=$d/stamp-ace.json;; *) want=$d/stamp.json;; esac
mine=$(python3 -c "import sys;sys.path.insert(0,'world');import tick as T;print(T.dump(T.stamp(False)))"); [ "$mine" = "$(cat $want)" ] || { echo "this machine would play with something else: $mine, not $(cat $want). Merge claude/nice-goodall-fnxilz; bout.ts, plan.ts, search.ts, tactics.ts, tactics.json, forte.json and world/nets.json must be the same"; exit 1; }
pgrep -f "quote-live.sh $1\$" > /dev/null || [ "$1" = casa ] || (./world/quote-live.sh "$1" > /dev/null 2>&1 &) # the ladder moves while it is played
timeout 7000 python3 world/tick.py event play $d/part-$1.jsonl $out/$1.jsonl || { [ $? = 124 ] && echo "two hours: run it again" && exit 0; exit 1; }
[ "$(grep -c '"id"' $out/$1.jsonl)" = "$(grep -c . $d/part-$1.jsonl)" ] && ! grep -q '"error"' $out/$1.jsonl && cp $out/$1.jsonl $d/ris-$1.jsonl && echo "all $(grep -c . $d/part-$1.jsonl) matches: commit and push $d/ris-$1.jsonl"
