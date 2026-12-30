#!/bin/sh
# The second trial of bacheca/deckbuilder.md: whole decks for the same ten Leaders. State in runs/interi, copied to world/ten/interi when saved. Goes on from where it was. whole-ten.sh KIT/net
cd "$(dirname "$0")/.." || exit 1; S=runs/interi
for l in OP06-021 OP07-001 P-076 OP05-041 OP08-098 OP09-022 EB01-001 OP11-022 OP12-081 OP17-020; do
  b=; [ -f $S/base/$l.json ] && b="--base $S/base/$l.json"; python3 whole.py work $S/state --net "$1" --leader $l $b --seed interi --out $S/out || exit 1
done
python3 whole.py show $S/state
