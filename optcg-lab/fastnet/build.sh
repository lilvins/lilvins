#!/bin/sh
# Builds fastnet.node (to play) and train.so (to train); needs gcc 11 or later. Without it, or on a processor without AMX, net.ts uses ONNX Runtime.
cd "$(dirname "$0")" || exit 1
F="-O3 -std=gnu11 -mavx512f -mavx512bw -mavx512vl -mavx512dq -mavx512bf16 -mamx-tile -mamx-bf16 -mfma -fno-math-errno -shared -fPIC"
gcc $F -I"$(dirname "$(dirname "$(readlink -f "$(command -v node)")")")/include/node" -o .new fastnet.c -lm && mv .new fastnet.node && gcc $F -o .new train.c -lm && mv .new train.so  # moved into place, so that programs using the old one are not disturbed
