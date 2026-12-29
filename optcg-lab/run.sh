#!/bin/bash
# run.sh script.ts [args]: runs a lab script inside the open-optcg checkout made by setup.sh, where its packages resolve.
# Files are compared by content: by date, a fresh copy of the lab once ran old files without a word.
set -e
here=$(cd "$(dirname "$0")" && pwd); W=${LAB_WORK:-$here/.work}
export LAB_HOME=$here OPEN_OPTCG=$W/open-optcg LAB_NODE_MODULES=$W/modules MODEL=${MODEL:-$W/model} CONTROL=${CONTROL:-$here/../optcg-engine/target/release/optcg-engine} TWIN=${TWIN:-$here/control/target/release/optcg-control}
mkdir -p "$OPEN_OPTCG/tools/lab/page"; (flock 9; put() { for f in "${@:2}"; do cmp -s "$f" "$1/${f##*/}" || cp "$f" "$1/"; done; }; put "$OPEN_OPTCG/tools/lab" "$here"/*.ts "$here"/types.json; put "$OPEN_OPTCG/tools/lab/page" "$here"/page/*) 9> "$OPEN_OPTCG/tools/lab/.lock"
s=$1; shift; cd "$OPEN_OPTCG"; exec node --import tsx "tools/lab/$s" "$@"
