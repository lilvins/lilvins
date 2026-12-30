#!/bin/bash
# arc_fondo_consegna.sh WORK: the matches arc_fondo.sh has finished, one line each as hindsight.ts wrote them, in arc/studio/looks.jsonl for the arc's chat to take.
set -e
here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$here/arc/studio"; cat $(ls "$1"/looks/*.jsonl | sort) > "$here/arc/studio/looks.jsonl"; wc -l < "$here/arc/studio/looks.jsonl"
