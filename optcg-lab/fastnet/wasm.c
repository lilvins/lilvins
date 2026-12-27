// The same network for the browser: built by wasm.sh, driven by wasm.js. One network, one thread; a page starts several workers.
#define PLAIN
#define ROWS 2 // rows of a matrix product worked on together: 128-bit processors have 16 registers
#include "core.h"
static struct Room rm; static Net *net;
__attribute__((export_name("take"))) void *take(size_t n) { return aligned_alloc(64, (n + 127) / 64 * 64); }
__attribute__((export_name("give"))) void give(void *p) { free(p); }
__attribute__((export_name("load"))) int load(float *w, const int32_t *shape, const int32_t *at) { net = build(w, shape, at); if (!net) return 0; net->rm = &rm; return 1; }
__attribute__((export_name("score"))) void score(int B, const float *glob, const int32_t *nc, const int32_t *ci, const float *cn, const int32_t *no, const int32_t *oi, const float *on, float *logits, float *value, float *feat) { net->feat = feat; forward(net, B, glob, nc, ci, cn, no, oi, on, logits, value); }
