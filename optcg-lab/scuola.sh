#!/bin/bash
# scuola.sh LEADER: trains a copy of network G on one deck only, by playing, then chooses among its iterations 40, 80 and 120 and sieves the chosen one (SCUOLA.md). On the four processors of one machine, alone. NET: folder of network G. NETD: folder of network D. Everything goes in .work/scuola/LEADER/.
# The same command goes on from where it was; it stops by itself a little before two hours. It ends with "finished" and writes misure/scuola/LEADER.txt.
set -e; L=$1; here=$(cd "$(dirname "$0")" && pwd); cd "$here"; out=$here/.work/scuola/$L; mkdir -p "$out"; last=$((SECONDS + ${MAX:-7000})); left() { local t=$((last - SECONDS)); [ $t -gt 5 ] && echo $t || echo 5; }
sum() { python3 -c "import json,base64,hashlib,sys;print(hashlib.sha256(base64.b64decode(json.load(open(sys.argv[1]+'/scorer-model.json'))['data'])).hexdigest()[:16])" "$1"; }
[ "$(sum "$NET")" = dd45d5e90defcce2 ] || { echo "NET is not network G"; exit 1; }; [ "$(sum "$NETD")" = 4e0278e401b7e8cd ] || { echo "NETD is not network D"; exit 1; }
# The lists: of each deck in liste.json the exam list is drawn 45 times in 100, the other recent ones 35, the older tournament lists of field.json 20.
python3 - "$L" "$out" <<'P'
import json,os,sys
L,out=sys.argv[1:]; f=json.load(open('field.json')); x=json.load(open('misure/scuola/liste.json')); own=f'misure/scuola/liste-{L}.json'; x.update(json.load(open(own)) if os.path.exists(own) else {}); train,trial=dict(f),dict(f)
for l,d in x.items():
    if l=='about': continue
    e,r,o=d['exam']['cards'],[y['cards'] for y in d['recent']],[c for _,c in f.get(l,[]) if c!=d['exam']['cards']]; old=[c for c in o if c not in r]; g=[([e],45),(r,35),(old,20)]; train[l]=[[w/len(c),y] for c,w in g for y in c]
json.dump(train,open(out+'/field.json','w')); json.dump([{'leader':L,'cards':x[L]['exam']['cards']}],open(out+'/heroes.json','w'))
P
ALL=OP17-039:4,OP09-042:4,OP18-021:4,ST10-002:3,OP18-060:2,EB05-010:2,OP15-058:2,OP13-001:2,ST30-001:2,ST38-001:2,OP18-079:1,OP14-001:1,OP05-098:1,OP09-081:1; FOES=$(tr , '\n' <<< "$ALL" | grep -v "^$L:" | paste -sd,); N=${N:-120}; NODE_OPTIONS="${NODE_OPTIONS:-} --max-old-space-size=${HEAP:-2500}"; export FOES NODE_OPTIONS FIELD_FILE=$out/field.json
if [ ! -f "$out/rete/iter-$(printf %04d $N)/scorer-model.json" ]; then
  MODEL=$NET timeout "$(left)" python3 ppo.py "$out/rete" init="$NET" iterations=$N decisions=${DEC:-65536} minibatch=2048 workers=${W:-4} par=24 lr=6e-5 lr_final=2e-5 kl=0.04 lam=0.5 turnlam=0.95 entropy=0.01 entropy_final=0.004 slow=0.1 pull=0.1 save=${SAVE:-20} league=0.7 greedy=1 rules=0 frozen="$NET,$NETD" field=1 twist=0 \
    hero="$L" foes="$FOES" combo=0 habit=0.1 seed="scuola-$L" >> "$out/rete.txt" 2>&1 || true
  echo "$(date -u +%H:%M) $(tail -1 "$out/rete/log.txt" | cut -c1-60)"; [ -f "$out/rete/iter-$(printf %04d $N)/scorer-model.json" ] || { echo "to be continued: same command"; exit 0; }; fi
pairs() { for n in 0 1 2 3; do (PILOT=net SHARD=$n/4 timeout "$(left)" ./run.sh pair.ts "$1" "$NET" "$out/heroes.json" $2 "$3" "$out/$4-$n.jsonl" >> "$out/pair.txt" 2>&1 || true) & done; wait; [ "$(cat "$out/$4"-?.jsonl | wc -l)" -ge "$2" ]; }
for k in ${K:-0040 0080 0120}; do cp -n "$NET/hands.json" "$out/rete/iter-$k/"; pairs "$out/rete/iter-$k" ${G1:-1200} "scuola-scelta-$L" "scelta-$k" || { echo "choice, iteration $k: to be continued, same command"; exit 0; }; done
best=$(for k in ${K:-0040 0080 0120}; do echo "$(python3 pair.py "$out/scelta-$k"-?.jsonl | head -1 | grep -o 'difference [^ ]*' | cut -d' ' -f2) $k"; done | sort -g | tail -1 | cut -d' ' -f2)
pairs "$out/rete/iter-$best" ${G2:-3000} "scuola-setaccio-$L" setaccio || { echo "sieve: to be continued, same command"; exit 0; }
{ echo "$L, rete al giro $best, somma $(sum "$out/rete/iter-$best")"; for k in ${K:-0040 0080 0120}; do echo "scelta, giro $k: $(python3 pair.py "$out/scelta-$k"-?.jsonl | head -1)"; done; echo "setaccio: $(python3 pair.py "$out"/setaccio-?.jsonl | head -1)"; python3 dove.py "$out"/setaccio-?.jsonl; } | tee "misure/scuola/$L.txt"; echo finished
