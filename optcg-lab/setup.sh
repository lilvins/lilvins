#!/bin/bash
# setup.sh [dir]: open-optcg at the commit we work on, with our rule fixes, its network as ONNX, and our Rust control.
# Needs git, node 22+, cargo, python3 with numpy and onnx. Default dir: .work next to this file (not in git).
set -e
here=$(cd "$(dirname "$0")" && pwd); W=${1:-$here/.work}; mkdir -p "$W/model" "$W/modules"
[ -d "$W/open-optcg" ] || git clone -q https://github.com/daavoo/open-optcg "$W/open-optcg"
cd "$W/open-optcg"; git checkout -q 7fc200168f11fa0337e849e0ae3fa7ca7d5193a7; git checkout -q -- packages test; rm -f test/lab-rules.test.ts; git apply "$here/patches/rules.patch"
npx -y pnpm@11.1.3 install --frozen-lockfile
npm install --silent --ignore-scripts --prefix "$W/modules" onnxruntime-node@1.31.1
[ -s "$W/model/scorer-model.json" ] || curl -sSfL -o "$W/model/scorer-model.json" https://github.com/daavoo/open-optcg/releases/download/model-v71-ppo/scorer-model.json
python3 "$here/export_onnx.py" "$W/model/scorer-model.json" "$W/model/net.onnx" '[16,17]'
cargo build --release --manifest-path "$here/../optcg-engine/Cargo.toml"
