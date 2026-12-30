#!/bin/sh
# wasm.sh OUT.wasm: builds the network for the browser. Needs zig (pip install ziglang; ZIG says how to call it).
cd "$(dirname "$0")" && ${ZIG:-python3 -m ziglang} cc -target wasm32-wasi -mexec-model=reactor -O3 -msimd128 -Wl,--strip-all -o "$1" wasm.c -lm
