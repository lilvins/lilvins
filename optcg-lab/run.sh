#!/bin/bash
# run.sh script.ts [args]: runs a lab script inside the open-optcg checkout made by setup.sh, where its packages resolve.
set -e
here=$(cd "$(dirname "$0")" && pwd); W=${LAB_WORK:-$here/.work}
export OPEN_OPTCG=$W/open-optcg LAB_NODE_MODULES=$W/modules MODEL=$W/model CONTROL=${CONTROL:-$here/../optcg-engine/target/release/optcg-engine}
mkdir -p "$OPEN_OPTCG/tools/lab"; cp -u "$here"/*.ts "$OPEN_OPTCG/tools/lab/"
s=$1; shift; cd "$OPEN_OPTCG"; exec node --import tsx "tools/lab/$s" "$@"
