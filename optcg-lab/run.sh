#!/bin/bash
# run.sh script.ts [args]: runs a lab script inside the open-optcg checkout made by setup.sh, where its packages resolve.
set -e
here=$(cd "$(dirname "$0")" && pwd); W=${LAB_WORK:-$here/.work}
export LAB_HOME=$here OPEN_OPTCG=$W/open-optcg LAB_NODE_MODULES=$W/modules MODEL=${MODEL:-$W/model} CONTROL=${CONTROL:-$here/../optcg-engine/target/release/optcg-engine} TWIN=${TWIN:-$here/control/target/release/optcg-control}
mkdir -p "$OPEN_OPTCG/tools/lab/page"; (flock 9; cp -u "$here"/*.ts "$here"/types.json "$OPEN_OPTCG/tools/lab/"; cp -u "$here"/page/* "$OPEN_OPTCG/tools/lab/page/") 9> "$OPEN_OPTCG/tools/lab/.lock"
s=$1; shift; cd "$OPEN_OPTCG"; exec node --import tsx "tools/lab/$s" "$@"
