#!/bin/bash
# maratona.sh STEP [VARIANT]: the study of the marathon and the training on its matches, one step at a time (DOPO-MARATONA.md). Every step starts from scratch, or goes on from where it stopped (judge).
# NET: the folder of W (scorer-model.json, hands.json; SITO.md says how to get them). DATA (default ~/dati): rows, verdicts, networks; nothing of it goes in the repo.
#   scan      every match played again, the rows for the training (4 processes, 5 minutes)
#   test      rule 1 on 200 changed choices
#   judge     every changed choice on new deals (4 processes, two hours)
#   judged    instead of judge: the verdicts of 30 December from misure/maratona-giudizio.jsonl.gz (they go with the rows scanned at 8200f20, rules dc7f66)
#   study     the counts of misure/maratona.md
#   lessons   45 minutes of lessons.ts, for variant C
#   train V   variant A, B, C (first attempt), E, F, G (second) -> DATA/V/best. As they were trained on 30 December: rows scanned with the marathon's rules (dc7f66: this branch at 8200f20), seed 1, mulligan rows among those that hold
#   H         third attempt: three more runs of G with other seeds, 400 steps each, and the average of the four -> DATA/H/best
#   follow    how often each network trained so far plays the planner's move where the judge confirms it
#   sieve V   600 games against W
#   dev V     2,400 games against W
#   piani N   N matches (600 if left out) with the plans of the matchups on both sides (piani-partite.ts), their rows, and the verdicts on their changed choices, opening hands on 24 deals -> DATA/piani. Goes on from where it stopped
#   train V   with the plans, as STATO.md says: P (plans only), SP (study and plans), SPD (and defence drawn twice as often) -> DATA/V/best. Not before the plans are confirmed
#   second    152 matches judged again on eight deals, and what a second look would be worth to the planner
set -e
here=$(cd "$(dirname "$0")" && pwd); D=${DATA:-$HOME/dati}; : "${NET:?the folder of W}"; export NET MODEL=$NET; mkdir -p "$D"
dirs=$(python3 -c "import glob, json; print(json.dumps(sorted(glob.glob('$here/world/evento/b[0-9]*'))))")
many() { for i in 0 1 2 3; do "$here/run.sh" maratona.ts "{\"mode\":\"$1\",\"out\":\"$D/$1\",\"dirs\":$dirs,\"shard\":\"$i/4\"}" > "$D/$1-$i.txt" 2> "$D/$1-$i.log" & done; wait; cat "$D/$1"-?.txt; }
case $1 in
  scan|judge) many "$1";;
  judged) mkdir -p "$D/judge"; rm -f "$D/judge"/judge-*.jsonl; gzip -dc "$here/misure/maratona-giudizio.jsonl.gz" > "$D/judge/judge-0.jsonl"; wc -l < "$D/judge/judge-0.jsonl";;
  test) "$here/run.sh" maratona.ts "{\"mode\":\"test\",\"out\":\"$D/test\",\"dirs\":$dirs,\"shard\":\"7/30\",\"want\":200,\"share\":0.2,\"par\":4}";;
  study) python3 "$here/maratona_studio.py" "$D/scan" "$D/judge" "$D/studio.json";;
  lessons) "$here/run.sh" lessons.ts "{\"out\":\"$D/lezioni\",\"net\":\"$NET\",\"cpu\":2700,\"seed\":\"maratona-c\"}";;
  piani) P="$D/piani"; mkdir -p "$P"; [ -f "$P/seed.txt" ] || echo "piani-$(od -An -N8 -tx1 /dev/urandom | tr -d ' \n')" > "$P/seed.txt"
    was=$(cat "$P"/giocate-?.jsonl 2>/dev/null | wc -l)
    for i in 0 1 2 3; do "$here/run.sh" piani-partite.ts "{\"out\":\"$P\",\"games\":${2:-600},\"seed\":\"$(cat "$P/seed.txt")\",\"shard\":\"$i/4\"}" > "$P/play-$i.txt" 2> "$P/play-$i.log" & done; wait; cat "$P"/play-?.txt
    [ "$was" = "$(cat "$P"/giocate-?.jsonl | wc -l)" ] || rm -rf "$P/judge"  # new matches change the numbers of all: the verdicts start again
    rm -rf "$P/scan"; for m in scan judge; do for i in 0 1 2 3; do "$here/run.sh" maratona.ts "{\"mode\":\"$m\",\"out\":\"$P/$m\",\"dirs\":[\"$P\"],\"shard\":\"$i/4\",\"open\":24}" > "$P/$m-$i.txt" 2> "$P/$m-$i.log" & done; wait; cat "$P/$m"-?.txt; done
    python3 "$here/maratona.py" "$P/conti" variant=B rows="$D/scan" judge="$D/judge" plans="$P" hands=tell least=0.05;;
  train) big="least=0.05 by_gain=1 teach_share=0.125 stop=worth steps=1000"
    case $2 in P|SP|SPD) python3 "$here/maratona.py" "$D/$2" variant=B rows="$D/scan" judge="$D/judge" plans="$D/piani" threads="${THREADS:-2}" only98=1 $big hands="${HANDS:-0}" study=$([ "$2" = P ] && echo 0 || echo 1) defence=$([ "$2" = SPD ] && echo 2 || echo 1); exit;; esac
    case $2 in A|B|C) v=$2; o="";; E) v=B; o="only98=1";; F) v=B; o="$big";; G) v=B; o="only98=1 $big";; *) echo "no variant $2"; exit 1;; esac
    python3 "$here/maratona.py" "$D/$2" variant="$v" rows="$D/scan" judge="$D/judge" lessons="$D/lezioni" threads="${THREADS:-2}" mulligan=1 $o;;
  H) for sd in 2 3 4; do python3 "$here/maratona.py" "$D/G$sd" variant=B rows="$D/scan" judge="$D/judge" threads="${THREADS:-4}" only98=1 least=0.05 by_gain=1 teach_share=0.125 stop=worth steps=400 patience=99 seed=$sd mulligan=1; done
    mkdir -p "$D/H/best"; python3 "$here/average.py" "$D/H/best" "$D/G/at/00400" "$D/G2/at/00400" "$D/G3/at/00400" "$D/G4/at/00400"; cp "$NET/hands.json" "$D/H/best/";;
  second) for r in 0 16 32 48; do "$here/run.sh" maratona.ts "{\"mode\":\"judge\",\"out\":\"$D/judge8\",\"dirs\":$dirs,\"shard\":\"$r/64\",\"deals\":8,\"raw\":1}" > "$D/judge8-$r.txt" 2> "$D/judge8-$r.log" & done; wait
    python3 "$here/maratona_secondo.py" "$D/scan" "$D/judge8";;
  follow) python3 "$here/maratona.py" "$D/segue" score="$NET$(for v in A B C E F G H; do [ -d "$D/$v/best" ] && printf ",%s" "$D/$v/best"; done)" rows="$D/scan" judge="$D/judge";;
  sieve) JOBS=4 python3 "$here/gate.py" dev "$D/$2/best" "$NET" 600 setaccio-m | tee "$D/sieve-$2.txt";;
  dev) JOBS=4 python3 "$here/gate.py" dev "$D/$2/best" "$NET" 2400 sviluppo-m | tee "$D/dev-$2.txt";;
  *) sed -n '2,18p' "$0";;
esac
