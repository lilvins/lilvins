// The gradient of the network, for ppo.py (through ctypes). What the forward pass went through is worked out again on the way back, which costs less than keeping it in memory.
#include "core.h"
typedef struct { Net n; Lin t[17], (*tl)[5]; float *g, *tmp[16]; size_t has[16]; } Tr; // t: the same matrices turned, to send gradients back
static float *space(Tr *s, int i, size_t len) { if (s->has[i] < len) { free(s->tmp[i]); s->has[i] = len + len / 2; s->tmp[i] = aligned_alloc(64, (s->has[i] * 4 + 127) / 64 * 64); } return s->tmp[i]; }
#define GR(ptr) (s->g + ((ptr) - s->n.own))
static Lin turned(const Lin *l) {
  static float zero[4096] __attribute__((aligned(64))); Lin t = {l->out, l->in, 0, zero, 0}; if (!l->p) return t;
  t.p = aligned_alloc(64, (size_t)l->in * l->out * 2);
  for (int o = 0; o < t.out; o += 16) for (int k = 0; k < t.in; k += 32) for (int r = 0; r < 16; r++) {
    float a[32]; for (int c = 0; c < 16; c++) { a[2 * c] = l->w[(size_t)(o + c) * l->out + k + 2 * r]; a[2 * c + 1] = l->w[(size_t)(o + c) * l->out + k + 2 * r + 1]; }
    _mm512_storeu_si512(t.p + (size_t)o * t.in + k * 16 + r * 32, (__m512i)_mm512_cvtne2ps_pbh(_mm512_loadu_ps(a + 16), _mm512_loadu_ps(a)));
  }
  return t;
}
static void turn16(__m512i *r) { // 16 x 16 numbers of 32 bits
  __m512i a[16], b[16];
  for (int i = 0; i < 16; i += 2) { a[i] = _mm512_unpacklo_epi32(r[i], r[i + 1]); a[i + 1] = _mm512_unpackhi_epi32(r[i], r[i + 1]); }
  for (int i = 0; i < 16; i += 4) { b[i] = _mm512_unpacklo_epi64(a[i], a[i + 2]); b[i + 1] = _mm512_unpackhi_epi64(a[i], a[i + 2]); b[i + 2] = _mm512_unpacklo_epi64(a[i + 1], a[i + 3]); b[i + 3] = _mm512_unpackhi_epi64(a[i + 1], a[i + 3]); }
  for (int i = 0; i < 4; i++) for (int k = 0; k < 2; k++) { a[i + 8 * k] = _mm512_shuffle_i32x4(b[i + 8 * k], b[i + 4 + 8 * k], 0x88); a[i + 4 + 8 * k] = _mm512_shuffle_i32x4(b[i + 8 * k], b[i + 4 + 8 * k], 0xdd); }
  for (int i = 0; i < 8; i++) { r[i] = _mm512_shuffle_i32x4(a[i], a[i + 8], 0x88); r[i + 8] = _mm512_shuffle_i32x4(a[i], a[i + 8], 0xdd); }
}
/** Rows of x two by two, one number of each in turn; turn = 1 stores blocks of 16 columns as rows. */
static void pairs(const float *x, int n, int w, int turn, uint16_t *y) {
  const __m512i mix = _mm512_set_epi16(31, 15, 30, 14, 29, 13, 28, 12, 27, 11, 26, 10, 25, 9, 24, 8, 23, 7, 22, 6, 21, 5, 20, 4, 19, 3, 18, 2, 17, 1, 16, 0); const int nb = (n + 31) / 32;
  for (int b = 0; b < nb; b++) for (int c = 0; c < w; c += 16) {
    __m512i r[16];
    for (int i = 0; i < 16; i++) { int p = b * 32 + 2 * i; V u = p < n ? _mm512_loadu_ps(x + (size_t)p * w + c) : _mm512_setzero_ps(), v = p + 1 < n ? _mm512_loadu_ps(x + (size_t)(p + 1) * w + c) : _mm512_setzero_ps(); r[i] = _mm512_permutexvar_epi16(mix, (__m512i)_mm512_cvtne2ps_pbh(v, u)); }
    if (turn) turn16(r);
    uint16_t *o = y + ((size_t)c / 16 * nb + b) * 512; for (int i = 0; i < 16; i++) _mm512_storeu_si512(o + i * 32, r[i]);
  }
}
/** Adds to the gradient of l what n rows ask for: x went in, dy is wanted at the way out. */
static void learn(Tr *s, const Lin *l, const float *x, const float *dy, int n) {
  float *gw = GR(l->w), *gb = GR(l->b); const int in = l->in, out = l->out;
  for (int i = 0; i < n; i++) for (int c = 0; c < out; c++) gb[c] += dy[(size_t)i * out + c];
  if (!l->p) { for (int i = 0; i < n; i++) for (int k = 0; k < in; k++) { float a = x[(size_t)i * in + k]; if (a == 0) continue; float *w = gw + (size_t)k * out; const float *d = dy + (size_t)i * out; for (int c = 0; c < out; c++) w[c] += a * d[c]; } return; }
  const int nb = (n + 31) / 32; uint16_t *a = (uint16_t *)space(s, 0, (size_t)nb * 16 * in), *b = (uint16_t *)space(s, 1, (size_t)nb * 16 * out); pairs(x, n, in, 1, a); pairs(dy, n, out, 0, b); tiles(16, 16);
  for (int i = 0; i < in; i += 32) for (int o = 0; o < out; o += 32) {
    float *w = gw + (size_t)i * out + o; const uint16_t *a0 = a + (size_t)i / 16 * nb * 512, *a1 = a0 + (size_t)nb * 512, *b0 = b + (size_t)o / 16 * nb * 512, *b1 = b0 + (size_t)nb * 512;
    _tile_loadd(0, w, out * 4); _tile_loadd(1, w + 16, out * 4); _tile_loadd(2, w + 16 * (size_t)out, out * 4); _tile_loadd(3, w + 16 * (size_t)out + 16, out * 4);
    for (int k = 0; k < nb; k++) { _tile_loadd(4, a0 + k * 512, 64); _tile_loadd(5, a1 + k * 512, 64); _tile_loadd(6, b0 + k * 512, 64); _tile_loadd(7, b1 + k * 512, 64); _tile_dpbf16ps(0, 4, 6); _tile_dpbf16ps(1, 4, 7); _tile_dpbf16ps(2, 5, 6); _tile_dpbf16ps(3, 5, 7); }
    _tile_stored(0, w, out * 4); _tile_stored(1, w + 16, out * 4); _tile_stored(2, w + 16 * (size_t)out, out * 4); _tile_stored(3, w + 16 * (size_t)out + 16, out * 4);
  }
}
/** dy * w', the gradient at the way in. */
static void back(Tr *s, const Lin *t, const float *dy, int n, float *dx) { apply(t, dy, n, dx, (uint16_t *)space(s, 2, (size_t)n * 1024)); }
/** d * gelu'(x), x being what went in; written over d */
static void gelu_back(const float *x, float *d, size_t n) {
  const V b0 = _mm512_load_ps(curve[1]), b1 = _mm512_load_ps(curve[1] + 16), c0 = _mm512_load_ps(curve[2]), c1 = _mm512_load_ps(curve[2] + 16), d0 = _mm512_load_ps(curve[3]), d1 = _mm512_load_ps(curve[3] + 16), six = _mm512_set1_ps(6), end = _mm512_set1_ps(31.9999f);
  for (size_t i = 0; i < n; i += 16) {
    V v = _mm512_loadu_ps(x + i), u = _mm512_min_ps(_mm512_mul_ps(_mm512_abs_ps(v), six), end); __m512i k = _mm512_cvttps_epi32(u); V f = _mm512_sub_ps(u, _mm512_cvtepi32_ps(k)); __mmask16 up = _mm512_cmp_ps_mask(v, _mm512_setzero_ps(), _CMP_GT_OQ);
    V t = _mm512_fmadd_ps(_mm512_mul_ps(_mm512_permutex2var_ps(d0, k, d1), _mm512_set1_ps(3)), f, _mm512_mul_ps(_mm512_permutex2var_ps(c0, k, c1), _mm512_set1_ps(2))); t = _mm512_mul_ps(_mm512_fmadd_ps(t, f, _mm512_permutex2var_ps(b0, k, b1)), six);
    _mm512_storeu_ps(d + i, _mm512_mul_ps(_mm512_loadu_ps(d + i), _mm512_mask_sub_ps(t, up, _mm512_set1_ps(1), t)));
  }
}
/** Gradient of norm(): dy becomes dx; the shift and scale of the decision gather theirs. */
static void norm_back(Tr *s, const float *x, const float *w, const float *b, const float *scale, float *dy, float *dshift, float *dscale) {
  V m = _mm512_setzero_ps(), q = m; for (int i = 0; i < D; i += 16) m = _mm512_add_ps(m, _mm512_loadu_ps(x + i));
  m = _mm512_set1_ps(_mm512_reduce_add_ps(m) / D); for (int i = 0; i < D; i += 16) { V d = _mm512_sub_ps(_mm512_loadu_ps(x + i), m); q = _mm512_fmadd_ps(d, d, q); }
  V r = _mm512_set1_ps(1 / sqrtf(_mm512_reduce_add_ps(q) / D + 1e-5f)), s1 = _mm512_setzero_ps(), s2 = s1; float *gw = GR(w), *gb = GR(b);
  for (int i = 0; i < D; i += 16) {
    V d = _mm512_loadu_ps(dy + i), u = _mm512_mul_ps(_mm512_sub_ps(_mm512_loadu_ps(x + i), m), r), W = _mm512_loadu_ps(w + i);
    if (scale) { _mm512_storeu_ps(dshift + i, _mm512_add_ps(_mm512_loadu_ps(dshift + i), d)); _mm512_storeu_ps(dscale + i, _mm512_fmadd_ps(d, _mm512_fmadd_ps(u, W, _mm512_loadu_ps(b + i)), _mm512_loadu_ps(dscale + i))); d = _mm512_fmadd_ps(d, _mm512_loadu_ps(scale + i), d); }
    _mm512_storeu_ps(gw + i, _mm512_fmadd_ps(d, u, _mm512_loadu_ps(gw + i))); _mm512_storeu_ps(gb + i, _mm512_add_ps(_mm512_loadu_ps(gb + i), d));
    d = _mm512_mul_ps(d, W); _mm512_storeu_ps(dy + i, d); s1 = _mm512_add_ps(s1, d); s2 = _mm512_fmadd_ps(d, u, s2);
  }
  V a = _mm512_set1_ps(_mm512_reduce_add_ps(s1) / D), c = _mm512_set1_ps(_mm512_reduce_add_ps(s2) / D);
  for (int i = 0; i < D; i += 16) { V u = _mm512_mul_ps(_mm512_sub_ps(_mm512_loadu_ps(x + i), m), r); _mm512_storeu_ps(dy + i, _mm512_mul_ps(_mm512_sub_ps(_mm512_sub_ps(_mm512_loadu_ps(dy + i), a), _mm512_mul_ps(u, c)), r)); }
}
/** c (n x 16m) = f * a (n x k) * b (k x 16m); a[i][j] is at a[i * as + j * ae], so it can be read turned. */
static inline __attribute__((always_inline)) void part(const int R, const float *a, int as, int ae, const float *b, int bs, float *c, int cs, int k, V f) { V t[8]; for (int r = 0; r < R; r++) t[r] = _mm512_setzero_ps(); for (int j = 0; j < k; j++) { V v = _mm512_loadu_ps(b + (size_t)j * bs); for (int r = 0; r < R; r++) t[r] = _mm512_fmadd_ps(_mm512_set1_ps(a[(size_t)r * as + (size_t)j * ae]), v, t[r]); } for (int r = 0; r < R; r++) _mm512_storeu_ps(c + (size_t)r * cs, _mm512_mul_ps(t[r], f)); }
static void mul(const float *a, int as, int ae, const float *b, int bs, float *c, int cs, int n, int k, int m, float f) {
  V F = _mm512_set1_ps(f); for (int p = 0; p < m; p++) { int i = 0; for (; i + 8 <= n; i += 8) part(8, a + (size_t)i * as, as, ae, b + p * 16, bs, c + (size_t)i * cs + p * 16, cs, k, F); for (; i < n; i++) part(1, a + (size_t)i * as, as, ae, b + p * 16, bs, c + (size_t)i * cs + p * 16, cs, k, F); }
}
/** One decision: works out attention again into y, and turns the gradient of y (dy) into that of qkv. */
static void attend_back(Tr *s, const float *qkv, int T, float *y, const float *dy, float *dqkv) {
  const int P = (T + 15) / 16, W = P * 16; const float f = 1 / sqrtf(32); const __mmask16 last = T % 16 ? (1 << T % 16) - 1 : 0xffff; float *kt = space(s, 3, (size_t)32 * W * 2 + (size_t)T * W * 2), *vt = kt + 32 * W, *p = vt + 32 * W, *dp = p + (size_t)T * W; memset(kt, 0, (size_t)64 * W * 4);
  for (int e = 0; e < D / 32; e++) {
    const float *q = qkv + e * 32, *k = q + D, *v = k + D, *dO = dy + e * 32; float *dq = dqkv + e * 32;
    for (int j = 0; j < T; j++) for (int c = 0; c < 32; c++) { kt[c * W + j] = k[(size_t)j * 3 * D + c]; vt[c * W + j] = v[(size_t)j * 3 * D + c]; }
    mul(q, 3 * D, 1, kt, W, p, W, T, 32, P, f);
    for (int i = 0; i < T; i++) { float *r = p + (size_t)i * W; _mm512_storeu_ps(r + W - 16, _mm512_mask_mov_ps(_mm512_set1_ps(-1e30f), last, _mm512_loadu_ps(r + W - 16))); V m = _mm512_set1_ps(-1e30f), t = _mm512_setzero_ps(); for (int c = 0; c < W; c += 16) m = _mm512_max_ps(m, _mm512_loadu_ps(r + c)); m = _mm512_set1_ps(_mm512_reduce_max_ps(m)); for (int c = 0; c < W; c += 16) { V a = vexp(_mm512_sub_ps(_mm512_loadu_ps(r + c), m)); if (c == W - 16) a = _mm512_maskz_mov_ps(last, a); _mm512_storeu_ps(r + c, a); t = _mm512_add_ps(t, a); } t = _mm512_set1_ps(1 / _mm512_reduce_add_ps(t)); for (int c = 0; c < W; c += 16) _mm512_storeu_ps(r + c, _mm512_mul_ps(_mm512_loadu_ps(r + c), t)); }
    mul(p, W, 1, v, 3 * D, y + e * 32, D, T, T, 2, 1); mul(p, 1, W, dO, D, dq + 2 * D, 3 * D, T, T, 2, 1); mul(dO, D, 1, vt, W, dp, W, T, 32, P, 1);
    for (int i = 0; i < T; i++) { const float *a = y + (size_t)i * D + e * 32, *b = dO + (size_t)i * D; V m = _mm512_set1_ps(_mm512_reduce_add_ps(_mm512_fmadd_ps(_mm512_loadu_ps(a), _mm512_loadu_ps(b), _mm512_mul_ps(_mm512_loadu_ps(a + 16), _mm512_loadu_ps(b + 16))))); for (int c = 0; c < W; c += 16) { float *r = dp + (size_t)i * W + c; _mm512_storeu_ps(r, _mm512_mul_ps(_mm512_loadu_ps(p + (size_t)i * W + c), _mm512_sub_ps(_mm512_loadu_ps(r), m))); } }
    mul(dp, W, 1, k, 3 * D, dq, 3 * D, T, T, 2, f); mul(dp, 1, W, q, 3 * D, dq + D, 3 * D, T, T, 2, f);
  }
}
/** Gradient of mlp(): dy (rows x D) is left alone; dx may be 0 when nobody asks for it. */
static void mlp_back(Tr *s, const Lin *a, const Lin *b, const Lin *ta, const Lin *tb, const float *x, const float *dy, int rows, float *dx) {
  float *h = space(s, 4, (size_t)rows * a->out), *act = space(s, 5, (size_t)rows * a->out), *dh = space(s, 6, (size_t)rows * a->out); apply(a, x, rows, h, (uint16_t *)space(s, 2, (size_t)rows * 1024));
  memcpy(act, h, (size_t)rows * a->out * 4); gelu(act, (size_t)rows * a->out); learn(s, b, act, dy, rows); back(s, tb, dy, rows, dh); gelu_back(h, dh, (size_t)rows * a->out); learn(s, a, x, dh, rows); if (dx) back(s, ta, dh, rows, dx);
}
/** coef: clip, value, entropy, scale. Each decision: chosen option, log-probability it had, advantage, return, weights of the policy, value and teacher terms; teach: the teacher's probabilities, one per option.
 *  stats gathers: policy loss, value loss, entropy, kl, clipped, teacher loss. */
void net_train(Tr *s, int B, const float *glob, const int32_t *nc, const int32_t *ci, const float *cn, const int32_t *no, const int32_t *oi, const float *on,
               const int32_t *pick, const float *old, const float *adv, const float *ret, const float *wp, const float *wv, const float *wt, const float *teach, const float *coef, double *stats) {
  Net *n = &s->n; int C = 0, K = 0; for (int b = 0; b < B; b++) { C += nc[b]; K += no[b]; }
  const int un = n->cards - 1, M = B * 3 + C + K; uint16_t *t = (uint16_t *)room(n, 1, (size_t)M * 1024);
#define ROW(r) ((size_t)((r) < 0 ? un : (r)) * D)
  // ---- forward, as in core.h, keeping what goes into each norm
  float *hg = space(s, 7, (size_t)B * n->G + (size_t)C * n->CN + (size_t)K * n->ON + 64), *hc = hg + (size_t)B * n->G, *ho = hc + (size_t)C * n->CN; half(glob, hg, (size_t)B * n->G); half(cn, hc, (size_t)C * n->CN); half(on, ho, (size_t)K * n->ON);
  float *g = room(n, 3, (size_t)B * D), *c = room(n, 4, (size_t)(C + 1) * D), *o = room(n, 5, (size_t)K * D), *cond = room(n, 6, (size_t)B * 2 * D), *po = room(n, 9, (size_t)2 * B * D), *pu = room(n, 8, (size_t)2 * B * D);
  mlp(n, &n->ga, &n->gb, hg, B, g); mlp(n, &n->ca, &n->cb, hc, C, c); mlp(n, &n->oa, &n->ob, ho, K, o); memset(po, 0, (size_t)2 * B * D * 4); memset(cond, 0, (size_t)B * 2 * D * 4); char *hasp = calloc(2 * B, 1);
  for (int b = 0, k = 0; b < B; b++) for (int e = nc[b]; e--; k++) {
    int z = ci[2 * k + 1] < 0 ? 0 : ci[2 * k + 1]; const float *w = n->card + ROW(ci[2 * k]); float *x = c + (size_t)k * D; addto(x, w); addto(x, n->zone + z * D);
    if (z == 0) addto(cond + (size_t)b * 2 * D, w);
    if (z == 4) addto(cond + (size_t)b * 2 * D + D, w);
    if (z == 16 || z == 17) { addto(po + (size_t)(2 * b + z - 16) * D, x); hasp[2 * b + z - 16] = 1; }
  }
  apply(&n->pool, po, 2 * B, pu, t);
  const Lin *ls[4] = {&n->ptr1, &n->ptr2, &n->ocard, &n->scard}; float *q = space(s, 8, (size_t)4 * K * D), *r = space(s, 9, (size_t)(K + 2 * B) * D); int32_t *who = malloc((size_t)K * 8 * sizeof *who); int cnt[4] = {0};
  for (int k = 0; k < K; k++) { addto(o + (size_t)k * D, n->type + (size_t)(oi[6 * k] < 0 ? 0 : oi[6 * k]) * D); addto(o + (size_t)k * D, n->kind + (size_t)(oi[6 * k + 1] < 0 ? 0 : oi[6 * k + 1]) * D); }
  for (int f = 0; f < 4; f++) {
    int m = 0, base = 0; float *qf = q + (size_t)f * K * D; int32_t *wf = who + 2 * f * K;
    for (int b = 0, k = 0; b < B; base += nc[b++]) for (int e = no[b]; e--; k++) { int p = oi[6 * k + 2 + f]; if (p >= 0) { memcpy(qf + (size_t)m * D, f < 2 ? c + (size_t)(base + p) * D : n->card + ROW(p), D * 4); wf[2 * m] = k; wf[2 * m++ + 1] = f < 2 ? base + p : p; } else if (f < 2) addto(o + (size_t)k * D, ls[f]->b); }
    cnt[f] = m; if (m) apply(ls[f], qf, m, r, t);
    for (int i = 0; i < m; i++) addto(o + (size_t)wf[2 * i] * D, r + (size_t)i * D);
  }
  int *off = malloc((B + 1) * 2 * sizeof *off), *at = off + B + 1; int32_t *from = malloc((size_t)M * 2 * sizeof *from); int N = 0; float *X = space(s, 10, (size_t)M * D * (2 * n->layers + 1)), *x = X; // from: which vector a token is
#define PUT(kind, i, src) do { from[2 * N] = kind; from[2 * N + 1] = i; memcpy(x + (size_t)N++ * D, src, D * 4); } while (0)
  for (int b = 0, k = 0, j = 0; b < B; b++) { off[b] = N; PUT(0, b, g + (size_t)b * D); for (int z = 0; z < 2; z++) if (hasp[2 * b + z]) PUT(1, 2 * b + z, pu + (size_t)(2 * b + z) * D); for (int e = nc[b]; e--; k++) if (ci[2 * k + 1] != 16 && ci[2 * k + 1] != 17) PUT(2, k, c + (size_t)k * D); at[b] = N; for (int e = no[b]; e--; j++) PUT(3, j, o + (size_t)j * D); }
  off[B] = N; float *h = room(n, 0, (size_t)N * 1024), *y = room(n, 11, (size_t)N * D), *big = room(n, 2, (size_t)N * 1024), *ad = space(s, 11, (size_t)n->layers * B * 4 * D); t = (uint16_t *)room(n, 1, (size_t)N * 1024); const size_t S = (size_t)N * D;
#define EACH for (int b = 0; b < B; b++) for (int i = off[b]; i < off[b + 1]; i++)
  for (int l = 0; l < n->layers; l++) {
    const Block *k = n->l + l; float *A = ad + (size_t)l * B * 4 * D, *x1 = X + 2 * l * S, *x2 = x1 + S, *x3 = x2 + S; apply(&k->adaln, cond, B, A, t);
#define AD(j) (A + (size_t)b * 4 * D + (j) * D)
    EACH norm(x1 + (size_t)i * D, k->n1w, k->n1b, AD(0), AD(1), y + (size_t)i * D);
    apply(&k->qkv, y, N, h, t); for (int b = 0; b < B; b++) attend(h + (size_t)off[b] * 3 * D, off[b + 1] - off[b], n->heads, y + (size_t)off[b] * D);
    apply(&k->out, y, N, h, t); for (size_t i = 0; i < S; i++) x2[i] = x1[i] + h[i];
    EACH norm(x2 + (size_t)i * D, k->n2w, k->n2b, AD(2), AD(3), y + (size_t)i * D);
    for (int i = 0; i < N; i += 64) { int m = N - i < 64 ? N - i : 64; float *z = y + (size_t)i * D; apply(&k->ffa, z, m, big, t); gelu(big, (size_t)m * 4 * D); apply(&k->ffb, big, m, z, t); }
    for (size_t i = 0; i < S; i++) x3[i] = x2[i] + y[i];
  }
  // ---- the two answers, the loss and its gradient there
  float *xl = X + 2 * n->layers * S, *gn = space(s, 12, (size_t)(B + K) * D * 4), *on2 = gn + (size_t)B * D, *hv = on2 + (size_t)K * D, *hp = hv + (size_t)B * D, *dg = hp + (size_t)K * D, *dO = dg + (size_t)B * D, *dz = dO + (size_t)K * D, *logit = space(s, 13, (size_t)4 * K + 2 * B), *dl = logit + K, *val = dl + K, *dv = val + B; int m = 0;
  for (int b = 0; b < B; b++) { norm(xl + (size_t)off[b] * D, n->nw, n->nb, 0, 0, gn + (size_t)b * D); for (int i = at[b]; i < off[b + 1]; i++) norm(xl + (size_t)i * D, n->nw, n->nb, 0, 0, on2 + (size_t)m++ * D); }
  mlp(n, &n->va, &n->vb, gn, B, hv); apply(&n->vout, hv, B, val, t); mlp(n, &n->pa, &n->pb, on2, K, hp); apply(&n->pout, hp, K, logit, t);
  const float clip = coef[0], cv = coef[1], ce = coef[2], sc = coef[3];
  for (int b = 0, k = 0; b < B; k += no[b++]) {
    float top = -INFINITY; double sum = 0; for (int i = 0; i < no[b]; i++) if (logit[k + i] > top) top = logit[k + i];
    for (int i = 0; i < no[b]; i++) sum += exp(logit[k + i] - top);
    double lse = top + log(sum), H = 0, tt = 0, tl = 0; for (int i = 0; i < no[b]; i++) { double lp = logit[k + i] - lse, p = exp(lp); H -= p * lp; if (teach && wt[b]) { tt += teach[k + i]; tl -= teach[k + i] * lp; } }
    double lp = logit[k + pick[b]] - lse, lr = lp - old[b], ra = exp(lr), v = tanh(val[b]), e = v - ret[b]; int cut = (adv[b] > 0 && ra > 1 + clip) || (adv[b] < 0 && ra < 1 - clip); double push = cut || !wp[b] ? 0 : adv[b] * ra * wp[b];
    for (int i = 0; i < no[b]; i++) { double lq = logit[k + i] - lse, p = exp(lq); dl[k + i] = sc * (-push * ((i == pick[b]) - p) + ce * wp[b] * p * (lq + H) + (teach && wt[b] ? wt[b] * (p * tt - teach[k + i]) : 0)); }
    dv[b] = sc * cv * wv[b] * 2 * e * (1 - v * v); double cr = ra < 1 - clip ? 1 - clip : ra > 1 + clip ? 1 + clip : ra;
    stats[0] -= wp[b] * fmin(ra * adv[b], cr * adv[b]); stats[1] += wv[b] * e * e; stats[2] += wp[b] * H; stats[3] += wp[b] * (ra - 1 - lr); stats[4] += wp[b] * (fabs(ra - 1) > clip); stats[5] += wt[b] * tl;
  }
  // ---- backward
  for (int b = 0; b < B; b++) for (int i = 0; i < D; i++) dg[(size_t)b * D + i] = dv[b] * n->vout.w[i];
  for (int k = 0; k < K; k++) for (int i = 0; i < D; i++) dO[(size_t)k * D + i] = dl[k] * n->pout.w[i];
  learn(s, &n->vout, hv, dv, B); learn(s, &n->pout, hp, dl, K); float *dx = space(s, 14, S * 4 + (size_t)(C + 2 * B) * D), *dh = dx + S; memset(dx, 0, S * 4);
  mlp_back(s, &n->va, &n->vb, &s->t[14], &s->t[15], gn, dg, B, dz); for (int b = 0; b < B; b++) { norm_back(s, xl + (size_t)off[b] * D, n->nw, n->nb, 0, dz + (size_t)b * D, 0, 0); memcpy(dx + (size_t)off[b] * D, dz + (size_t)b * D, D * 4); }
  float *dw = space(s, 15, (size_t)K * D * 2 + (size_t)(C + K + 4 * B) * D + (size_t)B * 6 * D); mlp_back(s, &n->pa, &n->pb, &s->t[11], &s->t[12], on2, dO, K, dw); m = 0; for (int b = 0; b < B; b++) for (int i = at[b]; i < off[b + 1]; i++, m++) { norm_back(s, xl + (size_t)i * D, n->nw, n->nb, 0, dw + (size_t)m * D, 0, 0); memcpy(dx + (size_t)i * D, dw + (size_t)m * D, D * 4); }
  float *dad = dw + (size_t)K * D * 2 + (size_t)(C + K + 4 * B) * D, *dcond = dad + (size_t)B * 4 * D; memset(dcond, 0, (size_t)B * 2 * D * 4); float *dc2 = dw + (size_t)K * D; // dc2: spare
  for (int l = n->layers; l--;) {
    const Block *k = n->l + l; const Lin *tk = s->tl[l]; float *A = ad + (size_t)l * B * 4 * D, *x1 = X + 2 * l * S, *x2 = x1 + S; memset(dad, 0, (size_t)B * 4 * D * 4);
    EACH norm(x2 + (size_t)i * D, k->n2w, k->n2b, AD(2), AD(3), y + (size_t)i * D);
    for (int i = 0; i < N; i += 256) { int p = N - i < 256 ? N - i : 256; mlp_back(s, &k->ffa, &k->ffb, &tk[3], &tk[4], y + (size_t)i * D, dx + (size_t)i * D, p, dh + (size_t)i * D); }
    EACH { norm_back(s, x2 + (size_t)i * D, k->n2w, k->n2b, AD(3), dh + (size_t)i * D, dad + (size_t)b * 4 * D + 2 * D, dad + (size_t)b * 4 * D + 3 * D); addto(dx + (size_t)i * D, dh + (size_t)i * D); }
    EACH norm(x1 + (size_t)i * D, k->n1w, k->n1b, AD(0), AD(1), y + (size_t)i * D);
    apply(&k->qkv, y, N, h, t); back(s, &tk[2], dx, N, big); float *Y = big + S; for (int b = 0; b < B; b++) attend_back(s, h + (size_t)off[b] * 3 * D, off[b + 1] - off[b], Y + (size_t)off[b] * D, big + (size_t)off[b] * D, dh + (size_t)off[b] * 3 * D);
    learn(s, &k->out, Y, dx, N); learn(s, &k->qkv, y, dh, N); back(s, &tk[1], dh, N, big);
    EACH { norm_back(s, x1 + (size_t)i * D, k->n1w, k->n1b, AD(1), big + (size_t)i * D, dad + (size_t)b * 4 * D, dad + (size_t)b * 4 * D + D); addto(dx + (size_t)i * D, big + (size_t)i * D); }
    learn(s, &k->adaln, cond, dad, B); back(s, &tk[0], dad, B, dc2); for (int i = 0; i < 2 * B; i++) addto(dcond + (size_t)i * D, dc2 + (size_t)i * D);
  }
  // ---- back to what the tokens were made of
  float *dc = dh, *dp = dc + (size_t)C * D, *dt = big; memset(dc, 0, (size_t)(C + 2 * B) * D * 4); m = 0; int np = 0; float *pin = dc2; // pool tokens that are there, in order
  for (int i = 0; i < N; i++) { const float *d = dx + (size_t)i * D; int e = from[2 * i + 1]; if (from[2 * i] == 0) memcpy(dg + (size_t)e * D, d, D * 4); else if (from[2 * i] == 2) memcpy(dc + (size_t)e * D, d, D * 4); else if (from[2 * i] == 3) memcpy(dO + (size_t)e * D, d, D * 4); else { memcpy(dp + (size_t)np * D, d, D * 4); from[2 * np++ + 1] = e; } }
  for (int i = 0; i < np; i++) memcpy(pin + (size_t)i * D, po + (size_t)from[2 * i + 1] * D, D * 4);
  if (np) { learn(s, &n->pool, pin, dp, np); back(s, &s->t[10], dp, np, dt); memset(pin, 0, (size_t)2 * B * D * 4); for (int i = 0; i < np; i++) memcpy(pin + (size_t)from[2 * i + 1] * D, dt + (size_t)i * D, D * 4); for (int b = 0, k = 0; b < B; b++) for (int e = nc[b]; e--; k++) { int z = ci[2 * k + 1]; if (z == 16 || z == 17) memcpy(dc + (size_t)k * D, pin + (size_t)(2 * b + z - 16) * D, D * 4); } }
  for (int f = 0; f < 4; f++) {
    int32_t *wf = who + 2 * f * K; float *gb = GR(ls[f]->b); if (f < 2) { char *has = calloc(K + 1, 1); for (int i = 0; i < cnt[f]; i++) has[wf[2 * i]] = 1; for (int k = 0; k < K; k++) if (!has[k]) addto(gb, dO + (size_t)k * D); free(has); }
    if (!cnt[f]) continue;
    for (int i = 0; i < cnt[f]; i++) memcpy(pin + (size_t)i * D, dO + (size_t)wf[2 * i] * D, D * 4);
    learn(s, ls[f], q + (size_t)f * K * D, pin, cnt[f]); back(s, &s->t[6 + f], pin, cnt[f], dt); for (int i = 0; i < cnt[f]; i++) addto(f < 2 ? dc + (size_t)wf[2 * i + 1] * D : GR(n->card) + ROW(wf[2 * i + 1]), dt + (size_t)i * D);
  }
  for (int k = 0; k < K; k++) { addto(GR(n->type) + (size_t)(oi[6 * k] < 0 ? 0 : oi[6 * k]) * D, dO + (size_t)k * D); addto(GR(n->kind) + (size_t)(oi[6 * k + 1] < 0 ? 0 : oi[6 * k + 1]) * D, dO + (size_t)k * D); }
  for (int b = 0, k = 0; b < B; b++) for (int e = nc[b]; e--; k++) { int z = ci[2 * k + 1] < 0 ? 0 : ci[2 * k + 1]; float *w = GR(n->card) + ROW(ci[2 * k]); addto(w, dc + (size_t)k * D); addto(GR(n->zone) + z * D, dc + (size_t)k * D); if (z == 0) addto(w, dcond + (size_t)b * 2 * D); if (z == 4) addto(w, dcond + (size_t)b * 2 * D + D); }
  mlp_back(s, &n->ga, &n->gb, 0, &s->t[1], hg, dg, B, 0); mlp_back(s, &n->ca, &n->cb, 0, &s->t[3], hc, dc, C, 0); mlp_back(s, &n->oa, &n->ob, 0, &s->t[5], ho, dO, K, 0);
  free(off); free(from); free(who); free(hasp); _tile_release();
}
/** One per thread; weights and gradient are flat arrays with the same layout, owned by the caller. */
Tr *net_new(float *w, float *g, const int32_t *shapes, const int32_t *offsets) {
  if (!able()) return 0;
  Net *n = build(w, shapes, offsets); if (!n) return 0;
  Tr *s = calloc(1, sizeof *s); s->n = *n; free(n); s->n.own = w; s->n.rm = calloc(1, sizeof(struct Room)); s->g = g; s->tl = calloc(s->n.layers, sizeof *s->tl); return s;
}
static void each(Net *n, int i, Lin **a) { Lin *l[] = {&n->ga, &n->gb, &n->ca, &n->cb, &n->oa, &n->ob, &n->ptr1, &n->ptr2, &n->ocard, &n->scard, &n->pool, &n->pa, &n->pb, &n->pout, &n->va, &n->vb, &n->vout}; *a = l[i]; }
/** After the weights have changed: packs them again. With `of`, borrows what another thread has packed. */
void net_refresh(Tr *s, const Tr *of) {
  Net *n = &s->n; Lin *l;
  if (of) { for (int i = 0; i < 17; i++) { Lin *m; each(n, i, &l); each((Net *)&of->n, i, &m); l->p = m->p; s->t[i] = of->t[i]; } memcpy(n->l, of->n.l, n->layers * sizeof *n->l); memcpy(s->tl, of->tl, n->layers * sizeof *s->tl); return; }
  for (int i = 0; i < 17; i++) { each(n, i, &l); free(l->p); pack(l); free(s->t[i].p); s->t[i] = turned(l); }
  for (int i = 0; i < n->layers; i++) { Block *b = n->l + i; Lin *a[5] = {&b->adaln, &b->qkv, &b->out, &b->ffa, &b->ffb}; for (int j = 0; j < 5; j++) { free(a[j]->p); pack(a[j]); free(s->tl[i][j].p); s->tl[i][j] = turned(a[j]); } }
}
void net_eval(Tr *s, int B, const float *glob, const int32_t *nc, const int32_t *ci, const float *cn, const int32_t *no, const int32_t *oi, const float *on, float *logits, float *value) { forward(&s->n, B, glob, nc, ci, cn, no, oi, on, logits, value); }
