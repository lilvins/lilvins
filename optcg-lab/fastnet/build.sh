#!/bin/sh
# Builds fastnet.node (to play) and train.so (to train), and fastint8.node (to play, for processors with AVX-512 but no AMX); needs gcc 11 or later. Without them net.ts uses ONNX Runtime.
cd "$(dirname "$0")" || exit 1
F="-O3 -std=gnu11 -mavx512f -mavx512bw -mavx512vl -mavx512dq -mavx512bf16 -mamx-tile -mamx-bf16 -mfma -fno-math-errno -shared -fPIC"
gcc $F -I"$(dirname "$(dirname "$(readlink -f "$(command -v node)")")")/include/node" -o .new fastnet.c -lm && mv .new fastnet.node && gcc $F -o .new train.c -lm && mv .new train.so  # moved into place, so that programs using the old one are not disturbed
P="-O3 -std=gnu11 -DINT8 -fno-strict-aliasing -mavx512f -mavx512bw -mavx512vl -mavx512dq -mavx512vnni -mfma -fno-math-errno -shared -fPIC"
gcc $P -I"$(dirname "$(dirname "$(readlink -f "$(command -v node)")")")/include/node" -o .new fastnet.c -lm && mv .new fastint8.node
