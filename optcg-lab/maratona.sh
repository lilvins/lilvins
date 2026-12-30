#!/bin/bash
# maratona.sh STEP [VARIANT]: the study of the marathon and the training on its matches, one step at a time (DOPO-MARATONA.md). Every step starts from scratch, or goes on from where it stopped (judge).
# NET: the folder of W (scorer-model.json, hands.json; SITO.md says how to get them). DATA (default ~/dati): rows, verdicts, networks; nothing of it goes in the repo.
#   scan      every match played again, the rows for the training (4 processes, 5 minutes)
#   test      rule 1 on 200 changed choices
#   judge     every changed choice on new deals (4 processes, two hours)
#   study     the counts of misure/maratona.md
#   lessons   45 minutes of lessons.ts, for variant C
#   train V   variant A, B or C -> DATA/V/best
#   follow    how often each network trained so far plays the planner's move where the judge confirms it
#   sieve V   600 games against W
#   dev V     2,400 games against W
set -e
here=$(cd "$(dirname "$0")" && pwd); D=${DATA:-$HOME/dati}; : "${NET:?the folder of W}"; export NET MODEL=$NET; mkdir -p "$D"
dirs=$(python3 -c "import glob, json; print(json.dumps(sorted(glob.glob('$here/world/evento/b[0-9]*'))))")
many() { for i in 0 1 2 3; do "$here/run.sh" maratona.ts "{\"mode\":\"$1\",\"out\":\"$D/$1\",\"dirs\":$dirs,\"shard\":\"$i/4\"}" > "$D/$1-$i.txt" 2> "$D/$1-$i.log" & done; wait; cat "$D/$1"-?.txt; }
case $1 in
  scan|judge) many "$1";;
  test) "$here/run.sh" maratona.ts "{\"mode\":\"test\",\"out\":\"$D/test\",\"dirs\":$dirs,\"shard\":\"7/30\",\"want\":200,\"share\":0.2,\"par\":4}";;
  study) python3 "$here/maratona_studio.py" "$D/scan" "$D/judge" "$D/studio.json";;
  lessons) "$here/run.sh" lessons.ts "{\"out\":\"$D/lezioni\",\"net\":\"$NET\",\"cpu\":2700,\"seed\":\"maratona-c\"}";;
  train) python3 "$here/maratona.py" "$D/$2" variant="$2" rows="$D/scan" judge="$D/judge" lessons="$D/lezioni" threads="${THREADS:-2}";;
  follow) python3 "$here/maratona.py" "$D/segue" score="$NET$(for v in A B C; do [ -d "$D/$v/best" ] && printf ",%s" "$D/$v/best"; done)" rows="$D/scan" judge="$D/judge";;
  sieve) JOBS=4 python3 "$here/gate.py" dev "$D/$2/best" "$NET" 600 setaccio-m | tee "$D/sieve-$2.txt";;
  dev) JOBS=4 python3 "$here/gate.py" dev "$D/$2/best" "$NET" 2400 sviluppo-m | tee "$D/dev-$2.txt";;
  *) sed -n '2,13p' "$0";;
esac
