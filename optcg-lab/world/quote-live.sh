#!/bin/bash
# quote-live.sh NAME: while quote.sh NAME plays, every five minutes puts the matches already over on this branch (world/evento/quote-1/ris-NAME.jsonl), for the ladder that moves while it is played. Commits and pushes that file only, never forces, and stops when the part is complete. In the background.
lab=$(cd "$(dirname "$0")/.." && pwd); cd "$lab"; f=world/evento/quote-1/ris-$1.jsonl; from=.work/quote-1/$1.jsonl; all=$(grep -c . world/evento/quote-1/part-$1.jsonl); b=$(git branch --show-current); end=$((SECONDS + 7000))
while [ $SECONDS -lt $end ]; do
  if [ -f "$from" ] && ! cmp -s "$from" "$f"; then grep '}$' "$from" > "$f"; git add "$f" && git commit -qm "Ranked round, part $1: matches over so far" -- "$f"; fi
  git push -q origin "$b" 2>/dev/null || { git fetch -q origin "$b" && git merge -q --no-edit FETCH_HEAD && git push -q origin "$b"; }
  [ -f "$f" ] && [ "$(grep -c '"id"' "$f")" = "$all" ] && [ "$(git rev-parse HEAD)" = "$(git rev-parse "origin/$b")" ] && break; sleep 300
done
