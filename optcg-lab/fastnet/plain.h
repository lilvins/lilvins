// What core.h needs, for processors without AMX and for WebAssembly: 16 floats at a time through the compiler's own vectors, matrices in float32.
typedef float W16 __attribute__((vector_size(64))); typedef float U16 __attribute__((vector_size(64), aligned(4))); typedef int32_t I16 __attribute__((vector_size(64))); typedef uint16_t __mmask16;
#define V W16
#define F16 static inline __attribute__((always_inline))
#define each for (int i = 0; i < 16; i++)
F16 V _mm512_loadu_ps(const float *p) { return (V)*(const U16 *)p; }
F16 void _mm512_storeu_ps(float *p, V v) { *(U16 *)p = v; }
#define _mm512_load_ps _mm512_loadu_ps
#define _mm512_store_ps _mm512_storeu_ps
F16 V _mm512_set1_ps(float x) { return (V){x, x, x, x, x, x, x, x, x, x, x, x, x, x, x, x}; }
F16 V _mm512_setzero_ps(void) { return (V){0}; }
F16 V _mm512_add_ps(V a, V b) { return a + b; }
F16 V _mm512_sub_ps(V a, V b) { return a - b; }
F16 V _mm512_mul_ps(V a, V b) { return a * b; }
F16 V pick16(I16 m, V a, V b) { return (V)((m & (I16)a) | (~m & (I16)b)); }
F16 V _mm512_max_ps(V a, V b) { return pick16(a > b, a, b); }
F16 V _mm512_min_ps(V a, V b) { return pick16(a < b, a, b); }
F16 V _mm512_fmadd_ps(V a, V b, V c) { return a * b + c; }
F16 V _mm512_fnmadd_ps(V a, V b, V c) { return c - a * b; }
F16 float _mm512_reduce_add_ps(V a) { float s = 0; each s += a[i]; return s; }
F16 float _mm512_reduce_max_ps(V a) { float s = a[0]; each if (a[i] > s) s = a[i]; return s; }
F16 V _mm512_mask_mov_ps(V a, __mmask16 k, V b) { each if (k >> i & 1) a[i] = b[i]; return a; }
F16 V _mm512_maskz_mov_ps(__mmask16 k, V b) { return _mm512_mask_mov_ps(_mm512_setzero_ps(), k, b); }
F16 V _mm512_roundscale_ps(V a, int how) { (void)how; V m = _mm512_set1_ps(12582912.f); return (a + m) - m; } // to the nearest whole number
F16 V _mm512_scalef_ps(V a, V k) { return a * (V)((__builtin_convertvector(k, I16) + 127) << 23); }
static void _tile_release(void) {}
/** The packed copy holds 16 columns side by side. */
static void pack(Lin *l) {
  if (l->in % 32 || l->out % 32) { l->p = 0; return; }
  float *p = aligned_alloc(64, (size_t)l->in * l->out * 4); l->p = (uint16_t *)p;
  for (int o = 0; o < l->out; o += 16) for (int k = 0; k < l->in; k++) memcpy(p + (size_t)o * l->in + k * 16, l->w + (size_t)k * l->out + o, 64);
}
F16 void block(const int R, const float *x, int in, const float *w, const float *b, float *y, int out) {
  V s[4]; for (int r = 0; r < R; r++) s[r] = _mm512_loadu_ps(b);
  for (int k = 0; k < in; k++) { V c = _mm512_loadu_ps(w + k * 16); for (int r = 0; r < R; r++) s[r] = _mm512_fmadd_ps(_mm512_set1_ps(x[(size_t)r * in + k]), c, s[r]); }
  for (int r = 0; r < R; r++) _mm512_storeu_ps(y + (size_t)r * out, s[r]);
}
static void apply(const Lin *l, const float *x, int n, float *y, uint16_t *tmp) {
  const int in = l->in, out = l->out; (void)tmp;
  if (!l->p) {
    for (int i = 0; i < n; i++) { float *o = y + (size_t)i * out; const float *a = x + (size_t)i * in; memcpy(o, l->b, out * 4); for (int k = 0; k < in; k++) if (a[k] != 0) { const float *w = l->w + (size_t)k * out; for (int c = 0; c < out; c++) o[c] += a[k] * w[c]; } }
    return;
  }
  for (int o = 0; o < out; o += 16) { const float *w = (const float *)l->p + (size_t)o * in; int i = 0;
    for (; i + ROWS <= n; i += ROWS) block(ROWS, x + (size_t)i * in, in, w, l->b + o, y + (size_t)i * out + o, out);
    for (; i < n; i++) block(1, x + (size_t)i * in, in, w, l->b + o, y + (size_t)i * out + o, out); }
}
static float curve(double u) { return .5 * u * erfc(u / sqrt(2)); }
static float bend[4097]; static void curves(void) { for (int i = 0; i <= 4096; i++) bend[i] = curve(i / 512.0); }
/** gelu(x) = max(x, 0) - t(|x|), t read from a table with straight lines between its points. */
static void gelu(float *x, size_t n) { for (size_t i = 0; i < n; i++) { float v = x[i], u = fabsf(v) * 512; if (u > 4095) u = 4095; int k = (int)u; x[i] = (v > 0 ? v : 0) - (bend[k] + (u - k) * (bend[k + 1] - bend[k])); } }
static float round16(float f) { // to the nearest half and back, as the network was trained
  union { float f; uint32_t u; } a = {f}, m; float r = fabsf(f); if (r >= 65520) return f > 0 ? INFINITY : -INFINITY;
  int e = (int)(a.u >> 23 & 255) - 127; if (e < -14) e = -14; m.u = (uint32_t)(e - 10 + 23 + 127) << 23; float z = (r + m.f) - m.f; return f < 0 ? -z : z;
}
static void half(const float *x, float *y, size_t n) { for (size_t i = 0; i < n; i++) y[i] = round16(x[i]); }
