#!/bin/bash
# arc_fondo.sh WORK [workers = 4]: the lost matches of Spritz's training arc (ARC.md) looked at with hindsight.ts from the bottom of the list upwards,
# while the arc's own chat goes from the top down. One file a match in WORK/looks/ID.jsonl, with hindsight.ts's own options: nothing here changes what it finds.
# Needs NET (the network the arc was played with). Stopped and started again it goes on: a match with its file is not done twice, one cut short is done again.
# WORK/skip.txt: ids not to do (the other chat has them), read before every match. WORK/STOP: no new match is begun.
set -e
here=$(cd "$(dirname "$0")" && pwd); W=$(mkdir -p "$1" && cd "$1" && pwd); n=${2:-4}; mkdir -p "$W/looks" "$W/log" "$W/mine"; rm -rf "$W/mine"/*
python3 "$here/spritz.py" jobs "$here/arc/plan.json" > "$W/jobs.jsonl"
python3 - "$here/arc/games.jsonl" > "$W/lost.txt" <<'E'
import json, sys
print("\n".join(sorted((g["id"] for g in map(json.loads, open(sys.argv[1])) if g["won"] == 1), reverse=True)))
E
work() {
  while [ ! -e "$W/STOP" ]; do
    id=""; for x in $(cat "$W/lost.txt"); do
      [ -s "$W/looks/$x.jsonl" ] && continue; grep -qx "$x" "$W/skip.txt" 2>/dev/null && continue
      mkdir "$W/mine/$x" 2>/dev/null && { id=$x; break; }
    done
    [ -z "$id" ] && break
    rm -rf "$W/looks/$id.part" "$W/looks/$id.part.claims"
    if TIMES=1 ONLY=$id "$here/run.sh" hindsight.ts "$W/jobs.jsonl" "$here/arc/games.jsonl" "$W/looks/$id.part" > "$W/log/$id.txt" 2>&1 && [ -s "$W/looks/$id.part" ]; then mv "$W/looks/$id.part" "$W/looks/$id.jsonl"; else echo "$id failed" >> "$W/failed.txt"; fi
    rm -rf "$W/looks/$id.part.claims"
  done
}
for k in $(seq "$n"); do work & sleep 2; done; wait; echo "done: $(ls "$W/looks" | grep -c 'jsonl$') matches looked at"
