// open-optcg's CompactScorer on one core with AMX and AVX-512 (Intel Sapphire Rapids or later). About seven times faster than ONNX Runtime.
// Tokens of all the decisions of a batch lie one after the other, without padding; only attention works decision by decision.
// Matrices are bfloat16, everything else is float32. net.ts falls back to ONNX where the processor lacks AMX.
#ifndef PLAIN
#define _GNU_SOURCE
#include <immintrin.h>
#include <sys/syscall.h>
#include <unistd.h>
#endif
#include <math.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#define D 256
#ifndef PLAIN
#define V __m512
#endif
typedef struct { int in, out; float *w, *b; uint16_t *p; float *s; } Lin; // w: in x out; p: the same packed for AMX; s: only int8.h
typedef struct { Lin adaln, qkv, out, ffa, ffb; const float *n1w, *n1b, *n2w, *n2b; } Block;
/** Working memory; networks that never run at the same time can share one. */
struct Room { float *buf[12]; size_t cap[12]; };
typedef struct {
  int G, CN, ON, cards, layers, heads; const float *card, *zone, *type, *kind, *nw, *nb;
  Lin ga, gb, ca, cb, oa, ob, ptr1, ptr2, ocard, scard, pool, pa, pb, pout, va, vb, vout; Block *l; float *feat; /* where to leave what the last layer says of each position; 0 = nowhere */
  float *own; struct Room *rm;
} Net;
static float *room(Net *n, int i, size_t len) {
  struct Room *r = n->rm; if (r->cap[i] < len) { free(r->buf[i]); r->cap[i] = len + len / 2; r->buf[i] = aligned_alloc(64, (r->cap[i] * 4 + 127) / 64 * 64); }
  return r->buf[i];
}
#ifdef PLAIN
#include "plain.h"
#elif defined INT8
#include "int8.h"
#else
// ---- matrices
static void pack(Lin *l) {
  if (l->in % 32 || l->out % 32) { l->p = 0; return; }
  l->p = aligned_alloc(64, (size_t)l->in * l->out * 2);
  for (int o = 0; o < l->out; o += 16) for (int k = 0; k < l->in; k += 32) for (int r = 0; r < 16; r++) {
    uint16_t *t = l->p + (size_t)o * l->in + k * 16 + r * 32; float a[32];
    for (int c = 0; c < 16; c++) { a[2 * c] = l->w[(size_t)(k + 2 * r) * l->out + o + c]; a[2 * c + 1] = l->w[(size_t)(k + 2 * r + 1) * l->out + o + c]; }
    _mm512_storeu_si512(t, (__m512i)_mm512_cvtne2ps_pbh(_mm512_loadu_ps(a + 16), _mm512_loadu_ps(a)));
  }
}
struct cfg { uint8_t palette, start, res[14]; uint16_t colsb[16]; uint8_t rows[16]; } __attribute__((packed, aligned(64)));
static void tiles(int r1, int r2) { // 0-3 results, 4-5 left rows, 6-7 weights
  struct cfg c; memset(&c, 0, sizeof c); c.palette = 1;
  for (int i = 0; i < 8; i++) { c.colsb[i] = 64; c.rows[i] = i > 5 ? 16 : i == 0 || i == 1 || i == 4 ? r1 : r2; }
  _tile_loadconfig(&c);
}
/** y (n x out) = x (n x in) * w + b, x given as float32; tmp holds x as bfloat16. */
static void apply(const Lin *l, const float *x, int n, float *y, uint16_t *tmp) {
  const int in = l->in, out = l->out;
  if (!l->p) { // small ones and those that read raw numbers, in float32
    for (int i = 0; i < n; i++) {
      float *o = y + (size_t)i * out; const float *a = x + (size_t)i * in; memcpy(o, l->b, out * 4);
      for (int k = 0; k < in; k++) { if (a[k] == 0) continue; const float *w = l->w + (size_t)k * out; V s = _mm512_set1_ps(a[k]); int c = 0; for (; c + 16 <= out; c += 16) _mm512_storeu_ps(o + c, _mm512_fmadd_ps(s, _mm512_loadu_ps(w + c), _mm512_loadu_ps(o + c))); for (; c < out; c++) o[c] += a[k] * w[c]; }
    }
    return;
  }
  for (size_t i = 0; i < (size_t)n * in; i += 32) _mm512_storeu_si512(tmp + i, (__m512i)_mm512_cvtne2ps_pbh(_mm512_loadu_ps(x + i + 16), _mm512_loadu_ps(x + i)));
  int had1 = -1, had2 = -1;
  for (int i = 0; i < n; i += 32) {
    int r1 = n - i < 16 ? n - i : 16, r2 = n - i - 16 < 0 ? 0 : n - i - 16 < 16 ? n - i - 16 : 16;
    if (r1 != had1 || r2 != had2) { tiles(r1, r2 ? r2 : 1); had1 = r1; had2 = r2; }
    for (int o = 0; o < out; o += 32) {
      const uint16_t *wa = l->p + (size_t)o * in, *wb = wa + 16 * (size_t)in, *a = tmp + (size_t)i * in; float *c = y + (size_t)i * out + o;
      _tile_zero(0); _tile_zero(1);
      if (r2) {
        _tile_zero(2); _tile_zero(3);
        for (int k = 0; k < in; k += 32) { _tile_loadd(4, a + k, in * 2); _tile_loadd(5, a + 16 * (size_t)in + k, in * 2); _tile_loadd(6, wa + k * 16, 64); _tile_loadd(7, wb + k * 16, 64); _tile_dpbf16ps(0, 4, 6); _tile_dpbf16ps(1, 4, 7); _tile_dpbf16ps(2, 5, 6); _tile_dpbf16ps(3, 5, 7); }
        _tile_stored(2, c + 16 * (size_t)out, out * 4); _tile_stored(3, c + 16 * (size_t)out + 16, out * 4);
      } else for (int k = 0; k < in; k += 32) { _tile_loadd(4, a + k, in * 2); _tile_loadd(6, wa + k * 16, 64); _tile_loadd(7, wb + k * 16, 64); _tile_dpbf16ps(0, 4, 6); _tile_dpbf16ps(1, 4, 7); }
      _tile_stored(0, c, out * 4); _tile_stored(1, c + 16, out * 4);
    }
  }
  for (int i = 0; i < n; i++) for (int c = 0; c < out; c += 16) { float *o = y + (size_t)i * out + c; _mm512_storeu_ps(o, _mm512_add_ps(_mm512_loadu_ps(o), _mm512_loadu_ps(l->b + c))); }
}
#endif
// ---- functions
static inline V vexp(V x) {
  x = _mm512_max_ps(x, _mm512_set1_ps(-87.f)); V k = _mm512_roundscale_ps(_mm512_mul_ps(x, _mm512_set1_ps(1.44269504f)), 0);
  V r = _mm512_fnmadd_ps(k, _mm512_set1_ps(0.693359375f), x); r = _mm512_fnmadd_ps(k, _mm512_set1_ps(-2.12194440e-4f), r);
  V p = _mm512_set1_ps(1.f / 720); p = _mm512_fmadd_ps(p, r, _mm512_set1_ps(1.f / 120)); p = _mm512_fmadd_ps(p, r, _mm512_set1_ps(1.f / 24)); p = _mm512_fmadd_ps(p, r, _mm512_set1_ps(1.f / 6)); p = _mm512_fmadd_ps(p, r, _mm512_set1_ps(.5f)); p = _mm512_fmadd_ps(p, r, _mm512_set1_ps(1)); p = _mm512_fmadd_ps(p, r, _mm512_set1_ps(1));
  return _mm512_scalef_ps(p, k);
}
#ifndef PLAIN
static float curve[4][32] __attribute__((aligned(64)));
/** gelu(x) = max(x, 0) - t(|x|) with t(u) = u * (1 - cdf(u)), read from 32 cubics on [0, 16/3): off by less than 1e-5. */
static void curves(void) {
  const double h = 1.0 / 6; const double x[4] = {0, 1.0 / 3, 2.0 / 3, 1};
  for (int i = 0; i < 32; i++) {
    double y[4]; for (int k = 0; k < 4; k++) { double u = (i + x[k]) * h; y[k] = .5 * u * erfc(u / sqrt(2)); }
    curve[0][i] = y[0]; curve[1][i] = -5.5 * y[0] + 9 * y[1] - 4.5 * y[2] + y[3]; curve[2][i] = 9 * y[0] - 22.5 * y[1] + 18 * y[2] - 4.5 * y[3]; curve[3][i] = -4.5 * y[0] + 13.5 * y[1] - 13.5 * y[2] + 4.5 * y[3];
  }
}
static void gelu(float *x, size_t n) {
  const V a0 = _mm512_load_ps(curve[0]), a1 = _mm512_load_ps(curve[0] + 16), b0 = _mm512_load_ps(curve[1]), b1 = _mm512_load_ps(curve[1] + 16), c0 = _mm512_load_ps(curve[2]), c1 = _mm512_load_ps(curve[2] + 16), d0 = _mm512_load_ps(curve[3]), d1 = _mm512_load_ps(curve[3] + 16), six = _mm512_set1_ps(6), end = _mm512_set1_ps(31.9999f), zero = _mm512_setzero_ps();
  for (size_t i = 0; i < n; i += 16) {
    V v = _mm512_loadu_ps(x + i), u = _mm512_min_ps(_mm512_mul_ps(_mm512_abs_ps(v), six), end); __m512i k = _mm512_cvttps_epi32(u); V f = _mm512_sub_ps(u, _mm512_cvtepi32_ps(k));
    V t = _mm512_fmadd_ps(_mm512_permutex2var_ps(d0, k, d1), f, _mm512_permutex2var_ps(c0, k, c1)); t = _mm512_fmadd_ps(t, f, _mm512_permutex2var_ps(b0, k, b1)); t = _mm512_fmadd_ps(t, f, _mm512_permutex2var_ps(a0, k, a1));
    _mm512_storeu_ps(x + i, _mm512_sub_ps(_mm512_max_ps(v, zero), t));
  }
}
#endif
static void norm(const float *x, const float *w, const float *b, const float *shift, const float *scale, float *y) {
  V s = _mm512_setzero_ps(), q = s; for (int i = 0; i < D; i += 16) s = _mm512_add_ps(s, _mm512_loadu_ps(x + i));
  V m = _mm512_set1_ps(_mm512_reduce_add_ps(s) / D); for (int i = 0; i < D; i += 16) { V d = _mm512_sub_ps(_mm512_loadu_ps(x + i), m); q = _mm512_fmadd_ps(d, d, q); }
  V r = _mm512_set1_ps(1 / sqrtf(_mm512_reduce_add_ps(q) / D + 1e-5f));
  for (int i = 0; i < D; i += 16) {
    V v = _mm512_fmadd_ps(_mm512_mul_ps(_mm512_sub_ps(_mm512_loadu_ps(x + i), m), r), _mm512_loadu_ps(w + i), _mm512_loadu_ps(b + i));
    if (shift) v = _mm512_add_ps(_mm512_fmadd_ps(v, _mm512_loadu_ps(scale + i), v), _mm512_loadu_ps(shift + i));
    _mm512_storeu_ps(y + i, v);
  }
}
static void mlp(Net *n, const Lin *a, const Lin *b, const float *x, int rows, float *y) { float *h = room(n, 0, (size_t)rows * a->out); uint16_t *t = (uint16_t *)room(n, 1, (size_t)rows * 1024); apply(a, x, rows, h, t); gelu(h, (size_t)rows * a->out); apply(b, h, rows, y, t); }
/** R rows of attention at a time, so that the processor always has independent sums to work on. */
static inline __attribute__((always_inline)) void rows(const int R, const float *qkv, const float *kt, int T, int P, int e, float *s, float *y) {
  const __mmask16 last = T % 16 ? (1 << T % 16) - 1 : 0xffff; const V f = _mm512_set1_ps(1 / sqrtf(32)), low = _mm512_set1_ps(-1e30f); V top[8], o0[8], o1[8]; float inv[8];
  for (int r = 0; r < R; r++) top[r] = low;
  for (int p = 0; p < P; p++) {
    V a[8]; for (int r = 0; r < R; r++) a[r] = _mm512_setzero_ps();
    for (int c = 0; c < 32; c++) { V k = _mm512_load_ps(kt + c * P * 16 + p * 16); for (int r = 0; r < R; r++) a[r] = _mm512_fmadd_ps(_mm512_set1_ps(qkv[r * 3 * D + c]), k, a[r]); }
    for (int r = 0; r < R; r++) { a[r] = _mm512_mul_ps(a[r], f); if (p == P - 1) a[r] = _mm512_mask_mov_ps(low, last, a[r]); _mm512_store_ps(s + (r * P + p) * 16, a[r]); top[r] = _mm512_max_ps(top[r], a[r]); }
  }
  for (int r = 0; r < R; r++) {
    V m = _mm512_set1_ps(_mm512_reduce_max_ps(top[r])), sum = _mm512_setzero_ps(); for (int p = 0; p < P; p++) { V a = vexp(_mm512_sub_ps(_mm512_load_ps(s + (r * P + p) * 16), m)); if (p == P - 1) a = _mm512_maskz_mov_ps(last, a); _mm512_store_ps(s + (r * P + p) * 16, a); sum = _mm512_add_ps(sum, a); }
    inv[r] = 1 / _mm512_reduce_add_ps(sum); o0[r] = o1[r] = _mm512_setzero_ps();
  }
  const float *val = kt + 32 * P * 16;
  for (int j = 0; j < T; j++) { V v0 = _mm512_load_ps(val + j * 32), v1 = _mm512_load_ps(val + j * 32 + 16); for (int r = 0; r < R; r++) { V a = _mm512_set1_ps(s[r * P * 16 + j]); o0[r] = _mm512_fmadd_ps(a, v0, o0[r]); o1[r] = _mm512_fmadd_ps(a, v1, o1[r]); } }
  for (int r = 0; r < R; r++) { V t = _mm512_set1_ps(inv[r]); _mm512_storeu_ps(y + r * D + e * 32, _mm512_mul_ps(o0[r], t)); _mm512_storeu_ps(y + r * D + e * 32 + 16, _mm512_mul_ps(o1[r], t)); }
}
static void attend(const float *qkv, int T, int H, float *y) { // one decision: qkv is T x 3D, heads are 32 wide
  const int P = (T + 15) / 16; float kt[32 * P * 16 + 32 * T] __attribute__((aligned(64))), s[8 * P * 16] __attribute__((aligned(64)));
  for (int e = 0; e < H; e++) {
    for (int j = 0; j < T; j++) { const float *k = qkv + (size_t)j * 3 * D + D + e * 32; for (int c = 0; c < 32; c++) kt[c * P * 16 + j] = k[c]; memcpy(kt + 32 * P * 16 + j * 32, k + D, 128); }
    int i = 0; const float *q = qkv + e * 32;
    for (; i + 8 <= T; i += 8) rows(8, q + (size_t)i * 3 * D, kt, T, P, e, s, y + (size_t)i * D);
    for (; i + 2 <= T; i += 2) rows(2, q + (size_t)i * 3 * D, kt, T, P, e, s, y + (size_t)i * D);
    for (; i < T; i++) rows(1, q + (size_t)i * 3 * D, kt, T, P, e, s, y + (size_t)i * D);
  }
}
static inline void addto(float *y, const float *x) { for (int i = 0; i < D; i += 16) _mm512_storeu_ps(y + i, _mm512_add_ps(_mm512_loadu_ps(y + i), _mm512_loadu_ps(x + i))); }
#ifndef PLAIN
static void half(const float *x, float *y, size_t n) { for (size_t i = 0; i < n; i += 16) { __mmask16 k = n - i < 16 ? (1 << (n - i)) - 1 : 0xffff; _mm512_mask_storeu_ps(y + i, k, _mm512_cvtph_ps(_mm512_cvtps_ph(_mm512_maskz_loadu_ps(k, x + i), 0))); } }
#endif
/** nc, no: cards and options of each decision. ci: card row and zone. oi: type, kind, two pointers to cards, two card rows. */
static void forward(Net *n, int B, const float *glob, const int32_t *nc, const int32_t *ci, const float *cn, const int32_t *no, const int32_t *oi, const float *on, float *logits, float *value) {
  int C = 0, K = 0; for (int b = 0; b < B; b++) { C += nc[b]; K += no[b]; }
  int N = B * 3 + C + K; const int un = n->cards - 1; uint16_t *t = (uint16_t *)room(n, 1, (size_t)N * 1024);
#define NAME(r) (n->card + (size_t)((r) < 0 ? un : (r)) * D)
  float *in = room(n, 2, (size_t)N * 64), *g = room(n, 3, (size_t)B * D), *c = room(n, 4, (size_t)(C + 1) * D), *o = room(n, 5, (size_t)K * D), *cond = room(n, 6, (size_t)B * 2 * D), *q = room(n, 7, (size_t)K * D), *r = room(n, 8, (size_t)(K > 2 * B ? K : 2 * B) * D);
  half(glob, in, (size_t)B * n->G); mlp(n, &n->ga, &n->gb, in, B, g);
  half(cn, in, (size_t)C * n->CN); mlp(n, &n->ca, &n->cb, in, C, c);
  half(on, in, (size_t)K * n->ON); mlp(n, &n->oa, &n->ob, in, K, o);
  float *po = room(n, 9, (size_t)2 * B * D); memset(po, 0, (size_t)2 * B * D * 4); memset(cond, 0, (size_t)B * 2 * D * 4); char *hasp = calloc(2 * B, 1);
  for (int b = 0, k = 0; b < B; b++) for (int e = nc[b]; e--; k++) {
    int z = ci[2 * k + 1] < 0 ? 0 : ci[2 * k + 1]; const float *w = NAME(ci[2 * k]); float *x = c + (size_t)k * D; addto(x, w); addto(x, n->zone + z * D);
    if (z == 0) addto(cond + (size_t)b * 2 * D, w);
    if (z == 4) addto(cond + (size_t)b * 2 * D + D, w);
    if (z == 16 || z == 17) { addto(po + (size_t)(2 * b + z - 16) * D, x); hasp[2 * b + z - 16] = 1; }
  }
  apply(&n->pool, po, 2 * B, r, t); memcpy(po, r, (size_t)2 * B * D * 4);
  for (int k = 0; k < K; k++) { addto(o + (size_t)k * D, n->type + (size_t)(oi[6 * k] < 0 ? 0 : oi[6 * k]) * D); addto(o + (size_t)k * D, n->kind + (size_t)(oi[6 * k + 1] < 0 ? 0 : oi[6 * k + 1]) * D); }
  const Lin *ls[4] = {&n->ptr1, &n->ptr2, &n->ocard, &n->scard};
  for (int f = 0; f < 4; f++) { // pointers to nothing still carry the bias of ptr1 and ptr2, cards that are not there carry nothing
    int m = 0, base = 0; int32_t *who = (int32_t *)in;
    for (int b = 0, k = 0; b < B; base += nc[b++]) for (int e = no[b]; e--; k++) { int p = oi[6 * k + 2 + f]; if (p >= 0) { memcpy(q + (size_t)m * D, f < 2 ? c + (size_t)(base + p) * D : NAME(p), D * 4); who[m++] = k; } else if (f < 2) addto(o + (size_t)k * D, ls[f]->b); }
    if (m) apply(ls[f], q, m, r, t);
    for (int i = 0; i < m; i++) addto(o + (size_t)who[i] * D, r + (size_t)i * D);
  }
  float *x = room(n, 10, (size_t)N * D); int *off = malloc((2 * B + 1) * sizeof *off), *at = off + B + 1; N = 0;
  for (int b = 0, k = 0, j = 0; b < B; b++) {
    off[b] = N; memcpy(x + (size_t)N++ * D, g + (size_t)b * D, D * 4);
    for (int z = 0; z < 2; z++) if (hasp[2 * b + z]) memcpy(x + (size_t)N++ * D, po + (size_t)(2 * b + z) * D, D * 4);
    for (int e = nc[b]; e--; k++) if (ci[2 * k + 1] != 16 && ci[2 * k + 1] != 17) memcpy(x + (size_t)N++ * D, c + (size_t)k * D, D * 4);
    at[b] = N; memcpy(x + (size_t)N * D, o + (size_t)j * D, (size_t)no[b] * D * 4); N += no[b]; j += no[b];
  }
  off[B] = N; float *h = room(n, 0, (size_t)N * 1024), *y = room(n, 11, (size_t)N * D), *ad = room(n, 4, (size_t)B * 4 * D), *big = room(n, 2, (size_t)N * 1024); t = (uint16_t *)room(n, 1, (size_t)N * 1024);
  for (int l = 0; l < n->layers; l++) {
    const Block *k = n->l + l; apply(&k->adaln, cond, B, ad, t);
    for (int b = 0; b < B; b++) for (int i = off[b]; i < off[b + 1]; i++) norm(x + (size_t)i * D, k->n1w, k->n1b, ad + (size_t)b * 4 * D, ad + (size_t)b * 4 * D + D, y + (size_t)i * D);
    apply(&k->qkv, y, N, h, t); for (int b = 0; b < B; b++) attend(h + (size_t)off[b] * 3 * D, off[b + 1] - off[b], n->heads, y + (size_t)off[b] * D);
    apply(&k->out, y, N, h, t); for (int i = 0; i < N; i++) addto(x + (size_t)i * D, h + (size_t)i * D);
    for (int b = 0; b < B; b++) for (int i = off[b]; i < off[b + 1]; i++) norm(x + (size_t)i * D, k->n2w, k->n2b, ad + (size_t)b * 4 * D + 2 * D, ad + (size_t)b * 4 * D + 3 * D, y + (size_t)i * D);
    for (int i = 0; i < N; i += 64) { int m = N - i < 64 ? N - i : 64; float *z = y + (size_t)i * D; apply(&k->ffa, z, m, big, t); gelu(big, (size_t)m * 4 * D); apply(&k->ffb, big, m, z, t); } // in pieces that fit the cache
    for (int i = 0; i < N; i++) addto(x + (size_t)i * D, y + (size_t)i * D);
  }
  int m = 0; for (int b = 0; b < B; b++) { norm(x + (size_t)off[b] * D, n->nw, n->nb, 0, 0, g + (size_t)b * D); for (int i = at[b]; i < off[b + 1]; i++) norm(x + (size_t)i * D, n->nw, n->nb, 0, 0, o + (size_t)m++ * D); }
  if (n->feat) memcpy(n->feat, g, (size_t)B * D * 4);
  mlp(n, &n->va, &n->vb, g, B, q = room(n, 7, (size_t)(K > B ? K : B) * D)); apply(&n->vout, q, B, value, t); for (int b = 0; b < B; b++) value[b] = tanhf(value[b]);
  mlp(n, &n->pa, &n->pb, o, K, q); apply(&n->pout, q, K, logits, t); free(off); free(hasp); _tile_release();
}
/** Reads the weights (which stay where they are) at the offsets that ORDER in net.ts lists. */
static Net *build(float *w, const int32_t *s, const int32_t *o) {
  Net *n = calloc(1, sizeof *n); curves(); n->G = s[0]; n->CN = s[1]; n->ON = s[2]; n->cards = s[3]; n->layers = s[4]; n->heads = s[5]; if (n->heads * 32 != D) return 0;
#define L(x, i, u) do { x.in = i; x.out = u; x.w = w + *o++; x.b = w + *o++; pack(&x); } while (0)
  n->card = w + *o++; n->zone = w + *o++; n->type = w + *o++; n->kind = w + *o++; n->nw = w + *o++; n->nb = w + *o++;
  L(n->ga, n->G, D); L(n->gb, D, D); L(n->ca, n->CN, D); L(n->cb, D, D); L(n->oa, n->ON, D); L(n->ob, D, D); L(n->ptr1, D, D); L(n->ptr2, D, D); L(n->ocard, D, D); L(n->scard, D, D); L(n->pool, D, D);
  L(n->pa, D, D); L(n->pb, D, D); L(n->pout, D, 1); L(n->va, D, D); L(n->vb, D, D); L(n->vout, D, 1); n->l = calloc(n->layers, sizeof *n->l);
  for (int i = 0; i < n->layers; i++) { Block *b = n->l + i; b->n1w = w + *o++; b->n1b = w + *o++; b->n2w = w + *o++; b->n2b = w + *o++; L(b->adaln, 2 * D, 4 * D); L(b->qkv, D, 3 * D); L(b->out, D, D); L(b->ffa, D, 4 * D); L(b->ffb, 4 * D, D);
#ifdef INT8
    quant(&b->qkv); quant(&b->out); quant(&b->ffa); quant(&b->ffb);
#endif
  }
  return n;
}
#ifndef PLAIN
#ifndef INT8
static int able(void) { return __builtin_cpu_supports("avx512f") && __builtin_cpu_supports("avx512bf16") && __builtin_cpu_supports("amx-bf16") && syscall(SYS_arch_prctl, 0x1023, 18) == 0; }
#endif
static __attribute__((unused)) void scrap(Net *n) {
  Lin *l[] = {&n->ga, &n->gb, &n->ca, &n->cb, &n->oa, &n->ob, &n->ptr1, &n->ptr2, &n->ocard, &n->scard, &n->pool, &n->pa, &n->pb, &n->pout, &n->va, &n->vb, &n->vout};
  for (int i = 0; i < 17; i++) free(l[i]->p);
  for (int i = 0; i < n->layers; i++) { Block *b = n->l + i; free(b->adaln.p); free(b->qkv.p); free(b->out.p); free(b->ffa.p); free(b->ffb.p); free(b->qkv.s); free(b->out.s); free(b->ffa.s); free(b->ffb.s); }
  free(n->l); free(n->own); free(n);
}
#endif
