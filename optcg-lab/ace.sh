#!/bin/bash
# ace.sh OUT_DIR [ITERATIONS]: trains a copy of network G on one deck, Luffy & Ace (ST30-001), by playing (ACE.md). NET: G. FOES_NET: the still networks it plays against, comma separated. FIELD_FILE: field.json with the deck's lists of today. The same command goes on from where it was.
set -e; cd "$(dirname "$0")"; out=$1 n=${2:-120}
MODEL=$NET exec python3 ppo.py "$out" init="$NET" iterations="$n" decisions=65536 minibatch=2048 workers=4 par=24 lr=6e-5 lr_final=2e-5 kl=0.04 lam=0.5 turnlam=0.95 entropy=0.01 entropy_final=0.004 slow=0.1 pull=0.1 save=20 league=0.7 greedy=1 rules=0 frozen="$FOES_NET" field=1 twist=0 \
  hero=ST30-001 foes=OP09-042:3,OP17-039:3,OP18-021:3,ST10-002:2,OP15-058:1,OP18-060:1,OP13-001:1,OP14-001:1,EB05-010:1,OP18-079:1,OP05-098:1,ST38-001:1,OP09-081:1 combo="${COMBO:-0.35}" habit=0.1 seed="${SEED:-ace}"
