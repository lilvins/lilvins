// What core.h needs, for processors with AVX-512 and VNNI but no AMX: the four big matrices of every layer work on whole numbers of 8 bits, the others in float32.
// Every row of x gets its own scale and zero, every column of w its own scale: decisions come out nearly the same, not to the last digit (see parity.ts).
#include <immintrin.h>
#define _tile_release() (void)0
/** Four times 16 columns side by side (fewer at the end). */
static void pack(Lin *l) {
  if (l->in % 32 || l->out % 64) { l->p = 0; return; }
  float *p = aligned_alloc(64, (size_t)l->in * l->out * 4); l->p = (uint16_t *)p; l->s = 0;
  for (int o = 0; o < l->out; o += 64) for (int k = 0; k < l->in; k++) memcpy(p + (size_t)o * l->in + k * 64, l->w + (size_t)k * l->out + o, 256);
}
/** The same in whole numbers: w = q * s. After the scales, s holds the sum of every column of q. */
static void quant(Lin *l) {
  int8_t *q = (int8_t *)l->p; l->s = aligned_alloc(64, (size_t)l->out * 8); int32_t *sum = (int32_t *)(l->s + l->out);
  for (int o = 0; o < l->out; o++) {
    float m = 1e-9f; for (int k = 0; k < l->in; k++) { float a = fabsf(l->w[(size_t)k * l->out + o]); if (a > m) m = a; }
    l->s[o] = m / 127; sum[o] = 0; int8_t *c = q + (size_t)(o / 64 * 64) * l->in + o % 64 * 4;
    for (int k = 0; k < l->in; k++) sum[o] += c[k / 4 * 256 + k % 4] = lrintf(l->w[(size_t)k * l->out + o] / l->s[o]);
  }
}
#define KERNEL static inline __attribute__((always_inline)) void
// The sums are separate variables because gcc writes an array to memory at every step.
#define ALL(X) X(0) X(1) X(2) X(3) X(4) X(5)
KERNEL floats(const int R, const float *x, int in, const float *w, const float *b, float *y, int out) {
#define X(r) V s##r##0 = _mm512_loadu_ps(b), s##r##1 = _mm512_loadu_ps(b + 16), s##r##2 = _mm512_loadu_ps(b + 32), s##r##3 = _mm512_loadu_ps(b + 48);
  ALL(X)
#undef X
  for (int k = 0; k < in; k++, w += 64) {
    V a0 = _mm512_load_ps(w), a1 = _mm512_load_ps(w + 16), a2 = _mm512_load_ps(w + 32), a3 = _mm512_load_ps(w + 48);
#define X(r) if (r < R) { V v = _mm512_set1_ps(x[(size_t)r * in + k]); s##r##0 = _mm512_fmadd_ps(v, a0, s##r##0); s##r##1 = _mm512_fmadd_ps(v, a1, s##r##1); s##r##2 = _mm512_fmadd_ps(v, a2, s##r##2); s##r##3 = _mm512_fmadd_ps(v, a3, s##r##3); }
    ALL(X)
#undef X
  }
#define X(r) if (r < R) { float *o = y + (size_t)r * out; _mm512_storeu_ps(o, s##r##0); _mm512_storeu_ps(o + 16, s##r##1); _mm512_storeu_ps(o + 32, s##r##2); _mm512_storeu_ps(o + 48, s##r##3); }
  ALL(X)
#undef X
}
#define DOT(t, u, q) __asm__("vpdpbusd %2, %1, %0" : "+v"(t) : "v"(u), "v"(q)) // the intrinsic makes gcc copy every sum to memory
KERNEL bytes(const int R, const uint8_t *x, const float *size, const int32_t *zero, int in, const int8_t *q, const float *s, const int32_t *sum, const float *b, float *y, int out) {
#define X(r) __m512i t##r##0 = _mm512_setzero_si512(), t##r##1 = t##r##0, t##r##2 = t##r##0, t##r##3 = t##r##0;
  ALL(X)
#undef X
  for (int k = 0; k < in; k += 4, q += 256) {
    const __m512i a0 = _mm512_load_si512(q), a1 = _mm512_load_si512(q + 64), a2 = _mm512_load_si512(q + 128), a3 = _mm512_load_si512(q + 192);
#define X(r) if (r < R) { __m512i v = _mm512_set1_epi32(*(const int32_t *)(x + (size_t)r * in + k)); DOT(t##r##0, v, a0); DOT(t##r##1, v, a1); DOT(t##r##2, v, a2); DOT(t##r##3, v, a3); }
    ALL(X)
#undef X
  }
#define ONE(r, c) { __m512i u = _mm512_sub_epi32(t##r##c, _mm512_mullo_epi32(_mm512_set1_epi32(zero[r]), _mm512_loadu_si512(sum + c * 16))); \
    _mm512_storeu_ps(y + (size_t)r * out + c * 16, _mm512_fmadd_ps(_mm512_cvtepi32_ps(u), _mm512_mul_ps(_mm512_set1_ps(size[r]), _mm512_loadu_ps(s + c * 16)), _mm512_loadu_ps(b + c * 16))); }
#define X(r) if (r < R) { ONE(r, 0) ONE(r, 1) ONE(r, 2) ONE(r, 3) }
  ALL(X)
#undef X
}
/** y (n x out) = x (n x in) * w + b; tmp has room for x. */
static void apply(const Lin *l, const float *x, int n, float *y, uint16_t *tmp) {
  const int in = l->in, out = l->out;
  if (!l->p) { // small ones and those that read raw numbers
    for (int i = 0; i < n; i++) { float *o = y + (size_t)i * out; const float *a = x + (size_t)i * in; memcpy(o, l->b, out * 4); for (int k = 0; k < in; k++) if (a[k] != 0) { const float *w = l->w + (size_t)k * out; for (int c = 0; c < out; c++) o[c] += a[k] * w[c]; } }
  } else if (!l->s) {
    for (int o = 0; o < out; o += 64) { const float *w = (const float *)l->p + (size_t)o * in; int i = 0;
      for (; i + 6 <= n; i += 6) floats(6, x + (size_t)i * in, in, w, l->b + o, y + (size_t)i * out + o, out);
      for (; i < n; i++) floats(1, x + (size_t)i * in, in, w, l->b + o, y + (size_t)i * out + o, out); }
  } else for (int j = 0; j < n; j += 60) { // 60 rows at a time
    const int m = n - j < 60 ? n - j : 60; uint8_t *u = (uint8_t *)tmp; float size[60]; int32_t zero[60];
    for (int i = 0; i < m; i++) {
      const float *a = x + (size_t)(j + i) * in; V lo = _mm512_setzero_ps(), hi = lo; for (int k = 0; k < in; k += 16) { V v = _mm512_loadu_ps(a + k); lo = _mm512_min_ps(lo, v); hi = _mm512_max_ps(hi, v); }
      float least = _mm512_reduce_min_ps(lo); size[i] = (_mm512_reduce_max_ps(hi) - least) / 255 + 1e-12f; zero[i] = lrintf(-least / size[i]); V f = _mm512_set1_ps(1 / size[i]); __m512i z = _mm512_set1_epi32(zero[i]);
      for (int k = 0; k < in; k += 16) _mm_storeu_si128((__m128i *)(u + (size_t)i * in + k), _mm512_cvtusepi32_epi8(_mm512_max_epi32(_mm512_add_epi32(_mm512_cvtps_epi32(_mm512_mul_ps(_mm512_loadu_ps(a + k), f)), z), _mm512_setzero_si512())));
    }
    for (int o = 0; o < out; o += 64) { const int8_t *q = (const int8_t *)l->p + (size_t)o * in; const int32_t *sum = (const int32_t *)(l->s + out) + o; int i = 0;
      for (; i + 6 <= m; i += 6) bytes(6, u + (size_t)i * in, size + i, zero + i, in, q, l->s + o, sum, l->b + o, y + (size_t)(j + i) * out + o, out);
      for (; i < m; i++) bytes(1, u + (size_t)i * in, size + i, zero + i, in, q, l->s + o, sum, l->b + o, y + (size_t)(j + i) * out + o, out); }
  }
}
static int able(void) { return __builtin_cpu_supports("avx512f") && __builtin_cpu_supports("avx512vnni") && __builtin_cpu_supports("avx512dq"); }
