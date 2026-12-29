#!/bin/sh
# (state in runs/ten, copied to world/ten when saved)
# The trial written in bacheca/deckbuilder.md: ten Leaders, one confirmation each; what is kept is measured again. Stops and goes on from where it was. ten.sh KIT/net
cd "$(dirname "$0")/.." || exit 1; S=runs/ten
for l in OP06-021 OP08-098 OP11-022 OP07-001 OP09-022 OP12-081 P-076 EB01-001 OP17-020 OP05-041; do
  while [ "$(python3 -c "import json,os;f='$S/$l.json';print(len(json.load(open(f))['done']) if os.path.exists(f) else 0)")" = 0 ]; do python3 brew.py work $S --net "$1" --leader $l --minutes 5 --once --sessions 5 --games 1200 --seed dieci --out $S/out || exit 1; done
  if python3 -c "import json,sys;s=json.load(open('$S/$l.json'));m=s.get('measure');sys.exit(not(s['list']!=s['start'] and (not m or len(m['y'])<m['pairs'])))"; then python3 brew.py measure $S --net "$1" --leader $l --minutes 30 || exit 1; fi
done
python3 brew.py show $S
