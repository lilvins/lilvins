// The network for Node: see core.h.
#include "core.h"
#include <node_api.h>
// ---- node
#define ARG(k) size_t argc = k; napi_value a[k]; napi_get_cb_info(env, info, &argc, a, 0, 0)
static void *data(napi_env env, napi_value v, size_t *len) { void *p = 0; size_t l; napi_typedarray_type t; napi_value b; size_t o; napi_get_typedarray_info(env, v, &t, &l, &p, &b, &o); if (len) *len = l; return p; }
/** supported(): can this processor run it? */
static napi_value supported(napi_env env, napi_callback_info info) { (void)info; napi_value r; napi_get_boolean(env, able(), &r); return r; }
/** load(weights Float32Array, shapes Int32Array [G, CN, ON, cards, layers, heads], offsets Int32Array) */
static napi_value load(napi_env env, napi_callback_info info) {
  ARG(3); size_t len; const float *src = data(env, a[0], &len); float *w = aligned_alloc(64, (len * 4 + 63) / 64 * 64); memcpy(w, src, len * 4);
  Net *n = build(w, data(env, a[1], 0), data(env, a[2], 0)); if (!n) { napi_throw_error(env, 0, "fastnet: heads must be 32 wide"); return 0; }
  static struct Room one; n->rm = &one; n->own = w; napi_value r; napi_create_external(env, n, 0, 0, &r); return r;
}
/** drop(net): gives the memory back */
static napi_value drop(napi_env env, napi_callback_info info) { ARG(1); Net *n; napi_get_value_external(env, a[0], (void **)&n); scrap(n); return 0; }
/** run(net, glob, nc, ci, cn, no, oi, on, logits, value, [256 numbers for each position]) */
static napi_value run(napi_env env, napi_callback_info info) {
  ARG(11); Net *n; size_t B; napi_get_value_external(env, a[0], (void **)&n); n->feat = argc > 10 ? data(env, a[10], 0) : 0; const int32_t *nc = data(env, a[2], &B);
  forward(n, B, data(env, a[1], 0), nc, data(env, a[3], 0), data(env, a[4], 0), data(env, a[5], 0), data(env, a[6], 0), data(env, a[7], 0), data(env, a[8], 0), data(env, a[9], 0)); return 0;
}
static napi_value init(napi_env env, napi_value x) {
  napi_property_descriptor p[] = {{"drop", 0, drop, 0, 0, 0, napi_default, 0}, {"supported", 0, supported, 0, 0, 0, napi_default, 0}, {"load", 0, load, 0, 0, 0, napi_default, 0}, {"run", 0, run, 0, 0, 0, napi_default, 0}}; napi_define_properties(env, x, 4, p); return x;
}
NAPI_MODULE(fastnet, init)
